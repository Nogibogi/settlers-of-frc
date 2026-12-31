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
import { DiceFace, RESOURCE_META, ResourceIcon } from './ResourceIcon';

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

const CostDots: React.FC<{ cost: Partial<Record<Resource, number>> }> = ({ cost }) => (
  <span className="cost-dots">
    {ALL_RESOURCES.flatMap((r) =>
      Array.from({ length: cost[r] ?? 0 }).map((_, i) => (
        <span
          key={`${r}-${i}`}
          className="cost-dot"
          style={{ background: RESOURCE_META[r].color }}
        />
      ))
    )}
  </span>
);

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
      {/* Left: Tactile playing-card hand */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 4 }}>
        {ALL_RESOURCES.map((r) => {
          const count = me.resources[r];
          const meta = RESOURCE_META[r];
          return (
            <div
              key={r}
              className={`hand-card ${count === 0 ? 'empty' : ''}`}
              style={{ background: meta.bg, borderColor: meta.border }}
              title={t(lang, `res.${r}`)}
            >
              <span className="hand-card-badge">{count}</span>
              <ResourceIcon type={r} size={26} />
              <span style={{ fontSize: 10, fontWeight: 700, color: '#f8fafc' }}>
                {lang === 'he' ? meta.labelHe : meta.labelEn}
              </span>
            </div>
          );
        })}

        {state.config.enableCitiesKnights && (
          <div style={{ display: 'flex', gap: 5, marginInlineStart: 6 }}>
            {(['cloth', 'coin', 'paper'] as const).map((com) => (
              <div
                key={com}
                style={{
                  padding: '5px 8px',
                  borderRadius: 8,
                  background: '#1e2c42',
                  border: '1px solid rgba(255,255,255,0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                <ResourceIcon type={com} size={16} />
                <span>{me.commodities[com]}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Center: Build & action dock with mini cost pips */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <button
          className={`dock-btn ${buildMode === 'road' ? 'active' : ''}`}
          disabled={!canMain || !canAfford(me.resources, COSTS.road)}
          onClick={() => onSetBuildMode(buildMode === 'road' ? 'none' : 'road')}
        >
          <svg width="24" height="14" viewBox="0 0 24 14"><line x1="3" y1="11" x2="21" y2="3" stroke={me.color} strokeWidth="5" strokeLinecap="round" /></svg>
          <span>{t(lang, 'action.road')}</span>
          <CostDots cost={COSTS.road} />
        </button>

        {state.config.enableSeafarers && (
          <button
            className={`dock-btn ${buildMode === 'ship' ? 'active' : ''}`}
            disabled={!canMain || !canAfford(me.resources, COSTS.ship)}
            onClick={() => onSetBuildMode(buildMode === 'ship' ? 'none' : 'ship')}
          >
            <svg width="24" height="18" viewBox="0 0 24 18"><path d="M3 12h18l-3 5H6l-3-5z" fill={me.color} /><polygon points="11,11 11,2 19,11" fill="#f8fafc" /></svg>
            <span>{t(lang, 'action.ship')}</span>
            <CostDots cost={COSTS.ship} />
          </button>
        )}

        <button
          className={`dock-btn ${buildMode === 'settlement' ? 'active' : ''}`}
          disabled={!canMain || !canAfford(me.resources, COSTS.settlement)}
          onClick={() => onSetBuildMode(buildMode === 'settlement' ? 'none' : 'settlement')}
        >
          <svg width="22" height="20" viewBox="0 0 24 24"><polygon points="12,3 21,11 21,21 3,21 3,11" fill={me.color} stroke="#0f172a" strokeWidth="1.8" /></svg>
          <span>{t(lang, 'action.settlement')}</span>
          <CostDots cost={COSTS.settlement} />
        </button>

        <button
          className={`dock-btn ${buildMode === 'city' ? 'active' : ''}`}
          disabled={!canMain || !canAfford(me.resources, COSTS.city)}
          onClick={() => onSetBuildMode(buildMode === 'city' ? 'none' : 'city')}
        >
          <svg width="24" height="20" viewBox="0 0 24 24"><polygon points="2,21 2,10 8,4 14,10 22,10 22,21" fill={me.color} stroke="#0f172a" strokeWidth="1.8" /></svg>
          <span>{t(lang, 'action.city')}</span>
          <CostDots cost={COSTS.city} />
        </button>

        {state.config.enableCitiesKnights && (
          <button
            className={`dock-btn ${buildMode === 'knight' ? 'active' : ''}`}
            disabled={!canMain || !canAfford(me.resources, COSTS.knight)}
            onClick={() => onSetBuildMode(buildMode === 'knight' ? 'none' : 'knight')}
          >
            <svg width="22" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill={me.color} stroke="#f5b942" strokeWidth="2" /><text x="12" y="15.5" textAnchor="middle" fontSize="11" fontWeight="900" fill="#0f172a">K</text></svg>
            <span>{t(lang, 'action.knight')}</span>
            <CostDots cost={COSTS.knight} />
          </button>
        )}

        <button
          className="dock-btn"
          disabled={!canMain || state.devDeck.length === 0 || !canAfford(me.resources, COSTS.devCard)}
          onClick={onBuyDevCard}
        >
          <svg width="20" height="20" viewBox="0 0 24 24"><rect x="4" y="2" width="16" height="20" rx="3" fill="#6366f1" stroke="#e0e7ff" strokeWidth="1.5" /><text x="12" y="15.5" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">?</text></svg>
          <span>{t(lang, 'action.dev_card')}</span>
          <CostDots cost={COSTS.devCard} />
        </button>

        <button
          className="dock-btn"
          disabled={!isMyTurn || state.phase !== 'main'}
          onClick={onOpenTrade}
          style={{ borderColor: 'rgba(245,185,66,0.45)' }}
        >
          <svg width="22" height="20" viewBox="0 0 24 24" fill="none"><path d="M4 9h14l-3-3M20 15H6l3 3" stroke="#f5b942" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span style={{ color: '#fde047' }}>{t(lang, 'action.trade')}</span>
        </button>
      </div>

      {/* Right: Tactile Dice widget & Roll/End Turn CTA */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {state.dice && (
          <div className="dice-box">
            <DiceFace value={state.dice.d1} size={32} />
            <DiceFace value={state.dice.d2} size={32} accent />
          </div>
        )}

        {isMyTurn && state.phase === 'roll' && (
          <button className="gold-btn" style={{ height: 52, minWidth: 118 }} onClick={onRoll}>
            {t(lang, 'action.roll')}
          </button>
        )}

        {isMyTurn && state.phase === 'main' && (
          <button className="primary-btn" style={{ height: 52, minWidth: 110 }} onClick={onEndTurn}>
            {t(lang, 'action.end_turn')}
          </button>
        )}

        {isMyTurn && state.phase === 'special_build' && (
          <button className="secondary-btn" style={{ height: 52 }} onClick={onPassSpecial}>
            {t(lang, 'action.pass')}
          </button>
        )}
      </div>
    </div>
  );
};
