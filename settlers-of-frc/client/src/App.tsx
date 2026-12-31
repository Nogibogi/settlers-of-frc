import React, { useEffect, useState } from 'react';
import {
  ALL_CARDS,
  ALL_COMMODITIES,
  ALL_RESOURCES,
  bankCount,
  cardCount,
  handSize,
  robberVictims,
  t,
  type GameAction,
  type Card,
  type CardBag,
  type GameState,
  type Language,
  type ProgressParams,
} from '@settlers-frc/shared';
import { initDiscordActivity } from './lib/discord';
import { clearSession, getSocket, loadSession, saveSession } from './lib/socket';
import { soundEngine } from './lib/sound';
import { Logo } from './components/Logo';
import { Lobby } from './components/Lobby';
import { HexBoard } from './components/HexBoard';
import { aim, type Mode } from './lib/interaction';
import { CardPicker, CardRow, DicePicker, Modal, PlayerPicker, TrackPicker } from './components/Dialogs';
import { ResourceIcon } from './components/ResourceIcon';
import { PlayerPanel } from './components/PlayerPanel';
import { ActionBar } from './components/ActionBar';
import { TradeModal } from './components/TradeModal';
import { GameLog } from './components/GameLog';

export const App: React.FC = () => {
  const [lang, setLang] = useState<Language>(navigator.language?.startsWith('he') ? 'he' : 'en');
  const [muted, setMuted] = useState(soundEngine.isMuted());
  const [volume, setVolume] = useState(soundEngine.getVolume());
  const [playerName, setPlayerName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [myPlayerId, setMyPlayerId] = useState('');
  const [roomState, setRoomState] = useState<GameState | null>(null);
  const [connected, setConnected] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: 'none' });
  const [dialog, setDialog] = useState<
    | { kind: 'devPick'; cardId: string; type: string; first?: Card }
    | { kind: 'progress'; cardId: string; card: string }
    | { kind: 'victim'; hexId: string; pirate: boolean; ids: string[] }
    | { kind: 'knight'; vertexId: string }
    | null
  >(null);
  const [setupShip, setSetupShip] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [avatar, setAvatar] = useState<string | undefined>();

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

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
      if (next.phase !== 'main' && next.phase !== 'special_build') setMode({ kind: 'none' });
    };

    const onSound = (ev: Parameters<typeof soundEngine.play>[0]) => {
      soundEngine.play(ev);
    };

    const onErr = (msg: string) => {
      const he = document.documentElement.lang === 'he';
      setToast(he && t('he', `err.${msg}`) !== `err.${msg}` ? t('he', `err.${msg}`) : msg);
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
    setMode({ kind: 'none' });
    setDialog(null);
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

  const inGame = Boolean(roomState && roomState.phase !== 'lobby');
  const me = roomState?.players.find((p) => p.id === myPlayerId);
  const isMyTurn = activePlayer?.id === myPlayerId;
  const aimed = roomState && inGame ? aim(roomState, myPlayerId, mode, setupShip) : { targets: {} };
  const choice = roomState?.pending.find((c) => c.playerId === myPlayerId);
  const reset = () => setMode({ kind: 'none' });
  const resolve = (params: ProgressParams) => sendAction({ type: 'resolve_pending', params });
  const progress = (cardId: string, params: ProgressParams = {}) => {
    sendAction({ type: 'play_progress', cardId, params });
    setDialog(null);
    reset();
  };

  const onVertex = (vertexId: string) => {
    if (!roomState) return;
    if (roomState.phase === 'pending') return resolve({ vertexId });
    if (roomState.phase.startsWith('setup') || mode.kind === 'settlement') sendAction({ type: 'build_settlement', vertexId });
    else if (mode.kind === 'city') sendAction({ type: 'build_city', vertexId });
    else if (mode.kind === 'wall') sendAction({ type: 'build_wall', vertexId });
    else if (mode.kind === 'knight') sendAction({ type: 'build_knight', vertexId });
    else if (mode.kind === 'moveKnight') sendAction({ type: 'move_knight', fromVertexId: mode.from, toVertexId: vertexId });
    else if (mode.kind === 'progress') {
      if (mode.card !== 'smith') return progress(mode.cardId, { vertexId });
      if (mode.params.vertexId) return progress(mode.cardId, { ...mode.params, vertexId2: vertexId });
      const more = aim(roomState, myPlayerId, { ...mode, params: { vertexId } }, false).targets.vertices?.length;
      if (!more) return progress(mode.cardId, { vertexId });
      return setMode({ ...mode, params: { vertexId } });
    } else return setDialog({ kind: 'knight', vertexId });
    reset();
  };

  const onEdge = (edgeId: string) => {
    if (mode.kind === 'moveShip') return setMode({ kind: 'moveShipTo', from: edgeId });
    if (mode.kind === 'moveShipTo') sendAction({ type: 'move_ship', fromEdgeId: mode.from, toEdgeId: edgeId });
    else if (mode.kind === 'progress') return progress(mode.cardId, { edgeId });
    else sendAction({ type: 'build_road', edgeId, isShip: Boolean(aimed.targets.ship) });
    if (roomState?.phase !== 'road_building') reset();
  };

  const onHex = (hexId: string) => {
    if (!roomState) return;
    if (mode.kind === 'progress') {
      if (mode.card !== 'inventor') return progress(mode.cardId, { hexId });
      if (mode.params.hexId) return progress(mode.cardId, { ...mode.params, hexId2: hexId });
      return setMode({ ...mode, params: { hexId } });
    }
    const pirate = roomState.hexes[hexId].terrain === 'water';
    const ids = robberVictims(roomState, hexId, myPlayerId, pirate);
    if (ids.length > 1) return setDialog({ kind: 'victim', hexId, pirate, ids });
    sendAction({ type: 'move_robber', hexId, targetPlayerId: ids[0], isPirate: pirate });
  };

  const onDevCard = (cardId: string) => {
    const card = me?.devCards.find((c) => c.id === cardId);
    if (!card) return;
    if (card.type === 'year_of_plenty' || card.type === 'monopoly') setDialog({ kind: 'devPick', cardId, type: card.type });
    else sendAction({ type: 'play_dev_card', cardId });
  };

  const onProgressCard = (cardId: string) => {
    const card = me?.progressCards.find((c) => c.id === cardId);
    if (card) setDialog({ kind: 'progress', cardId, card: card.type });
  };

  const usePlayed = (cardId: string, card: string) => {
    const onBoard = ['engineer', 'medicine', 'smith', 'intrigue', 'diplomat', 'bishop', 'merchant', 'inventor'];
    if (onBoard.includes(card)) {
      setMode({ kind: 'progress', cardId, card, params: {} });
      setDialog(null);
    } else progress(cardId);
  };

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="topbar">
        <div className="topbar-left">
          <Logo size={32} />
          <span className="free-pill">{t(lang, 'app.free_badge')}</span>
        </div>

        <div className="topbar-right">
          {!connected && (
            <span className="reconnect">{t(lang, 'common.reconnecting')}</span>
          )}
          <input className="volume" type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => handleVolume(Number(e.target.value))} aria-label="Volume" />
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

      {/* Landing screen */}
      {!roomState && (
        <main className="hero">
          <div className="hero-art" aria-hidden="true" />
          <div className="hero-panel">
            <Logo size={92} compact />
            <h1>Settlers of <span>FRC</span></h1>
            <p>{t(lang, 'app.subtitle')}</p>
            <input type="text" className="field" placeholder={t(lang, 'common.player_name')} value={playerName} maxLength={20}
              onChange={(e) => setPlayerName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleCreate(false)} />
            <button className="btn btn-gold big wide" onClick={() => handleCreate(false)}>{t(lang, 'common.create_room')}</button>
            <button className="btn btn-go big wide" onClick={() => handleCreate(true)}>{t(lang, 'common.solo')}</button>
            <div className="divider"><span>{lang === 'he' ? 'או הצטרפו לחדר' : 'or join a room'}</span></div>
            <div className="join-row">
              <input type="text" className="field code" placeholder={t(lang, 'common.room_code')} value={joinCode} maxLength={6}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && handleJoin()} />
              <button className="btn" onClick={handleJoin} disabled={!joinCode.trim()}>{t(lang, 'common.join_room')}</button>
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
      {roomState && inGame && (
        <>
          <div className="game-layout">
            <PlayerPanel state={roomState} myPlayerId={myPlayerId} lang={lang} />

            <div className="board-stage">
              <div className="ocean" aria-hidden="true" />
              <div className="phase-banner" key={`${activePlayer?.id}-${roomState.phase}`} style={{ '--p': activePlayer?.color } as React.CSSProperties}>
                <span className="dot" />
                <span>
                  {isMyTurn ? '' : `${activePlayer?.name}: `}
                  {aimed.hint ? t(lang, aimed.hint) : t(lang, !isMyTurn && roomState.phase === 'main' ? 'phase.other' : `phase.${roomState.phase}`)}
                </span>
                {remainingSec !== null && <span className={`timer ${remainingSec <= 15 ? 'low' : ''}`}>{remainingSec}s</span>}
                {(mode.kind !== 'none') && <button className="mini" onClick={reset}>{t(lang, 'action.cancel')}</button>}
                {roomState.config.enableSeafarers && isMyTurn && (roomState.phase.startsWith('setup_road') || roomState.phase === 'road_building') && (
                  <button
                    className="mini"
                    onClick={() => {
                      if (roomState.phase === 'road_building') setMode(mode.kind === 'ship' ? { kind: 'none' } : { kind: 'ship' });
                      else setSetupShip((v) => !v);
                    }}
                  >
                    {t(lang, aimed.targets.ship ? 'action.road' : 'action.ship')}
                  </button>
                )}
              </div>

              <HexBoard state={roomState} targets={aimed.targets} onVertex={onVertex} onEdge={onEdge} onHex={onHex} />

              {/* Open offers: incoming ones to answer, your own to cancel */}
              <div className="offers">
                {roomState.tradeOffers
                  .filter((o) => o.status === 'open' && (o.fromPlayerId === myPlayerId || ((!o.toPlayerId || o.toPlayerId === myPlayerId) && !o.declinedBy.includes(myPlayerId))))
                  .map((offer) => {
                    const own = offer.fromPlayerId === myPlayerId;
                    const sender = roomState.players.find((p) => p.id === offer.fromPlayerId);
                    const bag = (b: CardBag) =>
                      ALL_CARDS.filter((c) => b[c]).map((c) => (
                        <span key={c} className="offer-card"><ResourceIcon type={c} size={22} />{b[c]}</span>
                      ));
                    const respond = (decision: 'accept' | 'decline' | 'cancel') => sendAction({ type: 'respond_trade', offerId: offer.id, decision });
                    return (
                      <div key={offer.id} className="offer" style={{ '--p': sender?.color } as React.CSSProperties}>
                        <b>{sender?.name}</b>
                        <div className="offer-line"><small>{t(lang, own ? 'trade.give' : 'trade.get')}</small>{bag(offer.offer)}</div>
                        <div className="offer-line"><small>{t(lang, own ? 'trade.get' : 'trade.give')}</small>{bag(offer.request)}</div>
                        <div className="offer-actions">
                          {own ? (
                            <button className="btn" onClick={() => respond('cancel')}>{t(lang, 'common.cancel')}</button>
                          ) : (
                            <>
                              <button className="btn btn-go" disabled={!me || ALL_CARDS.some((c) => cardCount(me, c) < (offer.request[c] ?? 0))} onClick={() => respond('accept')}>{t(lang, 'trade.accept')}</button>
                              <button className="btn btn-no" onClick={() => respond('decline')}>{t(lang, 'trade.decline')}</button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>

              {tradeOpen && roomState.phase === 'main' && (
                <TradeModal state={roomState} myPlayerId={myPlayerId} lang={lang} onAction={sendAction} onClose={() => setTradeOpen(false)} />
              )}
            </div>

            <GameLog state={roomState} lang={lang} />
          </div>

          <ActionBar
            state={roomState}
            myPlayerId={myPlayerId}
            lang={lang}
            mode={mode}
            setMode={setMode}
            onRoll={() => sendAction({ type: 'roll_dice' })}
            onBuyDevCard={() => sendAction({ type: 'buy_dev_card' })}
            onOpenTrade={() => setTradeOpen((o) => !o)}
            onEndTurn={() => sendAction({ type: 'end_turn' })}
            onPassSpecial={() => sendAction({ type: 'pass_special_build' })}
            onDevCard={onDevCard}
            onProgressCard={onProgressCard}
            onImprove={(track) => sendAction({ type: 'upgrade_city_improvement', track })}
          />
        </>
      )}

      {/* Decisions the rules require from this player */}
      {roomState && me && roomState.phase === 'discard' && (roomState.pendingDiscards[myPlayerId] ?? 0) > 0 && (
        <CardPicker key="discard" title={t(lang, 'dlg.discard')} count={roomState.pendingDiscards[myPlayerId]} limit={(c) => cardCount(me, c)} lang={lang}
          onDone={(resources) => sendAction({ type: 'discard_resources', resources })} />
      )}
      {roomState && roomState.phase === 'gold_choice' && (roomState.pendingGoldChoices[myPlayerId] ?? 0) > 0 && (
        <CardPicker key="gold" title={t(lang, 'dlg.gold')} count={roomState.pendingGoldChoices[myPlayerId]} cards={ALL_RESOURCES} limit={(c) => Math.max(0, bankCount(roomState, c))} lang={lang}
          onDone={(resources) => sendAction({ type: 'choose_gold_resource', resources })} />
      )}

      {roomState && me && roomState.phase === 'pending' && choice && (() => {
        const other = roomState.players.find((p) => p.id === choice.otherId);
        const key = `${choice.kind}-${roomState.pending.length}`;
        if (choice.kind === 'give_cards') {
          return <CardPicker key={key} title={t(lang, 'dlg.give')} count={Math.min(choice.count, handSize(me))} limit={(c) => cardCount(me, c)} lang={lang} onDone={(cards) => resolve({ cards })} />;
        }
        if (choice.kind === 'master_pick' && other) {
          return <CardPicker key={key} title={t(lang, 'dlg.take')} count={choice.count} limit={(c) => cardCount(other, c)} lang={lang} onDone={(cards) => resolve({ cards })} />;
        }
        if (choice.kind === 'give_commodity') {
          return (
            <Modal title={t(lang, 'dlg.commodity')}>
              <CardRow cards={ALL_COMMODITIES} lang={lang} disabled={(c) => !cardCount(me, c)} onPick={(card) => resolve({ card })} />
            </Modal>
          );
        }
        if (choice.kind === 'aqueduct') {
          return (
            <Modal title={t(lang, 'dlg.resource')}>
              <CardRow cards={ALL_RESOURCES} lang={lang} disabled={(c) => bankCount(roomState, c) < 1} onPick={(card) => resolve({ card })} />
            </Modal>
          );
        }
        if (choice.kind === 'defender_draw') return <TrackPicker lang={lang} onPick={(track) => resolve({ track })} />;
        if (choice.kind === 'discard_progress' || choice.kind === 'spy_pick') {
          const from = choice.kind === 'spy_pick' ? other! : me;
          return (
            <Modal title={t(lang, choice.kind === 'spy_pick' ? 'dlg.card' : 'dlg.progress_discard')}>
              <div className="list">
                {from.progressCards.map((c) => (
                  <button key={c.id} className={`list-row track-${c.track}`} onClick={() => resolve({ progressId: c.id })}>
                    <b>{t(lang, `pc.${c.type}`)}</b><small>{t(lang, `pc.${c.type}.d`)}</small>
                  </button>
                ))}
              </div>
            </Modal>
          );
        }
        return null; // chosen directly on the board
      })()}

      {roomState && me && dialog?.kind === 'devPick' && (
        <Modal title={t(lang, `dev.${dialog.type}`) + (dialog.first ? `: ${t(lang, `res.${dialog.first}`)} +` : '')} onClose={() => setDialog(null)}>
          <CardRow cards={ALL_RESOURCES} lang={lang} onPick={(card) => {
            if (dialog.type === 'year_of_plenty' && !dialog.first) return setDialog({ ...dialog, first: card });
            const [r1, r2] = dialog.type === 'monopoly' ? [card, undefined] : [dialog.first!, card];
            sendAction({ type: 'play_dev_card', cardId: dialog.cardId, resource: r1 as never, resource2: r2 as never });
            setDialog(null);
          }} />
        </Modal>
      )}

      {roomState && me && dialog?.kind === 'progress' && (() => {
        const { cardId, card } = dialog;
        const close = () => setDialog(null);
        const others = roomState.players.filter((p) => p.id !== myPlayerId);
        const extra = me.progressCards.length > 4 && isMyTurn && roomState.phase === 'main' && (
          <button className="btn btn-no wide" onClick={() => { sendAction({ type: 'discard_progress', cardId }); close(); }}>{t(lang, 'dlg.return')}</button>
        );
        const title = `${t(lang, `pc.${card}`)}: ${t(lang, `pc.${card}.d`)}`;
        let body: React.ReactNode = <button className="btn btn-go wide" onClick={() => usePlayed(cardId, card)}>{t(lang, 'dlg.play')}</button>;
        if (card === 'alchemist') return <DicePicker lang={lang} onClose={close} onPick={(d1, d2) => progress(cardId, { d1, d2 })} />;
        if (card === 'crane') return <TrackPicker lang={lang} onClose={close} onPick={(track) => progress(cardId, { track })} />;
        if (card === 'deserter' || card === 'spy' || card === 'master_merchant') {
          return <PlayerPicker title={title} players={others} lang={lang} onClose={close} onPick={(targetId) => progress(cardId, { targetId })} />;
        }
        if (card === 'merchant_fleet') body = <CardRow cards={ALL_CARDS} lang={lang} onPick={(c) => progress(cardId, { card: c })} />;
        if (card === 'resource_monopoly' || card === 'commercial_harbor') body = <CardRow cards={ALL_RESOURCES} lang={lang} onPick={(c) => progress(cardId, { card: c })} />;
        if (card === 'trade_monopoly') body = <CardRow cards={ALL_COMMODITIES} lang={lang} onPick={(c) => progress(cardId, { card: c })} />;
        return <Modal title={title} onClose={close}>{body}{extra}</Modal>;
      })()}

      {roomState && dialog?.kind === 'victim' && (
        <PlayerPicker title={t(lang, 'dlg.victim')} players={roomState.players.filter((p) => dialog.ids.includes(p.id))} lang={lang}
          onPick={(targetPlayerId) => { sendAction({ type: 'move_robber', hexId: dialog.hexId, targetPlayerId, isPirate: dialog.pirate }); setDialog(null); }} />
      )}

      {roomState && dialog?.kind === 'knight' && (() => {
        const knight = roomState.vertices[dialog.vertexId]?.knight;
        if (!knight) return null;
        const vertexId = dialog.vertexId;
        const act = (action: GameAction) => { sendAction(action); setDialog(null); };
        const ready = knight.active && !knight.activatedThisTurn;
        return (
          <Modal title={t(lang, 'action.knight')} onClose={() => setDialog(null)}>
            <div className="list">
              <button className="list-row" disabled={knight.active} onClick={() => act({ type: 'activate_knight', vertexId })}><b>{t(lang, 'action.activate')}</b></button>
              <button className="list-row" disabled={knight.level >= 3 || knight.promotedThisTurn} onClick={() => act({ type: 'promote_knight', vertexId })}><b>{t(lang, 'action.promote')}</b></button>
              <button className="list-row" disabled={!ready} onClick={() => { setMode({ kind: 'moveKnight', from: vertexId }); setDialog(null); }}><b>{t(lang, 'action.move_knight')}</b></button>
              <button className="list-row" disabled={!ready} onClick={() => act({ type: 'chase_robber', vertexId })}><b>{t(lang, 'action.chase')}</b></button>
            </div>
          </Modal>
        );
      })()}

      {/* Victory */}
      {roomState?.phase === 'finished' && roomState.winnerId && (() => {
        const winner = roomState.players.find((p) => p.id === roomState.winnerId)!;
        return (
          <div className="modal-backdrop">
            <div className="confetti" aria-hidden="true">
              {Array.from({ length: 60 }, (_, i) => (
                <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 12) * 0.22}s`, background: roomState.players[i % roomState.players.length].color }} />
              ))}
            </div>
            <div className="modal victory">
              <div className="crown" style={{ color: winner.color }}>♛</div>
              <h3>{t(lang, 'victory.winner')}</h3>
              <h2>{winner.name}</h2>
              <button className="btn btn-gold wide" onClick={handleLeave}>{t(lang, 'victory.back_lobby')}</button>
            </div>
          </div>
        );
      })()}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};
