import React from 'react';
import {
  ALL_RESOURCES,
  COSTS,
  canAfford,
  t,
  type GameState,
  type Language,
  type Resource,
} from '@settlers-frc/shared';
import type { BuildMode } from './HexBoard';

interface ActionBarProps {
  state: GameState;
  myPlayerId: string;
  lang: Language;
  buildMode: BuildMode;
  onSetBuildMode: (mode: BuildMode) => void;
  onRoll: () => void;
  onBuyDevCard: () => void;
  onOpenTrade: () => void;
  onEndTurn: () => void;
  onPassSpecial: () => void;
}

const RES_EMOJI: Record<Resource, string> = {
  wood: '🌲',
  brick: '🧱',
  sheep: '🐑',
  wheat: '🌾',
  ore: '⛰️',
};

export const ActionBar: React.FC<ActionBarProps> = ({
  state,
  myPlayerId,
  lang,
  buildMode,
  onSetBuildMode,
  onRoll,
  onBuyDevCard,
  onOpenTrade,
  onEndTurn,
  onPassSpecial,
}) => {
  const me = state.players.find((p) => p.id === myPlayerId);
  const isMyTurn = state.players[state.currentPlayerIndex]?.id === myPlayerId;
  if (!me) return null;

  const canMain = isMyTurn && (state.phase === 'main' || state.phase === 'special_build');

  return (
    <div className="bottom-bar">
      {/* Player resource hand */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        {ALL_RESOURCES.map((r) => (
          <div key={r} className="resource-chip" title={t(lang, `res.${r}`)}>
            <span>{RES_EMOJI[r]}</span>
            <span>{me.resources[r]}</span>
          </div>
        ))}
        {state.config.enableCitiesKnights && (
          <>
            <div className="resource-chip" title="Cloth">🧵 {me.commodities.cloth}</div>
            <div className="resource-chip" title="Coin">🪙 {me.commodities.coin}</div>
            <div className="resource-chip" title="Paper">📜 {me.commodities.paper}</div>
          </>
        )}
      </div>

      {/* Dice & Action buttons */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        {state.dice && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 10,
              background: '#0f1623',
              border: '1px solid var(--border-strong)',
              fontWeight: 800,
              fontSize: 15,
              color: state.dice.total === 7 ? '#ef4444' : '#f5b942',
            }}
          >
            🎲 {state.dice.d1}+{state.dice.d2}={state.dice.total}
          </div>
        )}

        {isMyTurn && state.phase === 'roll' && (
          <button className="primary-btn" onClick={onRoll}>
            🎲 {t(lang, 'action.roll')}
          </button>
        )}

        <button
          className={`action-btn ${buildMode === 'road' ? 'active' : ''}`}
          disabled={!canMain || !canAfford(me.resources, COSTS.road)}
          onClick={() => onSetBuildMode(buildMode === 'road' ? 'none' : 'road')}
        >
          <span>🛤️</span>
          <span>{t(lang, 'action.road')}</span>
        </button>

        {state.config.enableSeafarers && (
          <button
            className={`action-btn ${buildMode === 'ship' ? 'active' : ''}`}
            disabled={!canMain || !canAfford(me.resources, COSTS.ship)}
            onClick={() => onSetBuildMode(buildMode === 'ship' ? 'none' : 'ship')}
          >
            <span>⛵</span>
            <span>{t(lang, 'action.ship')}</span>
          </button>
        )}

        <button
          className={`action-btn ${buildMode === 'settlement' ? 'active' : ''}`}
          disabled={!canMain || !canAfford(me.resources, COSTS.settlement)}
          onClick={() => onSetBuildMode(buildMode === 'settlement' ? 'none' : 'settlement')}
        >
          <span>🏠</span>
          <span>{t(lang, 'action.settlement')}</span>
        </button>

        <button
          className={`action-btn ${buildMode === 'city' ? 'active' : ''}`}
          disabled={!canMain || !canAfford(me.resources, COSTS.city)}
          onClick={() => onSetBuildMode(buildMode === 'city' ? 'none' : 'city')}
        >
          <span>🏰</span>
          <span>{t(lang, 'action.city')}</span>
        </button>

        {state.config.enableCitiesKnights && (
          <button
            className={`action-btn ${buildMode === 'knight' ? 'active' : ''}`}
            disabled={!canMain || !canAfford(me.resources, COSTS.knight)}
            onClick={() => onSetBuildMode(buildMode === 'knight' ? 'none' : 'knight')}
          >
            <span>⚔️</span>
            <span>{t(lang, 'action.knight')}</span>
          </button>
        )}

        <button
          className="action-btn"
          disabled={!canMain || state.devDeck.length === 0 || !canAfford(me.resources, COSTS.devCard)}
          onClick={onBuyDevCard}
        >
          <span>📜</span>
          <span>{t(lang, 'action.dev_card')}</span>
        </button>

        <button
          className="action-btn"
          disabled={!isMyTurn || state.phase !== 'main'}
          onClick={onOpenTrade}
        >
          <span>🤝</span>
          <span>{t(lang, 'action.trade')}</span>
        </button>

        {isMyTurn && state.phase === 'main' && (
          <button className="primary-btn" onClick={onEndTurn}>
            {t(lang, 'action.end_turn')}
          </button>
        )}

        {isMyTurn && state.phase === 'special_build' && (
          <button className="secondary-btn" onClick={onPassSpecial}>
            {t(lang, 'action.pass')}
          </button>
        )}
      </div>
    </div>
  );
};
