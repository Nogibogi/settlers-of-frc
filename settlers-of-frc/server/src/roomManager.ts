import {
  PLAYER_COLORS,
  applyAction,
  createInitialGameState,
  createPlayer,
  type GameAction,
  type GameConfig,
  type GameState,
  type SoundEvent,
} from '@settlers-frc/shared';
import { decideBotAction, decideForcedAction } from './bot.js';

interface RoomEntry {
  state: GameState;
  playerTokens: Map<string, string>; // reconnectToken -> playerId
  socketToPlayer: Map<string, string>; // socketId -> playerId
  botTimer: NodeJS.Timeout | null;
  turnTimerInterval: NodeJS.Timeout | null;
  lastUpdated: number;
}

type BroadcastFn = (roomCode: string, state: GameState, sound?: SoundEvent) => void;

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function generateToken(): string {
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

export class RoomManager {
  private rooms = new Map<string, RoomEntry>();
  private broadcast: BroadcastFn;

  constructor(broadcast: BroadcastFn) {
    this.broadcast = broadcast;

    // Periodic cleanup for stale empty rooms (>2 hours)
    setInterval(() => {
      const now = Date.now();
      for (const [code, room] of this.rooms.entries()) {
        const anyConnected = room.state.players.some((p) => !p.isBot && p.connected);
        if (!anyConnected && now - room.lastUpdated > 2 * 60 * 60 * 1000) {
          this.destroyRoom(code);
        }
      }
    }, 5 * 60 * 1000).unref();
  }

  private destroyRoom(code: string): void {
    const room = this.rooms.get(code);
    if (!room) return;
    if (room.botTimer) clearTimeout(room.botTimer);
    if (room.turnTimerInterval) clearInterval(room.turnTimerInterval);
    this.rooms.delete(code);
  }

  public getPlayerId(roomCode: string, socketId: string): string | undefined {
    return this.rooms.get(roomCode)?.socketToPlayer.get(socketId);
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public getState(roomCode: string): GameState | undefined {
    return this.rooms.get(roomCode.toUpperCase())?.state;
  }

  public createRoom(
    socketId: string,
    playerName: string,
    avatar?: string,
    config?: Partial<GameConfig>,
    solo = false
  ): { roomCode: string; playerId: string; reconnectToken: string; state: GameState } {
    let code = generateRoomCode();
    while (this.rooms.has(code)) code = generateRoomCode();

    const playerId = `p_${Math.random().toString(36).slice(2, 9)}`;
    const token = generateToken();
    const host = createPlayer(playerId, playerName.trim() || 'Player 1', 0, {
      isHost: true,
      avatar,
    });

    let state = createInitialGameState(`room_${code}`, code, host, config);

    if (solo) {
      const botCount = Math.min(3, Math.max(1, (config?.maxPlayers ?? 4) - 1));
      for (let i = 0; i < botCount; i++) {
        const res = applyAction(state, playerId, { type: 'add_bot' });
        if (res.ok) state = res.state;
      }
    }

    const entry: RoomEntry = {
      state,
      playerTokens: new Map([[token, playerId]]),
      socketToPlayer: new Map([[socketId, playerId]]),
      botTimer: null,
      turnTimerInterval: null,
      lastUpdated: Date.now(),
    };

    entry.turnTimerInterval = setInterval(() => this.checkTurnTimeout(code), 1000);
    entry.turnTimerInterval.unref();
    this.rooms.set(code, entry);

    return { roomCode: code, playerId, reconnectToken: token, state };
  }

  public joinRoom(
    socketId: string,
    rawCode: string,
    playerName: string,
    avatar?: string,
    reconnectToken?: string
  ): { ok: true; roomCode: string; playerId: string; reconnectToken: string; state: GameState } | { ok: false; error: string } {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found' };

    // Handle automatic reconnect
    if (reconnectToken && room.playerTokens.has(reconnectToken)) {
      const existingId = room.playerTokens.get(reconnectToken)!;
      const p = room.state.players.find((pl) => pl.id === existingId);
      if (p) {
        p.connected = true;
        p.isBot = false; // a returning player takes their seat back from the bot
        if (playerName.trim()) p.name = playerName.trim();
        room.socketToPlayer.set(socketId, existingId);
        room.lastUpdated = Date.now();
        this.broadcast(code, room.state);
        return { ok: true, roomCode: code, playerId: existingId, reconnectToken, state: room.state };
      }
    }

    if (room.state.phase !== 'lobby') {
      return { ok: false, error: 'Game already in progress' };
    }
    if (room.state.players.length >= room.state.config.maxPlayers) {
      return { ok: false, error: 'Room is full' };
    }

    const playerId = `p_${Math.random().toString(36).slice(2, 9)}`;
    const token = generateToken();
    const newPlayer = createPlayer(playerId, playerName.trim() || `Player ${room.state.players.length + 1}`, PLAYER_COLORS.findIndex((c) => !room.state.players.some((p) => p.color === c)), { avatar });
    room.state.players.push(newPlayer);
    room.state.logs.push({
      id: `log_${Date.now()}`,
      timestamp: Date.now(),
      playerId,
      key: 'log.player_joined',
    });

    room.playerTokens.set(token, playerId);
    room.socketToPlayer.set(socketId, playerId);
    room.lastUpdated = Date.now();
    this.broadcast(code, room.state);
    return { ok: true, roomCode: code, playerId, reconnectToken: token, state: room.state };
  }

  public handleDisconnect(socketId: string): void {
    for (const [code, room] of this.rooms.entries()) {
      const playerId = room.socketToPlayer.get(socketId);
      if (!playerId) continue;
      room.socketToPlayer.delete(socketId);
      const stillConnected = [...room.socketToPlayer.values()].includes(playerId);
      if (!stillConnected) {
        const p = room.state.players.find((pl) => pl.id === playerId);
        if (p) {
          p.connected = false;
          room.lastUpdated = Date.now();
          this.broadcast(code, room.state);
        }
      }
      break;
    }
  }

  public handleLeave(socketId: string): void {
    for (const [code, room] of this.rooms.entries()) {
      const playerId = room.socketToPlayer.get(socketId);
      if (!playerId) continue;
      room.socketToPlayer.delete(socketId);
      if (room.state.phase === 'lobby') {
        room.state.players = room.state.players.filter((p) => p.id !== playerId);
        if (room.state.players.length > 0 && !room.state.players.some((p) => p.isHost)) {
          const nextHost = room.state.players.find((p) => !p.isBot) ?? room.state.players[0];
          nextHost.isHost = true;
        }
      } else {
        const p = room.state.players.find((pl) => pl.id === playerId);
        // A seat left mid-game is played by a bot so the table is not stuck.
        if (p) {
          p.connected = false;
          p.isBot = true;
        }
      }
      room.lastUpdated = Date.now();
      this.broadcast(code, room.state);
      this.scheduleBotsIfNeeded(code);
      break;
    }
  }

  public handleAction(
    socketId: string,
    action: GameAction
  ): { ok: boolean; error?: string } {
    for (const [code, room] of this.rooms.entries()) {
      const playerId = room.socketToPlayer.get(socketId);
      if (!playerId) continue;

      const res = applyAction(room.state, playerId, action);
      if (!res.ok) return { ok: false, error: res.error };

      room.state = res.state;
      room.lastUpdated = Date.now();
      this.broadcast(code, room.state, res.sound);
      this.scheduleBotsIfNeeded(code);
      return { ok: true };
    }
    return { ok: false, error: 'You are not in a room' };
  }

  private scheduleBotsIfNeeded(code: string): void {
    const room = this.rooms.get(code);
    if (!room) return;
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
    if (room.state.phase === 'lobby' || room.state.phase === 'finished') return;

    const pendingBot = room.state.players.find((p) => p.isBot && decideBotAction(room.state, p.id) !== null);
    if (!pendingBot) return;

    room.botTimer = setTimeout(() => {
      const r = this.rooms.get(code);
      if (!r) return;
      const action = decideBotAction(r.state, pendingBot.id);
      if (!action) return;
      const res = applyAction(r.state, pendingBot.id, action);
      if (res.ok) {
        r.state = res.state;
        r.lastUpdated = Date.now();
        this.broadcast(code, r.state, res.sound);
        this.scheduleBotsIfNeeded(code);
      }
    }, 650);
  }

  private checkTurnTimeout(code: string): void {
    const room = this.rooms.get(code);
    if (!room || !room.state.turnEndsAt) return;
    if (Date.now() < room.state.turnEndsAt) return;

    // Whoever the table is waiting on: a discard or choice may belong to another player.
    let active = room.state.players[room.state.currentPlayerIndex];
    let autoAction = active ? decideForcedAction(room.state, active.id) : null;
    for (const p of room.state.players) {
      if (autoAction) break;
      active = p;
      autoAction = decideForcedAction(room.state, p.id);
    }
    if (!autoAction) return;

    const res = applyAction(room.state, active.id, autoAction);
    if (res.ok) {
      room.state = res.state;
      room.lastUpdated = Date.now();
      this.broadcast(code, room.state, res.sound);
      this.scheduleBotsIfNeeded(code);
    }
  }
}
