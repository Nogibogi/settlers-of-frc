import React, { useEffect, useRef } from 'react';
import { t, type GameState, type Language } from '@settlers-frc/shared';

interface GameLogProps {
  state: GameState;
  lang: Language;
}

export const GameLog: React.FC<GameLogProps> = ({ state, lang }) => {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const box = endRef.current?.parentElement;
    box?.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
  }, [state.logs.length]);

  const playerMap = new Map(state.players.map((p) => [p.id, p]));

  return (
    <div className="log">
      <h4>{t(lang, 'log.title')}</h4>
      <div className="log-scroll">
        {state.logs.map((entry) => {
          const p = entry.playerId ? playerMap.get(entry.playerId) : undefined;
          const detail =
            entry.params?.total !== undefined
              ? ` (${entry.params.total})`
              : entry.params?.victim
              ? ` ${entry.params.victim}`
              : entry.params?.from
              ? ` ${entry.params.from}`
              : '';
          return (
            <div key={entry.id} className="log-line" style={{ '--p': p?.color } as React.CSSProperties}>
              {p && <strong>{p.name} </strong>}
              <span>{t(lang, entry.key)}{detail}</span>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
    </div>
  );
};
