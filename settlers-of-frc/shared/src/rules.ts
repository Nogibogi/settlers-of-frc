import { createSeededRng } from './hex.js';
import { createBalancedDiceBag, createDevDeck, generateBoard, getDefaultMapId, getMapsForMode, revealFogHex } from './maps.js';
import {
  ALL_RESOURCES,
  PLAYER_COLORS,
  type ActionResult,
  type Commodity,
  type GameAction,
  type GameConfig,
  type GameState,
  type HandResources,
  type LogEntry,
  type PlayerState,
  type ProgressTrack,
  type Resource,
  type SoundEvent,
  type TradeOffer,
} from './types.js';

export const COSTS = {
  road: { wood: 1, brick: 1 } as Partial<HandResources>,
  ship: { wood: 1, sheep: 1 } as Partial<HandResources>,
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 } as Partial<HandResources>,
  city: { wheat: 2, ore: 3 } as Partial<HandResources>,
  devCard: { sheep: 1, wheat: 1, ore: 1 } as Partial<HandResources>,
  knight: { sheep: 1, ore: 1 } as Partial<HandResources>,
  activateKnight: { wheat: 1 } as Partial<HandResources>,
};

const TRACK_COMMODITY: Record<ProgressTrack, Commodity> = {
  trade: 'cloth',
  politics: 'coin',
  science: 'paper',
};

