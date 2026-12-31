import React from 'react';
import {
  ALL_RESOURCES,
  ALL_TRACKS,
  bankCount,
  getPublicVictoryPoints,
  getTotalVictoryPoints,
  handSize,
  knightsOf,
  t,
  type GameState,
  type Language,
} from '@settlers-frc/shared';
import { ResourceIcon } from './ResourceIcon';

const Stat: React.FC<{ label: string; value: React.ReactNode; hot?: boolean }> = ({ label, value, hot }) => (
  <div className={`stat ${hot ? 'hot' : ''}`}>
    <b>{value}</b>
    <small>{label}</small>
  </div>
);

export const PlayerPanel: React.FC<{ state: GameState; myPlayerId: string; lang: Language }> = ({ state, myPlayerId, lang }) => {
  const activeId = state.players[state.currentPlayerIndex]?.id;
  const ck = state.config.enableCitiesKnights;

  return (
    <aside className="players">
      {state.players.map((p) => {
        const isMe = p.id === myPlayerId;
        const vp = isMe ? getTotalVictoryPoints(state, p.id) : getPublicVictoryPoints(state, p.id);
        const strength = knightsOf(state, p.id).reduce((a, v) => a + (v.knight!.active ? v.knight!.level : 0), 0);
        return (
          <div key={p.id} className={`player ${p.id === activeId ? 'active' : ''} ${p.connected ? '' : 'away'}`} style={{ '--p': p.color } as React.CSSProperties}>
            <div className="player-head">
              {p.avatar ? <img className="avatar" src={p.avatar} alt="" /> : <span className="avatar">{p.name.slice(0, 1).toUpperCase()}</span>}
              <span className="player-name">
                {p.name}
                {isMe && <small> ({t(lang, 'player.you')})</small>}
                {p.isBot && <small> BOT</small>}
              </span>
              <span className="vp" title={t(lang, 'player.vp')} key={vp}>{vp}<small>/{state.config.victoryPoints}</small></span>
            </div>
            <div className="stats">
              <Stat label={t(lang, 'player.cards')} value={handSize(p)} />
              <Stat
                label={t(lang, ck ? 'hand.progress' : 'hand.dev')}
                value={ck ? p.progressCards.length : p.devCards.filter((c) => !c.played).length}
              />
              <Stat label={t(lang, 'player.roads')} value={p.longestRoadLength} hot={state.longestRoadOwnerId === p.id} />
              <Stat label={t(lang, 'player.knights')} value={ck ? strength : p.knightsPlayed} hot={state.largestArmyOwnerId === p.id} />
            </div>
            {ck && (
              <div className="tracks">
                {ALL_TRACKS.map((track) => (
                  <span key={track} className={`track-${track}`} title={t(lang, `track.${track}`)}>
                    {t(lang, `track.${track}`)} {p.improvements[track]}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {!state.config.hideBankCards && (
        <div className="bank">
          <small>{t(lang, 'bank')}</small>
          {ALL_RESOURCES.map((r) => (
            <span key={r}><ResourceIcon type={r} size={18} />{bankCount(state, r)}</span>
          ))}
          {!ck && <span><ResourceIcon type="back" size={18} />{state.devDeck.length}</span>}
        </div>
      )}

      {ck && (
        <div className="barbarians">
          <small>{t(lang, 'barbarians')}</small>
          <div>{Array.from({ length: 7 }, (_, i) => <i key={i} className={i < state.barbarianPosition ? 'on' : ''} />)}</div>
        </div>
      )}
    </aside>
  );
};
