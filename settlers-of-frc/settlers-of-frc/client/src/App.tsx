import React, { useEffect, useState } from 'react';
import {
  ALL_RESOURCES,
  t,
  type GameAction,
  type GameState,
  type HandResources,
  type Language,
} from '@settlers-frc/shared';
import { initDiscordActivity } from './lib/discord';
import { clearSession, getSocket, loadSession, saveSession } from './lib/socket';
import { soundEngine } from './lib/sound';
import { Logo } from './components/Logo';
import { Lobby } from './components/Lobby';
import { HexBoard, type BuildMode } from './components/HexBoard';
import { PlayerPanel } from './components/PlayerPanel';
import { ActionBar } from './components/ActionBar';
import { TradeModal } from './components/TradeModal';
import { GameLog } from './components/GameLog';

export const App: React.FC = () => {
  const [lang, setLang] = useState<Language>('he');
  const [muted, setMuted] = useState(soundEngine.isMuted());
  const [volume, setVolume] = useState(soundEngine.getVolume());
  const [playerName, setPlayerName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [myPlayerId, setMyPlayerId] = useState('');
  const [roomState, setRoomState] = useState<GameState | null>(null);
  const [connected, setConnected] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [buildMode, setBuildMode] = useState<BuildMode>('none');
  const [tradeOpen, setTradeOpen] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [avatar, setAvatar] = useState<string | undefined>();

  // Sync RTL/LTR direction on document
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
  }, [lang]);

  // Turn countdown tick
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Discord SDK + Socket lifecycle + auto-reconnect
  useEffect(() => {
    const socket = getSocket();

    initDiscordActivity().then((ctx) => {
      if (ctx.username) setPlayerName(ctx.username);
      if (ctx.avatar) setAvatar(ctx.avatar);
    });

    const onConnect = () => {
      setConnected(true);
      const saved = loadSession();
      if (saved) {
        socket.emit('join_room', {
          roomCode: saved.roomCode,
          playerName: saved.playerName,
          reconnectToken: saved.reconnectToken,
        });
      }
    };

    const onDisconnect = () => setConnected(false);

    const onSession = (payload: { playerId: string; reconnectToken: string; roomCode: string }) => {
      setMyPlayerId(payload.playerId);
      saveSession({
        playerId: payload.playerId,
        reconnectToken: payload.reconnectToken,
        roomCode: payload.roomCode,
        playerName: playerName || 'Player',
      });
    };

    const onRoomState = (next: GameState) => {
      setRoomState(next);
      if (next.phase !== 'main') setBuildMode('none');
    };

    const onSound = (ev: Parameters<typeof soundEngine.play>[0]) => {
      soundEngine.play(ev);
    };

    const onErr = (msg: string) => {
      setToast(msg);
      setTimeout(() => setToast(null), 3200);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('session_assigned', onSession);
    socket.on('room_state', onRoomState);
    socket.on('sound_event', onSound);
    socket.on('error_toast', onErr);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('session_assigned', onSession);
      socket.off('room_state', onRoomState);
      socket.off('sound_event', onSound);
      socket.off('error_toast', onErr);
    };
  }, [playerName]);

  const sendAction = (action: GameAction) => {
    getSocket().emit('game_action', action);
  };

  const handleCreate = (solo: boolean) => {
    getSocket().emit('create_room', {
      playerName: playerName.trim() || (lang === 'he' ? 'שחקן' : 'Player'),
      avatar,
      solo,
    });
  };

  const handleJoin = () => {
    if (!joinCode.trim()) return;
    getSocket().emit('join_room', {
      roomCode: joinCode.trim().toUpperCase(),
      playerName: playerName.trim() || (lang === 'he' ? 'שחקן' : 'Player'),
      avatar,
    });
  };

  const handleLeave = () => {
    getSocket().emit('leave_room');
    clearSession();
    setRoomState(null);
    setBuildMode('none');
    setTradeOpen(false);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleVolume = (val: number) => {
    setVolume(val);
    soundEngine.setVolume(val);
    if (muted && val > 0) {
      setMuted(false);
      soundEngine.setMuted(false);
    }
  };

  const remainingSec =
    roomState?.turnEndsAt ? Math.max(0, Math.ceil((roomState.turnEndsAt - nowMs) / 1000)) : null;

  const activePlayer = roomState ? roomState.players[roomState.currentPlayerIndex] : undefined;
  const openIncomingTrades =
    roomState?.tradeOffers.filter((o) => o.status === 'open' && o.fromPlayerId !== myPlayerId) ?? [];

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="topbar">
        <div className="topbar-left">
          <Logo size={30} />
          <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 99, background: 'rgba(34, 197, 94, 0.16)', color: '#4ade80' }}>
            {t(lang, 'app.free_badge')}
          </span>
        </div>

        <div className="topbar-right">
          {!connected && (
            <span style={{ fontSize: 12, color: '#f5b942', fontWeight: 700 }}>{t(lang, 'common.reconnecting')}</span>
          )}
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => handleVolume(Number(e.target.value))}
            style={{ width: 68, accentColor: '#3b82f6' }}
            aria-label="Volume"
          />
          <button className="pill-btn" onClick={toggleMute} title={muted ? t(lang, 'common.unmute') : t(lang, 'common.mute')}>
            {muted ? '🔇' : '🔊'}
          </button>
          <button className="pill-btn" onClick={() => setLang((l) => (l === 'he' ? 'en' : 'he'))}>
            {lang === 'he' ? 'EN' : 'עב'}
          </button>
          {roomState && (
            <button className="pill-btn" onClick={handleLeave}>{t(lang, 'common.leave')}</button>
          )}
        </div>
      </header>

      {/* Landing Screen */}
      {!roomState && (
        <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card" style={{ width: '100%', maxWidth: 460, padding: 28, display: 'flex', flexDirection: 'column', gap: 16, textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <Logo size={64} compact />
            </div>
            <h1 style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>{t(lang, 'app.title')}</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.5 }}>{t(lang, 'app.subtitle')}</p>

            <input
              type="text"
              placeholder={t(lang, 'common.player_name')}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              style={{ padding: '11px 14px', borderRadius: 12, background: 'var(--bg-panel)', border: '1px solid var(--border-strong)', fontSize: 14 }}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button className="primary-btn" onClick={() => handleCreate(false)}>
                {t(lang, 'common.create_room')}
              </button>
              <button className="secondary-btn" onClick={() => handleCreate(true)}>
                🤖 {t(lang, 'common.solo')}
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <input
                type="text"
                placeholder={t(lang, 'common.room_code')}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={6}
                style={{ flex: 1, padding: '10px 12px', borderRadius: 10, background: 'var(--bg-panel)', border: '1px solid var(--border-subtle)', letterSpacing: '0.1em', textAlign: 'center', fontWeight: 700 }}
              />
              <button className="secondary-btn" onClick={handleJoin}>{t(lang, 'common.join_room')}</button>
            </div>
          </div>
        </main>
      )}

      {/* Lobby */}
      {roomState && roomState.phase === 'lobby' && (
        <Lobby
          state={roomState}
          myPlayerId={myPlayerId}
          lang={lang}
          onAction={sendAction}
          onLeave={handleLeave}
        />
      )}

      {/* Active Game */}
      {roomState && roomState.phase !== 'lobby' && (
        <>
          <div className="game-layout">
            <PlayerPanel state={roomState} myPlayerId={myPlayerId} lang={lang} />

            <div className="board-stage">
              <div className="phase-banner">
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: activePlayer?.color ?? '#f5b942' }} />
                <span>{activePlayer?.name} — {t(lang, `phase.${roomState.phase}`)}</span>
                {remainingSec !== null && (
                  <span style={{ color: remainingSec <= 15 ? '#ef4444' : '#93c5fd' }}>⏱ {remainingSec}s</span>
                )}
              </div>

              <HexBoard
                state={roomState}
                myPlayerId={myPlayerId}
                buildMode={buildMode}
                onVertexClick={(vertexId) => {
                  if (roomState.phase === 'setup_settlement_1' || roomState.phase === 'setup_settlement_2' || buildMode === 'settlement') {
                    sendAction({ type: 'build_settlement', vertexId });
                    setBuildMode('none');
                  } else if (buildMode === 'city') {
                    sendAction({ type: 'build_city', vertexId });
                    setBuildMode('none');
                  } else if (buildMode === 'knight') {
                    sendAction({ type: 'build_knight', vertexId });
                    setBuildMode('none');
                  }
                }}
                onEdgeClick={(edgeId, isShip) => {
                  sendAction({ type: 'build_road', edgeId, isShip });
                  setBuildMode('none');
                }}
                onHexClick={(hexId) => {
                  if (roomState.phase === 'move_robber') {
                    const hex = roomState.hexes[hexId];
                    const targetOwner = hex.vertexIds
                      .map((vId) => roomState.vertices[vId]?.building?.ownerId)
                      .find((id) => id && id !== myPlayerId);
                    sendAction({
                      type: 'move_robber',
                      hexId,
                      targetPlayerId: targetOwner,
                      isPirate: hex.terrain === 'water',
                    });
                  }
                }}
              />

              {/* Incoming Player Trade Offer Toast */}
              {openIncomingTrades.length > 0 && (
                <div className="trade-floating" style={{ bottom: 'auto', top: 54 }}>
                  {openIncomingTrades.slice(0, 1).map((offer) => {
                    const sender = roomState.players.find((p) => p.id === offer.fromPlayerId);
                    return (
                      <div key={offer.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <strong style={{ fontSize: 13 }}>🤝 {sender?.name} — {t(lang, 'log.trade_offer')}</strong>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {t(lang, 'trade.get')}: {ALL_RESOURCES.filter((r) => (offer.offer[r] ?? 0) > 0).map((r) => `${r}:${offer.offer[r]}`).join(', ')}
                          <br />
                          {t(lang, 'trade.give')}: {ALL_RESOURCES.filter((r) => (offer.request[r] ?? 0) > 0).map((r) => `${r}:${offer.request[r]}`).join(', ')}
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            className="primary-btn"
                            style={{ flex: 1, padding: '6px 8px', fontSize: 12 }}
                            onClick={() => sendAction({ type: 'respond_trade', offerId: offer.id, decision: 'accept' })}
                          >
                            {t(lang, 'trade.accept')}
                          </button>
                          <button
                            className="secondary-btn"
                            style={{ flex: 1, padding: '6px 8px', fontSize: 12 }}
                            onClick={() => sendAction({ type: 'respond_trade', offerId: offer.id, decision: 'decline' })}
                          >
                            {t(lang, 'trade.decline')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {tradeOpen && (
                <TradeModal
                  state={roomState}
                  myPlayerId={myPlayerId}
                  lang={lang}
                  onAction={sendAction}
                  onClose={() => setTradeOpen(false)}
                />
              )}
            </div>

            <GameLog state={roomState} lang={lang} />
          </div>

          <ActionBar
            state={roomState}
            myPlayerId={myPlayerId}
            lang={lang}
            buildMode={buildMode}
            onSetBuildMode={setBuildMode}
            onRoll={() => sendAction({ type: 'roll_dice' })}
            onBuyDevCard={() => sendAction({ type: 'buy_dev_card' })}
            onOpenTrade={() => setTradeOpen((o) => !o)}
            onEndTurn={() => sendAction({ type: 'end_turn' })}
            onPassSpecial={() => sendAction({ type: 'pass_special_build' })}
          />
        </>
      )}

      {/* Discard modal when rolling 7 with >7 cards */}
      {roomState?.phase === 'discard' && (roomState.pendingDiscards[myPlayerId] ?? 0) > 0 && (
        <div className="modal-backdrop">
          <DiscardBox
            needed={roomState.pendingDiscards[myPlayerId]}
            hand={roomState.players.find((p) => p.id === myPlayerId)!.resources}
            lang={lang}
            onSubmit={(resources) => sendAction({ type: 'discard_resources', resources })}
          />
        </div>
      )}

      {/* Victory Modal */}
      {roomState?.phase === 'finished' && roomState.winnerId && (
        <div className="modal-backdrop">
          <div className="card" style={{ padding: 32, textAlign: 'center', maxWidth: 380, width: '100%' }}>
            <div style={{ fontSize: 48, marginBottom: 8 }}>🏆</div>
            <h2 style={{ fontSize: 24, fontWeight: 800, color: '#f5b942', marginBottom: 6 }}>
              {t(lang, 'victory.winner')}
            </h2>
            <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>
              {roomState.players.find((p) => p.id === roomState.winnerId)?.name}
            </div>
            <button className="primary-btn" style={{ width: '100%' }} onClick={handleLeave}>
              {t(lang, 'victory.back_lobby')}
            </button>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};

const DiscardBox: React.FC<{
  needed: number;
  hand: HandResources;
  lang: Language;
  onSubmit: (resources: Partial<HandResources>) => void;
}> = ({ needed, hand, lang, onSubmit }) => {
  const [selected, setSelected] = useState<Partial<HandResources>>({});
  const totalSelected = ALL_RESOURCES.reduce((a, r) => a + (selected[r] ?? 0), 0);

  return (
    <div className="card" style={{ padding: 22, width: 340, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 style={{ fontSize: 16, fontWeight: 800 }}>{t(lang, 'phase.discard')} ({totalSelected}/{needed})</h3>
      <div style={{ display: 'flex', gap: 6 }}>
        {ALL_RESOURCES.map((r) => (
          <button
            key={r}
            className="action-btn"
            style={{ flex: 1, minWidth: 0 }}
            onClick={() => {
              const cur = selected[r] ?? 0;
              if (cur < hand[r] && totalSelected < needed) {
                setSelected({ ...selected, [r]: cur + 1 });
              } else if (cur > 0) {
                setSelected({ ...selected, [r]: cur - 1 });
              }
            }}
          >
            <span>{t(lang, `res.${r}`)}</span>
            <strong>{selected[r] ?? 0}/{hand[r]}</strong>
          </button>
        ))}
      </div>
      <button className="primary-btn" disabled={totalSelected !== needed} onClick={() => onSubmit(selected)}>
        {t(lang, 'common.confirm')}
      </button>
    </div>
  );
};
