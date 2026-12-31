import React from 'react';
import {
  getPublicVictoryPoints,
  getTotalVictoryPoints,
  t,
  totalCards,
  type GameState,
  type Language,
} from '@settlers-frc/shared';

interface PlayerPanelProps {
  state: GameState;
  myPlayerId: string;
  lang: Language;
}

export const PlayerPanel: React.FC<PlayerPanelProps> = ({ state, myPlayerId, lang }) => {
  const activeId = state.players[state.currentPlayerIndex]?.id;

  return (
    <div className="side-column">
      {state.players.map((p) => {
        const isMe = p.id === myPlayerId;
        const isActive = p.id === activeId;
        const vp = isMe ? getTotalVictoryPoints(state, p.id) : getPublicVictoryPoints(state, p.id);
        const cards = totalCards(p.resources);
        const devCount = p.devCards.filter((c) => !c.played).length;
        const hasRoad = state.longestRoadOwnerId === p.id;
        const hasArmy = state.largestArmyOwnerId === p.id;

        return (
          <div
            key={p.id}
            style={{
              background: isActive ? 'rgba(30, 44, 66, 0.96)' : 'rgba(20, 30, 47, 0.88)',
              border: `2px solid ${isActive ? p.color : 'rgba(148,163,184,0.16)'}`,
              borderRadius: 12,
              padding: '9px 11px',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              minWidth: 196,
              boxShadow: isActive ? `0 0 18px ${p.color}33` : '0 4px 12px rgba(0,0,0,0.2)',
              opacity: p.connected ? 1 : 0.55,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <div
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: p.color,
                    border: '2px solid rgba(255,255,255,0.45)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    fontWeight: 900,
                    color: '#0f172a',
                    flexShrink: 0,
                  }}
                >
                  {p.name.slice(0, 1).toUpperCase()}
                </div>
                <span style={{ fontWeight: 800, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.name}
                  {isMe && <span style={{ fontSize: 10.5, color: '#93c5fd', marginInlineStart: 4 }}>({t(lang, 'player.you')})</span>}
                  {p.isBot && <span style={{ fontSize: 10, color: '#f5b942', marginInlineStart: 4 }}>BOT</span>}
                </span>
              </div>

              <div
                style={{
                  background: 'linear-gradient(180deg, #fbbf24 0%, #d97706 100%)',
                  color: '#1c1917',
                  padding: '2px 8px',
                  borderRadius: 7,
                  fontWeight: 900,
                  fontSize: 12.5,
                  minWidth: 42,
                  textAlign: 'center',
                }}
              >
                {vp}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, fontSize: 11.5, fontWeight: 700, color: '#cbd5e1' }}>
              <div title={t(lang, 'player.cards')} style={{ background: 'rgba(15,23,42,0.55)', borderRadius: 6, padding: '3px 0', textAlign: 'center' }}>
                🃏 {cards}
              </div>
              <div title="Dev Cards" style={{ background: 'rgba(15,23,42,0.55)', borderRadius: 6, padding: '3px 0', textAlign: 'center' }}>
                📜 {devCount}
              </div>
              <div title={t(lang, 'player.roads')} style={{ background: 'rgba(15,23,42,0.55)', borderRadius: 6, padding: '3px 0', textAlign: 'center' }}>
                🛤️ {p.longestRoadLength}
              </div>
              <div title={t(lang, 'player.knights')} style={{ background: 'rgba(15,23,42,0.55)', borderRadius: 6, padding: '3px 0', textAlign: 'center' }}>
                ⚔️ {p.knightsPlayed}
              </div>
            </div>

            {(hasRoad || hasArmy) && (
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {hasRoad && (
                  <span style={{ fontSize: 10, padding: '2px 7px', borderRadius: 6, background: '#1d4ed8', color: '#eff6ff', fontWeight: 800 }}>
                    {t(lang, 'player.longest_road')} +2
                  </span>
                )}
                {hasArmy && (
                  <span style={{ fontSize: 10, padding: '2px 7px', borderRadius: 6, background: '#b91c1c', color: '#fef2f2', fontWeight: 800 }}>
                    {t(lang, 'player.largest_army')} +2
                  </span>
                )}
              </div>
            )}

            {state.config.enableCitiesKnights && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#94a3b8', fontWeight: 700, paddingTop: 2 }}>
                <span>Trade {p.improvements.trade}</span>
                <span>Pol {p.improvements.politics}</span>
                <span>Sci {p.improvements.science}</span>
              </div>
            )}
          </div>
        );
      })}

      {/* Bank summary card (respects Hide Bank Cards house rule) */}
      {!state.config.hideBankCards && (
        <div className="card" style={{ padding: '9px 11px', fontSize: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
          <span style={{ color: 'var(--text-secondary)' }}>📜 {t(lang, 'action.dev_card')}</span>
          <span style={{ color: '#f5b942' }}>{state.devDeck.length}</span>
        </div>
      )}

      {state.config.enableCitiesKnights && (
        <div className="card" style={{ padding: '9px 11px', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
            <span>Barbarians</span>
            <span style={{ color: state.barbarianPosition >= 5 ? '#ef4444' : '#f5b942' }}>{state.barbarianPosition}/7</span>
          </div>
          <div style={{ height: 6, borderRadius: 99, background: '#0f172a', overflow: 'hidden' }}>
            <div
              style={{
                width: `${(state.barbarianPosition / 7) * 100}%`,
                height: '100%',
                background: state.barbarianPosition >= 5 ? '#ef4444' : '#f5b942',
                transition: 'width 0.3s ease',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
