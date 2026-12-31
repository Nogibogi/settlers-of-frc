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
        const hasRoad = state.longestRoadOwnerId === p.id;
        const hasArmy = state.largestArmyOwnerId === p.id;

        return (
          <div
            key={p.id}
            style={{
              background: isActive ? 'rgba(59, 130, 246, 0.14)' : 'var(--bg-surface)',
              border: `1.5px solid ${isActive ? p.color : 'var(--border-subtle)'}`,
              borderRadius: 12,
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              minWidth: 195,
              opacity: p.connected ? 1 : 0.6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <span
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    background: p.color,
                    flexShrink: 0,
                    boxShadow: isActive ? `0 0 8px ${p.color}` : 'none',
                  }}
                />
                <span style={{ fontWeight: 700, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.name}
                  {isMe && <span style={{ fontSize: 11, color: '#9cb0cc', marginInlineStart: 4 }}>({t(lang, 'player.you')})</span>}
                  {p.isBot && <span style={{ fontSize: 10, color: '#f5b942', marginInlineStart: 4 }}>[{t(lang, 'player.bot')}]</span>}
                </span>
              </div>
              <div
                style={{
                  background: 'rgba(245, 185, 66, 0.15)',
                  color: '#f5b942',
                  padding: '2px 8px',
                  borderRadius: 99,
                  fontWeight: 800,
                  fontSize: 12.5,
                }}
              >
                {vp} {t(lang, 'player.vp')}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, fontSize: 11.5, color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
              <span>🃏 {cards}</span>
              <span>🛤️ {p.longestRoadLength}</span>
              <span>⚔️ {p.knightsPlayed}</span>
              <span>📜 {p.devCards.filter((c) => !c.played).length}</span>
            </div>

            {(hasRoad || hasArmy) && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {hasRoad && (
                  <span style={{ fontSize: 10, padding: '2px 7px', borderRadius: 99, background: '#1e3a5f', color: '#93c5fd', fontWeight: 700 }}>
                    🏆 {t(lang, 'player.longest_road')}
                  </span>
                )}
                {hasArmy && (
                  <span style={{ fontSize: 10, padding: '2px 7px', borderRadius: 99, background: '#4c1d24', color: '#fca5a5', fontWeight: 700 }}>
                    🛡️ {t(lang, 'player.largest_army')}
                  </span>
                )}
              </div>
            )}

            {state.config.enableCitiesKnights && (
              <div style={{ display: 'flex', gap: 6, fontSize: 10.5, color: '#9cb0cc' }}>
                <span>T:{p.improvements.trade}</span>
                <span>P:{p.improvements.politics}</span>
                <span>S:{p.improvements.science}</span>
              </div>
            )}
          </div>
        );
      })}

      {state.config.enableCitiesKnights && (
        <div className="card" style={{ padding: 10, fontSize: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>⛵ Barbarians</span>
          <strong style={{ color: state.barbarianPosition >= 5 ? '#ef4444' : '#f5b942' }}>
            {state.barbarianPosition} / 7
          </strong>
        </div>
      )}
    </div>
  );
};
