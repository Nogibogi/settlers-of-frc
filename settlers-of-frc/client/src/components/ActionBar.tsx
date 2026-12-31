import React, { useEffect, useRef, useState } from 'react';
import {
  ALL_COMMODITIES,
  ALL_RESOURCES,
  ALL_TRACKS,
  COSTS,
  TRACK_COMMODITY,
  canAfford,
  t,
  type Card,
  type GameState,
  type HandResources,
  type Language,
  type ProgressTrack,
} from '@settlers-frc/shared';
import type { Mode } from '../lib/interaction';
import { City, Knight, Settlement } from './HexBoard';
import { CARD_COLOR, DiceFace, ResourceIcon } from './ResourceIcon';
import { Modal } from './Dialogs';

interface Props {
  state: GameState;
  myPlayerId: string;
  lang: Language;
  mode: Mode;
  setMode: (m: Mode) => void;
  onRoll: () => void;
  onBuyDevCard: () => void;
  onOpenTrade: () => void;
  onEndTurn: () => void;
  onPassSpecial: () => void;
  onDevCard: (cardId: string) => void;
  onProgressCard: (cardId: string) => void;
  onImprove: (track: ProgressTrack) => void;
}

/** A hand card that pops and shows +N whenever the player gains some. */
const HandCard: React.FC<{ card: Card; count: number; lang: Language }> = ({ card, count, lang }) => {
  const last = useRef(count);
  const [gain, setGain] = useState<{ n: number; key: number } | null>(null);
  useEffect(() => {
    if (count > last.current) setGain({ n: count - last.current, key: Date.now() });
    last.current = count;
  }, [count]);
  return (
    <div className={`hand-card ${count ? '' : 'empty'}`} style={{ '--c': CARD_COLOR[card] } as React.CSSProperties}>
      <div className="hand-art"><ResourceIcon type={card} size={34} /></div>
      <span>{t(lang, `res.${card}`)}</span>
      <b className="count" key={count}>{count}</b>
      {gain && <i className="gain" key={gain.key}>+{gain.n}</i>}
    </div>
  );
};

const Cost: React.FC<{ cost: Partial<HandResources>; hand: HandResources }> = ({ cost, hand }) => (
  <span className="cost">
    {ALL_RESOURCES.flatMap((r) =>
      Array.from({ length: cost[r] ?? 0 }, (_, i) => (
        <span key={r + i} className={i < hand[r] ? '' : 'missing'}><ResourceIcon type={r} size={13} /></span>
      ))
    )}
  </span>
);

const Piece: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg width="38" height="34" viewBox="-22 -20 44 36" aria-hidden="true">{children}</svg>
);

