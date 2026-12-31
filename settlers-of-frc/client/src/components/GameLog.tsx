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
      <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border-subtle)', fontWeight: 700, fontSize: 13 }}>
        {t(lang, 'log.title')}
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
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
            <div key={entry.id} style={{ fontSize: 12, lineHeight: 1.4, color: 'var(--text-secondary)' }}>
              {p && (
                <strong style={{ color: p.color, marginInlineEnd: 4 }}>{p.name}</strong>
              )}
              <span>{t(lang, entry.key)}{detail}</span>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
    </div>
  );
};