const TERRAIN_COMMODITY: Partial<Record<string, Commodity>> = {
  sheep: 'cloth',
  ore: 'coin',
  wood: 'paper',
};

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function emptyHand(): HandResources {
  return { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
}

export function totalCards(hand: HandResources): number {
  return hand.wood + hand.brick + hand.sheep + hand.wheat + hand.ore;
}

export function canAfford(hand: HandResources, cost: Partial<HandResources>): boolean {
  for (const r of ALL_RESOURCES) {
    if ((hand[r] ?? 0) < (cost[r] ?? 0)) return false;
  }
  return true;
}

function payCost(hand: HandResources, cost: Partial<HandResources>): void {
  for (const r of ALL_RESOURCES) {
    hand[r] -= cost[r] ?? 0;
  }
}

function addResources(hand: HandResources, gain: Partial<HandResources>): void {
  for (const r of ALL_RESOURCES) {
    hand[r] += gain[r] ?? 0;
  }
}

export function defaultConfig(mode: GameConfig['mode'] = 'base'): GameConfig {
  switch (mode) {
    case 'expansion':
      return {
        mode: 'expansion',
        mapId: getDefaultMapId('expansion'),
        maxPlayers: 6,
        victoryPoints: 10,
        turnTimerSeconds: 90,
        diceMode: 'balanced',
        draftMode: 'snake',
        friendlyRobber: false,
        specialBuildPhase: true,
        enableSeafarers: false,
        enableCitiesKnights: false,
      };
    case 'seafarers':
      return {
        mode: 'seafarers',
        mapId: getDefaultMapId('seafarers'),
        maxPlayers: 4,
        victoryPoints: 12,
        turnTimerSeconds: 90,
        diceMode: 'balanced',
        draftMode: 'snake',
        friendlyRobber: false,
        specialBuildPhase: false,
        enableSeafarers: true,
        enableCitiesKnights: false,
      };
    case 'cities_knights':
      return {
        mode: 'cities_knights',
        mapId: getDefaultMapId('cities_knights'),
        maxPlayers: 4,
        victoryPoints: 13,
        turnTimerSeconds: 105,
        diceMode: 'balanced',
        draftMode: 'snake',
        friendlyRobber: false,
        specialBuildPhase: false,
        enableSeafarers: false,
        enableCitiesKnights: true,
      };
    case 'custom':
      return {
        mode: 'custom',
        mapId: getDefaultMapId('custom'),
        maxPlayers: 6,
        victoryPoints: 12,
        turnTimerSeconds: 90,
        diceMode: 'balanced',
        draftMode: 'snake',
        friendlyRobber: true,
        specialBuildPhase: true,
        enableSeafarers: true,
        enableCitiesKnights: true,
      };
    case 'base':
    default:
      return {
        mode: 'base',
        mapId: getDefaultMapId('base'),
        maxPlayers: 4,
        victoryPoints: 10,
        turnTimerSeconds: 90,
        diceMode: 'classic',
        draftMode: 'snake',
        friendlyRobber: false,
        specialBuildPhase: false,
        enableSeafarers: false,
        enableCitiesKnights: false,
      };
  }
}

export function createPlayer(
  id: string,
  name: string,
  colorIndex: number,
  options: { isBot?: boolean; isHost?: boolean; avatar?: string } = {}
): PlayerState {
  return {
    id,
    name,
    color: PLAYER_COLORS[colorIndex % PLAYER_COLORS.length],
    isBot: options.isBot ?? false,
    connected: true,
    isHost: options.isHost ?? false,
    avatar: options.avatar,
    resources: emptyHand(),
    commodities: { cloth: 0, coin: 0, paper: 0 },
    devCards: [],
    improvements: { trade: 0, politics: 0, science: 0 },
    knightsPlayed: 0,
    longestRoadLength: 0,
    vpHidden: 0,
    vpBonus: 0,
    settlementsLeft: 5,
    citiesLeft: 4,
    roadsLeft: 15,
    shipsLeft: 15,
    islandsVisited: [],
    hasRolled: false,
    devCardPlayedThisTurn: false,
  };
}

export function createInitialGameState(
  roomId: string,
  roomCode: string,
  host: PlayerState,
  configOverride?: Partial<GameConfig>
): GameState {
  const baseCfg = defaultConfig(configOverride?.mode ?? 'base');
  const config: GameConfig = { ...baseCfg, ...configOverride };
  const board = generateBoard(config);
  const rng = createSeededRng(config.mapSeed ?? Date.now());

  return {
    roomId,
    roomCode,
    config,
    phase: 'lobby',
    turnNumber: 0,
    currentPlayerIndex: 0,
    setupOrder: [],
    setupStep: 0,
    dice: null,
    diceBag: createBalancedDiceBag(rng),
    hexes: board.hexes,
    vertices: board.vertices,
    edges: board.edges,
    ports: board.ports,
    players: [host],
    devDeck: createDevDeck(config, rng),
    longestRoadOwnerId: null,
    largestArmyOwnerId: null,
    metropolisOwners: {},
    barbarianPosition: 0,
    tradeOffers: [],
    pendingDiscards: {},
    pendingGoldChoices: {},
    freeRoadsLeft: 0,
    lastBuildEdgeByPlayer: {},
    specialBuildQueue: [],
    turnEndsAt: null,
    winnerId: null,
    logs: [],
  };
}

function addLog(
  state: GameState,
  key: string,
  playerId?: string,
  params?: Record<string, string | number>
): void {
  const entry: LogEntry = {
    id: makeId('log'),
    timestamp: Date.now(),
    playerId,
    key,
    params,
  };
  state.logs.push(entry);
  if (state.logs.length > 120) {
    state.logs.splice(0, state.logs.length - 120);
  }
}

export function getPublicVictoryPoints(state: GameState, playerId: string): number {
  let vp = 0;
  for (const v of Object.values(state.vertices)) {
    if (v.building?.ownerId === playerId) {
      vp += v.building.type === 'city' ? 2 : 1;
      if (v.building.isMetropolis) vp += 2;
    }
  }
  if (state.longestRoadOwnerId === playerId) vp += 2;
  if (state.largestArmyOwnerId === playerId) vp += 2;
  const p = state.players.find((pl) => pl.id === playerId);
  if (p) vp += p.vpBonus;
  return vp;
}

export function getTotalVictoryPoints(state: GameState, playerId: string): number {
  const p = state.players.find((pl) => pl.id === playerId);
  return getPublicVictoryPoints(state, playerId) + (p?.vpHidden ?? 0);
}

export function getPlayerTradeRatio(state: GameState, playerId: string, resource: Resource): 2 | 3 | 4 {
  let best: 2 | 3 | 4 = 4;
  for (const v of Object.values(state.vertices)) {
    if (v.building?.ownerId === playerId && v.port) {
      if (v.port === resource) return 2;
      if (v.port === 'any') best = 3;
    }
  }
  return best;
}

export function computeLongestRoad(state: GameState, playerId: string): number {
  const playerEdges = Object.values(state.edges).filter((e) => e.road?.ownerId === playerId);
  if (playerEdges.length === 0) return 0;

  const adj = new Map<string, string[]>();
  for (const e of playerEdges) {
    if (!adj.has(e.v1)) adj.set(e.v1, []);
    if (!adj.has(e.v2)) adj.set(e.v2, []);
    adj.get(e.v1)!.push(e.id);
    adj.get(e.v2)!.push(e.id);
  }

  let best = 0;
  const visited = new Set<string>();

  function dfs(vId: string, length: number): void {
    if (length > best) best = length;
    const building = state.vertices[vId]?.building;
    // Opponent settlement/city splits the road!
    if (length > 0 && building && building.ownerId !== playerId) return;

    const eIds = adj.get(vId) ?? [];
    for (const eId of eIds) {
      if (visited.has(eId)) continue;
      visited.add(eId);
      const edge = state.edges[eId];
      const nextV = edge.v1 === vId ? edge.v2 : edge.v1;
      dfs(nextV, length + 1);
      visited.delete(eId);
    }
  }

  for (const startV of adj.keys()) {
    dfs(startV, 0);
  }
  return best;
}

export function updateAwards(state: GameState): void {
  // Longest Road (min 5)
  let topRoadLen = state.longestRoadOwnerId
    ? computeLongestRoad(state, state.longestRoadOwnerId)
    : 4;
  let newRoadOwner = state.longestRoadOwnerId;

  for (const p of state.players) {
    const len = computeLongestRoad(state, p.id);
    p.longestRoadLength = len;
    if (len >= 5 && len > topRoadLen) {
      topRoadLen = len;
      newRoadOwner = p.id;
    }
  }
  if (newRoadOwner && topRoadLen < 5) newRoadOwner = null;
  if (newRoadOwner !== state.longestRoadOwnerId) {
    state.longestRoadOwnerId = newRoadOwner;
    if (newRoadOwner) addLog(state, 'log.longest_road', newRoadOwner, { len: topRoadLen });
  }

  // Largest Army (min 3)
  let topArmy = state.largestArmyOwnerId
    ? (state.players.find((p) => p.id === state.largestArmyOwnerId)?.knightsPlayed ?? 2)
    : 2;
  let newArmyOwner = state.largestArmyOwnerId;

  for (const p of state.players) {
    if (p.knightsPlayed >= 3 && p.knightsPlayed > topArmy) {
      topArmy = p.knightsPlayed;
      newArmyOwner = p.id;
    }
  }
  if (newArmyOwner !== state.largestArmyOwnerId) {
    state.largestArmyOwnerId = newArmyOwner;
    if (newArmyOwner) addLog(state, 'log.largest_army', newArmyOwner, { count: topArmy });
  }
}

export function checkVictory(state: GameState): string | null {
  for (const p of state.players) {
    if (getTotalVictoryPoints(state, p.id) >= state.config.victoryPoints) {
      state.phase = 'finished';
      state.winnerId = p.id;
      state.turnEndsAt = null;
      addLog(state, 'log.victory', p.id, { vp: getTotalVictoryPoints(state, p.id) });
      return p.id;
    }
  }
  return null;
}

export function isValidSettlementVertex(
  state: GameState,
  playerId: string,
  vertexId: string,
  isSetup: boolean
): boolean {
  const v = state.vertices[vertexId];
  if (!v || v.building) return false;

  // Must touch at least one non-water hex
  const touchesLand = v.hexIds.some((hId) => state.hexes[hId]?.terrain !== 'water');
  if (!touchesLand) return false;

  // Distance rule: no adjacent buildings
  for (const nId of v.neighborVertexIds) {
    if (state.vertices[nId]?.building) return false;
  }

  if (isSetup) return true;

  // Normal build: must connect to own road or ship
  return v.edgeIds.some((eId) => state.edges[eId]?.road?.ownerId === playerId);
}

export function isValidRoadEdge(
  state: GameState,
  playerId: string,
  edgeId: string,
  isShip: boolean,
  isSetup: boolean
): boolean {
  const e = state.edges[edgeId];
  if (!e || e.road) return false;

  if (isShip) {
    if (!state.config.enableSeafarers) return false;
    if (!e.isWaterEdge && !e.isCoastEdge) return false;
    if (e.hexIds.some((hId) => state.hexes[hId]?.hasPirate)) return false;
  } else {
    if (e.isWaterEdge) return false;
  }

  if (isSetup) {
    const lastV = Object.values(state.vertices).find(
      (v) => v.building?.ownerId === playerId && v.edgeIds.every((id) => !state.edges[id]?.road)
    );
    if (lastV) return e.v1 === lastV.id || e.v2 === lastV.id;
  }

  // Must connect to own building or unblocked own road/ship
  for (const vId of [e.v1, e.v2]) {
    const v = state.vertices[vId];
    if (v.building?.ownerId === playerId) return true;
    if (v.building && v.building.ownerId !== playerId) continue;
    if (v.edgeIds.some((id) => id !== edgeId && state.edges[id]?.road?.ownerId === playerId)) {
      return true;
    }
  }
  return false;
}

function setTurnTimer(state: GameState): void {
  if (state.config.turnTimerSeconds > 0 && state.phase !== 'lobby' && state.phase !== 'finished') {
    state.turnEndsAt = Date.now() + state.config.turnTimerSeconds * 1000;
  } else {
    state.turnEndsAt = null;
  }
}

function grantInitialResourcesForSecondSettlement(state: GameState, player: PlayerState, vertexId: string): void {
  const v = state.vertices[vertexId];
  if (!v) return;
  for (const hId of v.hexIds) {
    const h = state.hexes[hId];
    if (!h) continue;
    if (ALL_RESOURCES.includes(h.terrain as Resource)) {
      player.resources[h.terrain as Resource] += 1;
    }
  }
}

function advanceSetup(state: GameState): void {
  const n = state.players.length;
  state.setupStep++;
  const totalSteps = n * 4;

  if (state.setupStep >= totalSteps) {
    state.phase = 'roll';
    state.currentPlayerIndex = 0;
    state.turnNumber = 1;
    setTurnTimer(state);
    addLog(state, 'log.game_started');
    return;
  }

  const slot = Math.floor(state.setupStep / 2);
  const activePlayerId = state.setupOrder[slot];
  state.currentPlayerIndex = state.players.findIndex((p) => p.id === activePlayerId);

  if (state.setupStep < n * 2) {
    state.phase = state.setupStep % 2 === 0 ? 'setup_settlement_1' : 'setup_road_1';
  } else {
    state.phase = state.setupStep % 2 === 0 ? 'setup_settlement_2' : 'setup_road_2';
  }
  setTurnTimer(state);
}

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

export function applyAction(
  currentState: GameState,
  playerId: string,
  action: GameAction
): ActionResult {
  const state = cloneState(currentState);
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Player not in room' };

  const activePlayer = state.players[state.currentPlayerIndex];
  const isMyTurn = activePlayer?.id === playerId;
  let sound: SoundEvent | undefined;

  switch (action.type) {
    case 'update_config': {
      if (state.phase !== 'lobby') return { ok: false, error: 'Game already started' };
      if (!player.isHost) return { ok: false, error: 'Only host can update settings' };
      const nextMode = action.config.mode ?? state.config.mode;
      const preset = action.config.mode ? defaultConfig(nextMode) : state.config;
      const merged = { ...preset, ...action.config };
      const validMaps = getMapsForMode(nextMode).map((m) => m.id);
      if (!merged.mapId || !validMaps.includes(merged.mapId)) {
        merged.mapId = getDefaultMapId(nextMode);
      }
      state.config = merged;
      const board = generateBoard(state.config);
      state.hexes = board.hexes;
      state.vertices = board.vertices;
      state.edges = board.edges;
      state.ports = board.ports;
      state.devDeck = createDevDeck(state.config, createSeededRng(Date.now()));
      return { ok: true, state };
    }

    case 'add_bot': {
      if (state.phase !== 'lobby') return { ok: false, error: 'Game already started' };
      if (!player.isHost) return { ok: false, error: 'Only host can add bots' };
      if (state.players.length >= state.config.maxPlayers) return { ok: false, error: 'Room is full' };
      const botNum = state.players.filter((p) => p.isBot).length + 1;
      const bot = createPlayer(
        `bot_${Math.random().toString(36).slice(2, 8)}`,
        `Bot ${botNum}`,
        state.players.length,
        { isBot: true }
      );
      state.players.push(bot);
      addLog(state, 'log.player_joined', bot.id);
      return { ok: true, state };
    }

    case 'remove_bot': {
      if (state.phase !== 'lobby') return { ok: false, error: 'Game already started' };
      if (!player.isHost) return { ok: false, error: 'Only host can remove bots' };
      state.players = state.players.filter((p) => !(p.id === action.botId && p.isBot));
      return { ok: true, state };
    }

    case 'start_game': {
      if (state.phase !== 'lobby') return { ok: false, error: 'Game already started' };
      if (!player.isHost) return { ok: false, error: 'Only host can start' };
      if (state.players.length < 2) return { ok: false, error: 'Need at least 2 players' };

      const forward = state.players.map((p) => p.id);
      const backward = [...forward].reverse();
      state.setupOrder =
        state.config.draftMode === 'snake' ? [...forward, ...backward] : [...forward, ...forward];
      state.setupStep = 0;
      state.currentPlayerIndex = 0;
      state.phase = 'setup_settlement_1';
      state.turnNumber = 0;
      setTurnTimer(state);
      addLog(state, 'log.setup_started');
      return { ok: true, state, sound: 'your_turn' };
    }

    case 'build_settlement': {
      const isSetup = state.phase === 'setup_settlement_1' || state.phase === 'setup_settlement_2';
      if (!isMyTurn && state.phase !== 'special_build') return { ok: false, error: 'Not your turn' };
      if (isSetup && !isMyTurn) return { ok: false, error: 'Not your turn' };
      if (!isSetup && state.phase !== 'main' && state.phase !== 'special_build') {
        return { ok: false, error: 'Cannot build settlement now' };
      }
      if (player.settlementsLeft <= 0) return { ok: false, error: 'No settlements left' };
      if (!isValidSettlementVertex(state, playerId, action.vertexId, isSetup)) {
        return { ok: false, error: 'Invalid settlement location' };
      }
      if (!isSetup && !canAfford(player.resources, COSTS.settlement)) {
        return { ok: false, error: 'Insufficient resources' };
      }

      if (!isSetup) payCost(player.resources, COSTS.settlement);
      const v = state.vertices[action.vertexId];
      v.building = { ownerId: playerId, type: 'settlement' };
      player.settlementsLeft -= 1;

      // Seafarers: island discovery VP bonus
      if (state.config.enableSeafarers) {
        for (const hId of v.hexIds) {
          const h = state.hexes[hId];
          if (h?.islandId && h.islandId > 1 && !player.islandsVisited.includes(h.islandId)) {
            player.islandsVisited.push(h.islandId);
            player.vpBonus += 2;
            addLog(state, 'log.island_bonus', playerId, { island: h.islandId });
          }
          if (h?.isFog) {
            revealFogHex(h, createSeededRng(Date.now() + h.q * 13 + h.r * 7));
            sound = 'fog_discover';
            addLog(state, 'log.fog_revealed', playerId, { terrain: h.terrain });
          }
        }
      }

      if (state.phase === 'setup_settlement_2') {
        grantInitialResourcesForSecondSettlement(state, player, action.vertexId);
      }

      addLog(state, 'log.built_settlement', playerId);
      updateAwards(state);
      sound = sound ?? 'build_settlement';

      if (isSetup) {
        advanceSetup(state);
      } else if (checkVictory(state)) {
        sound = 'victory';
      }
      return { ok: true, state, sound };
    }

    case 'build_city': {
      if (state.phase !== 'main' && state.phase !== 'special_build') {
        return { ok: false, error: 'Cannot build city now' };
      }
      if (!isMyTurn && state.phase !== 'special_build') return { ok: false, error: 'Not your turn' };
      const v = state.vertices[action.vertexId];
      if (!v || v.building?.ownerId !== playerId || v.building.type !== 'settlement') {
        return { ok: false, error: 'Must upgrade your own settlement' };
      }
      if (player.citiesLeft <= 0) return { ok: false, error: 'No cities left' };
      if (!canAfford(player.resources, COSTS.city)) return { ok: false, error: 'Insufficient resources' };

      payCost(player.resources, COSTS.city);
      v.building = { ownerId: playerId, type: 'city' };
      player.citiesLeft -= 1;
      player.settlementsLeft += 1;
      addLog(state, 'log.built_city', playerId);
      sound = 'build_city';
      if (checkVictory(state)) sound = 'victory';
      return { ok: true, state, sound };
    }

    case 'build_road': {
      const isSetup = state.phase === 'setup_road_1' || state.phase === 'setup_road_2';
      const isFree = state.phase === 'road_building' && state.freeRoadsLeft > 0;
      if (!isMyTurn && state.phase !== 'special_build') return { ok: false, error: 'Not your turn' };
      if (!isSetup && !isFree && state.phase !== 'main' && state.phase !== 'special_build') {
        return { ok: false, error: 'Cannot build road now' };
      }

      const isShip = Boolean(action.isShip);
      if (!isValidRoadEdge(state, playerId, action.edgeId, isShip, isSetup)) {
        return { ok: false, error: 'Invalid road/ship placement' };
      }

      if (isShip && player.shipsLeft <= 0) return { ok: false, error: 'No ships left' };
      if (!isShip && player.roadsLeft <= 0) return { ok: false, error: 'No roads left' };

      const cost = isShip ? COSTS.ship : COSTS.road;
      if (!isSetup && !isFree) {
        if (!canAfford(player.resources, cost)) return { ok: false, error: 'Insufficient resources' };
        payCost(player.resources, cost);
      }

      const edge = state.edges[action.edgeId];
      edge.road = { ownerId: playerId, type: isShip ? 'ship' : 'road', builtThisTurn: true };
      if (isShip) player.shipsLeft -= 1;
      else player.roadsLeft -= 1;
      state.lastBuildEdgeByPlayer[playerId] = action.edgeId;

      // Seafarers: reveal fog adjacent to newly placed ship
      if (isShip) {
        for (const hId of edge.hexIds) {
          const h = state.hexes[hId];
          if (h?.isFog) {
            revealFogHex(h, createSeededRng(Date.now() + h.q * 17 + h.r * 31));
            addLog(state, 'log.fog_revealed', playerId, { terrain: h.terrain });
            sound = 'fog_discover';
          }
        }
      }

      addLog(state, isShip ? 'log.built_ship' : 'log.built_road', playerId);
      updateAwards(state);
      sound = sound ?? (isShip ? 'build_ship' : 'build_road');

      if (isSetup) {
        advanceSetup(state);
      } else if (isFree) {
        state.freeRoadsLeft -= 1;
        if (state.freeRoadsLeft <= 0) state.phase = 'main';
      }
      if (checkVictory(state)) sound = 'victory';
      return { ok: true, state, sound };
    }

    case 'move_ship': {
      if (state.phase !== 'main' || !isMyTurn) return { ok: false, error: 'Cannot move ship now' };
      if (!state.config.enableSeafarers) return { ok: false, error: 'Seafarers disabled' };
      const from = state.edges[action.fromEdgeId];
      if (!from || from.road?.ownerId !== playerId || from.road.type !== 'ship') {
        return { ok: false, error: 'Invalid source ship' };
      }
      if (from.road.builtThisTurn) return { ok: false, error: 'Cannot move ship built this turn' };
      from.road = null;
      if (!isValidRoadEdge(state, playerId, action.toEdgeId, true, false)) {
        return { ok: false, error: 'Invalid destination' };
      }
      state.edges[action.toEdgeId].road = { ownerId: playerId, type: 'ship', builtThisTurn: true };
      updateAwards(state);
      addLog(state, 'log.moved_ship', playerId);
      return { ok: true, state, sound: 'build_ship' };
    }

    case 'roll_dice': {
      if (state.phase !== 'roll' || !isMyTurn) return { ok: false, error: 'Cannot roll now' };

      let d1: number;
      let d2: number;
      let total: number;

      if (state.config.diceMode === 'balanced') {
        if (state.diceBag.length === 0) {
          state.diceBag = createBalancedDiceBag(createSeededRng(Date.now()));
        }
        total = state.diceBag.pop()!;
        d1 = Math.max(1, Math.min(6, Math.floor(total / 2)));
        d2 = total - d1;
        if (d2 > 6) {
          d2 = 6;
          d1 = total - 6;
        }
      } else {
        d1 = 1 + Math.floor(Math.random() * 6);
        d2 = 1 + Math.floor(Math.random() * 6);
        total = d1 + d2;
      }

      let eventDie: 'barbarian' | 'trade' | 'politics' | 'science' | undefined;
      if (state.config.enableCitiesKnights) {
        const roll = Math.random();
        if (roll < 0.5) eventDie = 'barbarian';
        else if (roll < 0.67) eventDie = 'trade';
        else if (roll < 0.84) eventDie = 'politics';
        else eventDie = 'science';
      }

      state.dice = { d1, d2, total, eventDie };
      player.hasRolled = true;
      addLog(state, 'log.rolled_dice', playerId, { d1, d2, total });

      // Cities & Knights Barbarian ship advance
      if (eventDie === 'barbarian' && state.config.enableCitiesKnights) {
        state.barbarianPosition += 1;
        if (state.barbarianPosition >= 7) {
          state.barbarianPosition = 0;
          resolveBarbarianAttack(state);
          sound = 'barbarian';
        }
      }

      if (total === 7) {
        const discards: Record<string, number> = {};
        for (const p of state.players) {
          const count = totalCards(p.resources);
          if (count > 7) {
            discards[p.id] = Math.floor(count / 2);
          }
        }
        state.pendingDiscards = discards;
        state.phase = Object.keys(discards).length > 0 ? 'discard' : 'move_robber';
        return { ok: true, state, sound: sound ?? 'robber' };
      }

      // Distribute resources & commodities
      let anyDistributed = false;
      const goldPending: Record<string, number> = {};

      for (const hex of Object.values(state.hexes)) {
        if (hex.number !== total || hex.hasRobber || hex.terrain === 'water' || hex.terrain === 'desert' || hex.terrain === 'fog') {
          continue;
        }
        for (const vId of hex.vertexIds) {
          const b = state.vertices[vId]?.building;
          if (!b) continue;
          const owner = state.players.find((p) => p.id === b.ownerId);
          if (!owner) continue;

          if (hex.terrain === 'gold') {
            goldPending[owner.id] = (goldPending[owner.id] ?? 0) + (b.type === 'city' ? 2 : 1);
            anyDistributed = true;
          } else {
            const res = hex.terrain as Resource;
            if (b.type === 'city' && state.config.enableCitiesKnights && TERRAIN_COMMODITY[res]) {
              owner.resources[res] += 1;
              owner.commodities[TERRAIN_COMMODITY[res]!] += 1;
            } else {
              owner.resources[res] += b.type === 'city' ? 2 : 1;
            }
            anyDistributed = true;
          }
        }
      }

      if (Object.keys(goldPending).length > 0) {
        state.pendingGoldChoices = goldPending;
        state.phase = 'gold_choice';
      } else {
        state.phase = 'main';
      }

      return { ok: true, state, sound: sound ?? (anyDistributed ? 'resources' : 'dice') };
    }

    case 'discard_resources': {
      const needed = state.pendingDiscards[playerId] ?? 0;
      if (state.phase !== 'discard' || needed <= 0) return { ok: false, error: 'No discard required' };
      const sum = ALL_RESOURCES.reduce((acc, r) => acc + (action.resources[r] ?? 0), 0);
      if (sum !== needed) return { ok: false, error: `Must discard exactly ${needed}` };
      if (!canAfford(player.resources, action.resources)) return { ok: false, error: 'Invalid discard amount' };

      payCost(player.resources, action.resources);
      delete state.pendingDiscards[playerId];
      addLog(state, 'log.discarded', playerId, { count: sum });

      if (Object.keys(state.pendingDiscards).length === 0) {
        state.phase = 'move_robber';
      }
      return { ok: true, state };
    }

    case 'choose_gold_resource': {
      const needed = state.pendingGoldChoices[playerId] ?? 0;
      if (state.phase !== 'gold_choice' || needed <= 0) return { ok: false, error: 'No gold choice pending' };
      const sum = ALL_RESOURCES.reduce((acc, r) => acc + (action.resources[r] ?? 0), 0);
      if (sum !== needed) return { ok: false, error: `Must pick exactly ${needed}` };

      addResources(player.resources, action.resources);
      delete state.pendingGoldChoices[playerId];
      addLog(state, 'log.gold_picked', playerId, { count: sum });
      if (Object.keys(state.pendingGoldChoices).length === 0) {
        state.phase = 'main';
      }
      return { ok: true, state, sound: 'resources' };
    }

    case 'move_robber': {
      if (state.phase !== 'move_robber' || !isMyTurn) return { ok: false, error: 'Cannot move robber now' };
      const targetHex = state.hexes[action.hexId];
      if (!targetHex) return { ok: false, error: 'Hex not found' };

      if (action.isPirate && state.config.enableSeafarers) {
        if (targetHex.terrain !== 'water') return { ok: false, error: 'Pirate must be on water' };
        for (const h of Object.values(state.hexes)) h.hasPirate = false;
        targetHex.hasPirate = true;
      } else {
        if (targetHex.terrain === 'water') return { ok: false, error: 'Robber cannot be on water' };
        if (state.config.friendlyRobber) {
          const touchesWeak = targetHex.vertexIds.some((vId) => {
            const ownerId = state.vertices[vId]?.building?.ownerId;
            return ownerId && ownerId !== playerId && getPublicVictoryPoints(state, ownerId) <= 2;
          });
          if (touchesWeak) return { ok: false, error: 'Friendly robber blocks players with ≤2 VP' };
        }
        for (const h of Object.values(state.hexes)) h.hasRobber = false;
        targetHex.hasRobber = true;
      }

      // Steal one random resource if target player specified
      if (action.targetPlayerId && action.targetPlayerId !== playerId) {
        const victim = state.players.find((p) => p.id === action.targetPlayerId);
        if (victim && totalCards(victim.resources) > 0) {
          const pool: Resource[] = [];
          for (const r of ALL_RESOURCES) {
            for (let i = 0; i < victim.resources[r]; i++) pool.push(r);
          }
          const stolen = pool[Math.floor(Math.random() * pool.length)];
          victim.resources[stolen] -= 1;
          player.resources[stolen] += 1;
          addLog(state, 'log.stole_card', playerId, { victim: victim.name });
        }
      }

      addLog(state, action.isPirate ? 'log.moved_pirate' : 'log.moved_robber', playerId);
      state.phase = 'main';
      return { ok: true, state, sound: 'robber' };
    }

    case 'buy_dev_card': {
      if (state.phase !== 'main' && state.phase !== 'special_build') return { ok: false, error: 'Cannot buy card now' };
      if (!isMyTurn && state.phase !== 'special_build') return { ok: false, error: 'Not your turn' };
      if (state.devDeck.length === 0) return { ok: false, error: 'Dev deck is empty' };
      if (!canAfford(player.resources, COSTS.devCard)) return { ok: false, error: 'Insufficient resources' };

      payCost(player.resources, COSTS.devCard);
      const cardType = state.devDeck.pop()!;
      player.devCards.push({
        id: makeId('dev'),
        type: cardType,
        boughtTurn: state.turnNumber,
        played: false,
      });
      if (cardType === 'victory_point') {
        player.vpHidden += 1;
      }
      addLog(state, 'log.bought_dev_card', playerId);
      sound = 'dev_card';
      if (checkVictory(state)) sound = 'victory';
      return { ok: true, state, sound };
    }

    case 'play_dev_card': {
      if (!isMyTurn) return { ok: false, error: 'Not your turn' };
      if (state.phase !== 'main' && state.phase !== 'roll') return { ok: false, error: 'Cannot play card now' };
      const card = player.devCards.find((c) => c.id === action.cardId);
      if (!card || card.played) return { ok: false, error: 'Card unavailable' };
      if (card.boughtTurn === state.turnNumber) return { ok: false, error: 'Cannot play card bought this turn' };
      if (player.devCardPlayedThisTurn && card.type !== 'victory_point') {
        return { ok: false, error: 'Already played a dev card this turn' };
      }

      card.played = true;
      player.devCardPlayedThisTurn = true;

      if (card.type === 'knight') {
        player.knightsPlayed += 1;
        state.phase = 'move_robber';
        addLog(state, 'log.played_knight', playerId);
        updateAwards(state);
        sound = 'knight';
        if (checkVictory(state)) sound = 'victory';
        return { ok: true, state, sound };
      }

      if (card.type === 'road_building') {
        state.phase = 'road_building';
        state.freeRoadsLeft = 2;
        addLog(state, 'log.played_road_building', playerId);
        return { ok: true, state, sound: 'dev_card' };
      }

      if (card.type === 'year_of_plenty') {
        if (action.resource) player.resources[action.resource] += 1;
        if (action.resource2) player.resources[action.resource2] += 1;
        addLog(state, 'log.played_yop', playerId);
        return { ok: true, state, sound: 'resources' };
      }

      if (card.type === 'monopoly' && action.resource) {
        let taken = 0;
        for (const other of state.players) {
          if (other.id === playerId) continue;
          taken += other.resources[action.resource];
          other.resources[action.resource] = 0;
        }
        player.resources[action.resource] += taken;
        addLog(state, 'log.played_monopoly', playerId, { resource: action.resource, count: taken });
        return { ok: true, state, sound: 'resources' };
      }

      return { ok: true, state, sound: 'dev_card' };
    }

    case 'upgrade_city_improvement': {
      if (!state.config.enableCitiesKnights) return { ok: false, error: 'Cities & Knights disabled' };
      if (state.phase !== 'main' || !isMyTurn) return { ok: false, error: 'Not your turn' };
      const currentLvl = player.improvements[action.track];
      if (currentLvl >= 5) return { ok: false, error: 'Track maxed' };
      const cost = currentLvl + 1;
      const commodity = TRACK_COMMODITY[action.track];
      if (player.commodities[commodity] < cost) return { ok: false, error: 'Insufficient commodities' };

      const hasCity = Object.values(state.vertices).some(
        (v) => v.building?.ownerId === playerId && v.building.type === 'city'
      );
      if (!hasCity) return { ok: false, error: 'Need a city to improve' };

      player.commodities[commodity] -= cost;
      player.improvements[action.track] = currentLvl + 1;
      addLog(state, 'log.city_improved', playerId, { track: action.track, level: currentLvl + 1 });

      // Metropolis award at level >= 4
      if (player.improvements[action.track] >= 4) {
        const prevOwner = state.metropolisOwners[action.track];
        const prevLvl = prevOwner
          ? (state.players.find((p) => p.id === prevOwner)?.improvements[action.track] ?? 0)
          : 3;
        if (player.improvements[action.track] > prevLvl) {
          if (prevOwner) {
            for (const v of Object.values(state.vertices)) {
              if (v.building?.ownerId === prevOwner && v.building.isMetropolis === action.track) {
                delete v.building.isMetropolis;
              }
            }
          }
          const cityV = Object.values(state.vertices).find(
            (v) => v.building?.ownerId === playerId && v.building.type === 'city' && !v.building.isMetropolis
          );
          if (cityV?.building) {
            cityV.building.isMetropolis = action.track;
            state.metropolisOwners[action.track] = playerId;
            addLog(state, 'log.metropolis', playerId, { track: action.track });
          }
        }
      }

      sound = 'build_city';
      if (checkVictory(state)) sound = 'victory';
      return { ok: true, state, sound };
    }

    case 'build_knight': {
      if (!state.config.enableCitiesKnights) return { ok: false, error: 'Cities & Knights disabled' };
      if (state.phase !== 'main' || !isMyTurn) return { ok: false, error: 'Not your turn' };
      const v = state.vertices[action.vertexId];
      if (!v || v.building || v.knight) return { ok: false, error: 'Vertex occupied' };
      const connected = v.edgeIds.some((eId) => state.edges[eId]?.road?.ownerId === playerId);
      if (!connected) return { ok: false, error: 'Must connect to your road' };
      if (!canAfford(player.resources, COSTS.knight)) return { ok: false, error: 'Insufficient resources' };

      payCost(player.resources, COSTS.knight);
      v.knight = { id: makeId('kn'), ownerId: playerId, level: 1, active: false, actedThisTurn: true };
      addLog(state, 'log.built_knight', playerId);
      return { ok: true, state, sound: 'knight' };
    }

    case 'activate_knight': {
      if (!state.config.enableCitiesKnights || state.phase !== 'main' || !isMyTurn) {
        return { ok: false, error: 'Cannot activate knight' };
      }
      const v = state.vertices[action.vertexId];
      if (!v?.knight || v.knight.ownerId !== playerId || v.knight.active) {
        return { ok: false, error: 'Invalid knight' };
      }
      if (!canAfford(player.resources, COSTS.activateKnight)) return { ok: false, error: 'Need 1 wheat' };
      payCost(player.resources, COSTS.activateKnight);
      v.knight.active = true;
      addLog(state, 'log.activated_knight', playerId);
      return { ok: true, state, sound: 'knight' };
    }

    case 'promote_knight': {
      if (!state.config.enableCitiesKnights || state.phase !== 'main' || !isMyTurn) {
        return { ok: false, error: 'Cannot promote knight' };
      }
      const v = state.vertices[action.vertexId];
      if (!v?.knight || v.knight.ownerId !== playerId || v.knight.level >= 3) {
        return { ok: false, error: 'Invalid knight' };
      }
      if (!canAfford(player.resources, COSTS.knight)) return { ok: false, error: 'Need sheep + ore' };
      payCost(player.resources, COSTS.knight);
      v.knight.level = (v.knight.level + 1) as 1 | 2 | 3;
      addLog(state, 'log.promoted_knight', playerId, { level: v.knight.level });
      return { ok: true, state, sound: 'knight' };
    }

    case 'maritime_trade': {
      if (state.phase !== 'main' || !isMyTurn) return { ok: false, error: 'Cannot trade now' };
      const ratio = getPlayerTradeRatio(state, playerId, action.give);
      if (action.giveCount !== ratio) return { ok: false, error: `Requires ${ratio}:1 ratio` };
      if (player.resources[action.give] < ratio) return { ok: false, error: 'Insufficient resources' };

      player.resources[action.give] -= ratio;
      player.resources[action.receive] += 1;
      addLog(state, 'log.bank_trade', playerId, { give: action.give, count: ratio, receive: action.receive });
      return { ok: true, state, sound: 'trade_accept' };
    }

    case 'create_trade': {
      if (state.phase !== 'main') return { ok: false, error: 'Cannot trade now' };
      if (!canAfford(player.resources, action.offer)) return { ok: false, error: 'Insufficient resources to offer' };

      const offer: TradeOffer = {
        id: makeId('tr'),
        fromPlayerId: playerId,
        toPlayerId: action.toPlayerId ?? null,
        offer: action.offer,
        request: action.request,
        status: 'open',
        isCounter: Boolean(action.parentOfferId),
        parentOfferId: action.parentOfferId,
      };
      state.tradeOffers.push(offer);
      if (state.tradeOffers.length > 10) state.tradeOffers.shift();
      addLog(state, offer.isCounter ? 'log.trade_counter' : 'log.trade_offer', playerId);
      return { ok: true, state, sound: offer.isCounter ? 'trade_counter' : 'trade_offer' };
    }

    case 'respond_trade': {
      const offer = state.tradeOffers.find((o) => o.id === action.offerId && o.status === 'open');
      if (!offer) return { ok: false, error: 'Trade offer not found' };

      if (action.decision === 'cancel') {
        if (offer.fromPlayerId !== playerId) return { ok: false, error: 'Only sender can cancel' };
        offer.status = 'cancelled';
        return { ok: true, state };
      }

      if (action.decision === 'decline') {
        offer.status = 'declined';
        return { ok: true, state };
      }

      // Accept
      const sender = state.players.find((p) => p.id === offer.fromPlayerId);
      if (!sender) return { ok: false, error: 'Sender missing' };
      if (!canAfford(sender.resources, offer.offer)) return { ok: false, error: 'Sender lacks resources' };
      if (!canAfford(player.resources, offer.request)) return { ok: false, error: 'You lack requested resources' };

      payCost(sender.resources, offer.offer);
      addResources(sender.resources, offer.request);
      payCost(player.resources, offer.request);
      addResources(player.resources, offer.offer);
      offer.status = 'accepted';

      // Close sibling open offers
      for (const o of state.tradeOffers) {
        if (o.id !== offer.id && o.status === 'open') o.status = 'cancelled';
      }
      addLog(state, 'log.trade_accepted', playerId, { from: sender.name });
      return { ok: true, state, sound: 'trade_accept' };
    }

    case 'pass_special_build': {
      if (state.phase !== 'special_build' || !isMyTurn) return { ok: false, error: 'Not in special build phase' };
      advanceSpecialBuild(state);
      return { ok: true, state };
    }

    case 'end_turn': {
      if (!isMyTurn) return { ok: false, error: 'Not your turn' };
      if (state.phase !== 'main') return { ok: false, error: 'Complete current phase before ending turn' };

      // Clear per-turn flags
      player.hasRolled = false;
      player.devCardPlayedThisTurn = false;
      for (const e of Object.values(state.edges)) {
        if (e.road?.ownerId === playerId) e.road.builtThisTurn = false;
      }
      state.tradeOffers = [];

      // 5-6 Player Special Building Phase
      if (state.config.specialBuildPhase && state.players.length >= 5) {
        const queue: string[] = [];
        for (let i = 1; i < state.players.length; i++) {
          queue.push(state.players[(state.currentPlayerIndex + i) % state.players.length].id);
        }
        state.specialBuildQueue = queue;
        state.returnPhaseAfterSpecial = 'roll';
        advanceSpecialBuild(state);
        return { ok: true, state };
      }

      moveToNextPlayerTurn(state);
      return { ok: true, state, sound: 'your_turn' };
    }

    default:
      return { ok: false, error: 'Unknown action' };
  }
}

function advanceSpecialBuild(state: GameState): void {
  if (state.specialBuildQueue.length === 0) {
    moveToNextPlayerTurn(state);
    return;
  }
  const nextId = state.specialBuildQueue.shift()!;
  const idx = state.players.findIndex((p) => p.id === nextId);
  if (idx >= 0) {
    state.currentPlayerIndex = idx;
    state.phase = 'special_build';
    setTurnTimer(state);
  } else {
    advanceSpecialBuild(state);
  }
}

function moveToNextPlayerTurn(state: GameState): void {
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  state.turnNumber += 1;
  state.phase = 'roll';
  state.dice = null;
  setTurnTimer(state);
}

function resolveBarbarianAttack(state: GameState): void {
  let cityCount = 0;
  let knightStrength = 0;
  const playerStrength: Record<string, number> = {};

  for (const v of Object.values(state.vertices)) {
    if (v.building?.type === 'city') cityCount++;
    if (v.knight?.active) {
      knightStrength += v.knight.level;
      playerStrength[v.knight.ownerId] = (playerStrength[v.knight.ownerId] ?? 0) + v.knight.level;
      v.knight.active = false;
    }
  }

  if (knightStrength >= cityCount) {
    // Players win! Highest contributor gets Defender of Catan (+1 VP)
    let bestId: string | null = null;
    let bestVal = 0;
    for (const [id, val] of Object.entries(playerStrength)) {
      if (val > bestVal) {
        bestVal = val;
        bestId = id;
      }
    }
    if (bestId) {
      const p = state.players.find((pl) => pl.id === bestId);
      if (p) {
        p.vpBonus += 1;
        addLog(state, 'log.barbarian_defended', bestId);
      }
    }
  } else {
    // Barbarians pillage a city from the weakest defending player with a city
    let victim: PlayerState | null = null;
    let lowest = Infinity;
    for (const p of state.players) {
      const hasCity = Object.values(state.vertices).some(
        (v) => v.building?.ownerId === p.id && v.building.type === 'city' && !v.building.isMetropolis
      );
      if (!hasCity) continue;
      const str = playerStrength[p.id] ?? 0;
      if (str < lowest) {
        lowest = str;
        victim = p;
      }
    }
    if (victim) {
      const cityV = Object.values(state.vertices).find(
        (v) => v.building?.ownerId === victim!.id && v.building.type === 'city' && !v.building.isMetropolis
      );
      if (cityV?.building) {
        cityV.building.type = 'settlement';
        victim.citiesLeft += 1;
        victim.settlementsLeft -= 1;
        addLog(state, 'log.barbarian_pillaged', victim.id);
      }
    }
  }
}
