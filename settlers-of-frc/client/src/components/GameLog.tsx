import React, { useEffect, useRef } from 'react';
import { t, type GameState, type Language } from '@settlers-frc/shared';

interface GameLogProps {
  state: GameState;
  lang: Language;
}

export const GameLog: React.FC<GameLogProps> = ({ state, lang }) => {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.logs.length]);

  const playerMap = new Map(state.players.map((p) => [p.id, p]));

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, overflow: 'hidden' }}>
      <div
        style={{
          padding: '9px 12px',
          borderBottom: '1px solid var(--border-subtle)',
          fontWeight: 800,
          fontSize: 12.5,
          letterSpacing: '0.02em',
          color: '#cbd5e1',
          background: 'rgba(14, 23, 38, 0.5)',
        }}
      >
        {t(lang, 'log.title')}
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 5 }}>
        {state.logs.map((entry) => {
          const p = entry.playerId ? playerMap.get(entry.playerId) : undefined;
          const detail =
            entry.params?.total !== undefined
              ? ` (${entry.params.d1}+${entry.params.d2}=${entry.params.total})`
              : entry.params?.victim
              ? ` ${entry.params.victim}`
              : entry.params?.from
              ? ` ${entry.params.from}`
              : '';
          return (
            <div
              key={entry.id}
              style={{
                fontSize: 12,
                lineHeight: 1.38,
                color: '#cbd5e1',
                padding: '4px 7px',
                borderRadius: 6,
                background: 'rgba(15, 23, 42, 0.35)',
                borderInlineStart: p ? `3px solid ${p.color}` : '3px solid #334155',
              }}
            >
              {p && <strong style={{ color: p.color, marginInlineEnd: 4 }}>{p.name}</strong>}
              <span>{t(lang, entry.key)}{detail}</span>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
    </div>
  );
};