export const ActionBar: React.FC<Props> = (props) => {
  const { state, myPlayerId, lang, mode, setMode } = props;
  const [upgrades, setUpgrades] = useState(false);
  const me = state.players.find((p) => p.id === myPlayerId);
  if (!me) return null;

  const isMyTurn = state.players[state.currentPlayerIndex]?.id === myPlayerId;
  const canBuild = isMyTurn && (state.phase === 'main' || state.phase === 'special_build');
  const ck = state.config.enableCitiesKnights;
  const sea = state.config.enableSeafarers;
  const color = me.color;

  const build = (kind: 'road' | 'ship' | 'settlement' | 'city' | 'knight' | 'wall', label: string, cost: Partial<HandResources>, art: React.ReactNode) => {
    const freeRoad = isMyTurn && state.phase === 'road_building' && (kind === 'road' || kind === 'ship');
    return (
      <button
        className={`build-btn ${mode.kind === kind ? 'active' : ''}`}
        disabled={!freeRoad && (!canBuild || !canAfford(me.resources, cost))}
        onClick={() => setMode({ kind: mode.kind === kind ? 'none' : kind })}
      >
        {art}
        <span>{t(lang, label)}</span>
        <Cost cost={cost} hand={me.resources} />
      </button>
    );
  };

  const devCards = me.devCards.filter((c) => !c.played);

  return (
    <footer className="dock">
      <div className="hand">
        {ALL_RESOURCES.map((r) => <HandCard key={r} card={r} count={me.resources[r]} lang={lang} />)}
        {ck && ALL_COMMODITIES.map((c) => <HandCard key={c} card={c} count={me.commodities[c]} lang={lang} />)}
        {devCards.map((c) => {
          const playable =
            isMyTurn && (state.phase === 'main' || state.phase === 'roll') && c.type !== 'victory_point' &&
            c.boughtTurn !== state.turnNumber && !me.devCardPlayedThisTurn;
          return (
            <button key={c.id} className={`special-card dev-${c.type}`} disabled={!playable} title={t(lang, `dev.${c.type}.d`)} onClick={() => props.onDevCard(c.id)}>
              <b>{t(lang, `dev.${c.type}`)}</b>
              <small>{t(lang, `dev.${c.type}.d`)}</small>
            </button>
          );
        })}
        {me.progressCards.map((c) => {
          const tooMany = me.progressCards.length > 4;
          const playable = isMyTurn && (state.phase === 'main' || (state.phase === 'roll' && c.type === 'alchemist'));
          return (
            <button key={c.id} className={`special-card track-${c.track}`} disabled={!playable} title={t(lang, `pc.${c.type}.d`)} onClick={() => props.onProgressCard(c.id)}>
              <b>{t(lang, `pc.${c.type}`)}</b>
              <small>{t(lang, `pc.${c.type}.d`)}</small>
              {tooMany && <i className="gain still">!</i>}
            </button>
          );
        })}
      </div>

      <div className="dock-row">
        <div className="build-row">
          {build('road', 'action.road', COSTS.road, <Piece><path d="M-14 9 L14 -11" stroke="#2b1a0e" strokeWidth="11" strokeLinecap="round" /><path d="M-14 9 L14 -11" stroke={color} strokeWidth="7" strokeLinecap="round" /></Piece>)}
          {sea && build('ship', 'action.ship', COSTS.ship, <Piece><g stroke="#2b1a0e" strokeWidth="1.8"><path d="M-17 3 H17 L10 13 H-10 Z" fill={color} /><path d="M0 3 V-17 C12 -12 12 -5 0 -1" fill="#fff6dc" /></g></Piece>)}
          {build('settlement', 'action.settlement', COSTS.settlement, <Piece><Settlement color={color} /></Piece>)}
          {build('city', 'action.city', COSTS.city, <Piece><City color={color} /></Piece>)}
          {ck && build('knight', 'action.knight', COSTS.knight, <Piece><Knight color={color} level={1} active={false} /></Piece>)}
          {ck && build('wall', 'action.wall', COSTS.wall, <Piece><path d="M-17 -6 h7 v5 h6 v-5 h8 v5 h6 v-5 h7 V12 H-17 Z" fill="#c0ab8b" stroke="#2b1a0e" strokeWidth="1.8" /></Piece>)}
          {!ck && (
            <button className="build-btn" disabled={!canBuild || !state.devDeck.length || !canAfford(me.resources, COSTS.devCard)} onClick={props.onBuyDevCard}>
              <Piece><rect x="-11" y="-17" width="22" height="30" rx="4" fill="#7c5cd6" stroke="#2b1a0e" strokeWidth="1.8" /><text y="5" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fff">?</text></Piece>
              <span>{t(lang, 'action.dev_card')}</span>
              <Cost cost={COSTS.devCard} hand={me.resources} />
            </button>
          )}
          {ck && (
            <button className="build-btn" onClick={() => setUpgrades(true)}>
              <Piece><path d="M0 -17 L15 -1 H6 V13 H-6 V-1 H-15 Z" fill="#ffd447" stroke="#2b1a0e" strokeWidth="1.8" /></Piece>
              <span>{t(lang, 'action.improve')}</span>
            </button>
          )}
          {sea && (
            <button
              className={`build-btn ${mode.kind.startsWith('moveShip') ? 'active' : ''}`}
              disabled={!isMyTurn || state.phase !== 'main' || me.shipMovedThisTurn}
              onClick={() => setMode({ kind: mode.kind.startsWith('moveShip') ? 'none' : 'moveShip' })}
            >
              <Piece><path d="M-14 -4 H10 L4 -10 M14 6 H-10 L-4 12" fill="none" stroke="#2b1a0e" strokeWidth="3.5" strokeLinecap="round" /></Piece>
              <span>{t(lang, 'action.move_ship')}</span>
            </button>
          )}
          <button className="build-btn trade" disabled={state.phase !== 'main'} onClick={props.onOpenTrade}>
            <Piece><path d="M-14 -6 H11 L4 -13 M14 6 H-11 L-4 13" fill="none" stroke="#1f7a45" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" /></Piece>
            <span>{t(lang, 'action.trade')}</span>
          </button>
        </div>

        <div className="turn-controls">
          {state.dice && (
            <div className="dice" key={`${state.turnNumber}-${state.dice.d1}${state.dice.d2}`}>
              <DiceFace value={state.dice.d1} size={46} />
              <DiceFace value={state.dice.d2} size={46} accent />
              {state.dice.eventDie && <span className={`event-die track-${state.dice.eventDie}`}>{t(lang, state.dice.eventDie === 'barbarian' ? 'barbarians' : `track.${state.dice.eventDie}`)}</span>}
            </div>
          )}
          {isMyTurn && state.phase === 'roll' && <button className="btn btn-gold big pulse" onClick={props.onRoll}>{t(lang, 'action.roll')}</button>}
          {isMyTurn && state.phase === 'main' && <button className="btn btn-go big" onClick={props.onEndTurn}>{t(lang, 'action.end_turn')}</button>}
          {isMyTurn && state.phase === 'road_building' && <button className="btn big" onClick={props.onEndTurn}>{t(lang, 'action.done_roads')}</button>}
          {isMyTurn && state.phase === 'special_build' && <button className="btn btn-go big" onClick={props.onPassSpecial}>{t(lang, 'action.pass')}</button>}
        </div>
      </div>

      {upgrades && (
        <Modal title={t(lang, 'action.improve')} onClose={() => setUpgrades(false)}>
          <div className="list">
            {ALL_TRACKS.map((track) => {
              const level = me.improvements[track];
              const commodity = TRACK_COMMODITY[track];
              return (
                <button
                  key={track}
                  className={`list-row track-${track}`}
                  disabled={!isMyTurn || state.phase !== 'main' || level >= 5 || me.commodities[commodity] <= level || !Object.values(state.vertices).some((v) => v.building?.ownerId === me.id && v.building.type === 'city')}
                  onClick={() => props.onImprove(track)}
                >
                  <b>{t(lang, `track.${track}`)}</b>
                  <span className="levels">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= level ? 'on' : ''} />)}</span>
                  {level < 5 && <small>{level + 1} × <ResourceIcon type={commodity} size={18} /></small>}
                </button>
              );
            })}
          </div>
        </Modal>
      )}
    </footer>
  );
};
