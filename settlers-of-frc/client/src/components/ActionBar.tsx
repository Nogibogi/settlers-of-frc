import React, { useState } from 'react';
import {
  ALL_RESOURCES,
  COSTS,
  canAfford,
  t,
  type GameState,
  type HandResources,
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

/**
 * Floating tooltip shown on hover over any build/dev button.
 * Each required resource card is bright if the player owns it,
 * and darker/dimmed if the player is still missing it.
 */
const CostHoverTooltip: React.FC<{
  title: string;
  cost: Partial<Record<Resource, number>>;
  hand: HandResources;
  lang: Language;
}> = ({ title, cost, hand, lang }) => {
  const slots: Array<{ res: Resource; owned: boolean }> = [];
  for (const r of ALL_RESOURCES) {
    const need = cost[r] ?? 0;
    const have = hand[r] ?? 0;
    for (let i = 0; i < need; i++) {
      slots.push({ res: r, owned: i < have });
    }
  }

  return (
    <div className="cost-tooltip">
      <div className="cost-tooltip-title">{title}</div>
      <div className="cost-tooltip-cards">
        {slots.map((slot, idx) => {
          const meta = RESOURCE_META[slot.res];
          return (
            <div
              key={`${slot.res}-${idx}`}
              className={`tooltip-card ${slot.owned ? 'owned' : 'missing'}`}
              style={{
                background: meta.bg,
                borderColor: slot.owned ? '#4ade80' : 'rgba(148,163,184,0.22)',
              }}
            >
              <ResourceIcon type={slot.res} size={22} />
              <span className="tooltip-card-label">
                {lang === 'he' ? meta.labelHe : meta.labelEn}
              </span>
              <span className={`tooltip-status ${slot.owned ? 'ok' : 'no'}`}>
                {slot.owned ? '✓' : '✕'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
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
  const [hovered, setHovered] = useState<string | null>(null);
  const me = state.players.find((p) => p.id === myPlayerId);
  const isMyTurn = state.players[state.currentPlayerIndex]?.id === myPlayerId;
  if (!me) return null;

  const canMain = isMyTurn && (state.phase === 'main' || state.phase === 'special_build');

  return (
    <div className="bottom-bar">
      {/* Left: Playing-card hand */}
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

      {/* Center: Build dock with interactive Hover Cost Tooltips */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
        <div className="dock-btn-wrap" onMouseEnter={() => setHovered('road')} onMouseLeave={() => setHovered(null)}>
          {hovered === 'road' && (
            <CostHoverTooltip title={t(lang, 'action.road')} cost={COSTS.road} hand={me.resources} lang={lang} />
          )}
          <button
            className={`dock-btn ${buildMode === 'road' ? 'active' : ''}`}
            disabled={!canMain || !canAfford(me.resources, COSTS.road)}
            onClick={() => onSetBuildMode(buildMode === 'road' ? 'none' : 'road')}
          >
            <svg width="24" height="14" viewBox="0 0 24 14"><line x1="3" y1="11" x2="21" y2="3" stroke={me.color} strokeWidth="5.5" strokeLinecap="round" /></svg>
            <span>{t(lang, 'action.road')}</span>
            <CostDots cost={COSTS.road} />
          </button>
        </div>

        {state.config.enableSeafarers && (
          <div className="dock-btn-wrap" onMouseEnter={() => setHovered('ship')} onMouseLeave={() => setHovered(null)}>
            {hovered === 'ship' && (
              <CostHoverTooltip title={t(lang, 'action.ship')} cost={COSTS.ship} hand={me.resources} lang={lang} />
            )}
            <button
              className={`dock-btn ${buildMode === 'ship' ? 'active' : ''}`}
              disabled={!canMain || !canAfford(me.resources, COSTS.ship)}
              onClick={() => onSetBuildMode(buildMode === 'ship' ? 'none' : 'ship')}
            >
              <svg width="24" height="18" viewBox="0 0 24 18"><path d="M3 12h18l-3 5H6l-3-5z" fill={me.color} /><polygon points="11,11 11,2 19,11" fill="#f8fafc" /></svg>
              <span>{t(lang, 'action.ship')}</span>
              <CostDots cost={COSTS.ship} />
            </button>
          </div>
        )}

        <div className="dock-btn-wrap" onMouseEnter={() => setHovered('settlement')} onMouseLeave={() => setHovered(null)}>
          {hovered === 'settlement' && (
            <CostHoverTooltip title={t(lang, 'action.settlement')} cost={COSTS.settlement} hand={me.resources} lang={lang} />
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
        </div>

        <div className="dock-btn-wrap" onMouseEnter={() => setHovered('city')} onMouseLeave={() => setHovered(null)}>
          {hovered === 'city' && (
            <CostHoverTooltip title={t(lang, 'action.city')} cost={COSTS.city} hand={me.resources} lang={lang} />
          )}
          <button
            className={`dock-btn ${buildMode === 'city' ? 'active' : ''}`}
            disabled={!canMain || !canAfford(me.resources, COSTS.city)}
            onClick={() => onSetBuildMode(buildMode === 'city' ? 'none' : 'city')}
          >
            <svg width="24" height="20" viewBox="0 0 24 24"><polygon points="2,21 2,10 8,4 14,10 22,10 22,21" fill={me.color} stroke="#0f172a" strokeWidth="1.8" /></svg>
            <span>{t(lang, 'action.city')}</span>
            <CostDots cost={COSTS.city} />
          </button>
        </div>

        {state.config.enableCitiesKnights && (
          <div className="dock-btn-wrap" onMouseEnter={() => setHovered('knight')} onMouseLeave={() => setHovered(null)}>
            {hovered === 'knight' && (
              <CostHoverTooltip title={t(lang, 'action.knight')} cost={COSTS.knight} hand={me.resources} lang={lang} />
            )}
            <button
              className={`dock-btn ${buildMode === 'knight' ? 'active' : ''}`}
              disabled={!canMain || !canAfford(me.resources, COSTS.knight)}
              onClick={() => onSetBuildMode(buildMode === 'knight' ? 'none' : 'knight')}
            >
              <svg width="22" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill={me.color} stroke="#f5b942" strokeWidth="2" /><text x="12" y="15.5" textAnchor="middle" fontSize="11" fontWeight="900" fill="#0f172a">K</text></svg>
              <span>{t(lang, 'action.knight')}</span>
              <CostDots cost={COSTS.knight} />
            </button>
          </div>
        )}

        <div className="dock-btn-wrap" onMouseEnter={() => setHovered('dev')} onMouseLeave={() => setHovered(null)}>
          {hovered === 'dev' && (
            <CostHoverTooltip title={t(lang, 'action.dev_card')} cost={COSTS.devCard} hand={me.resources} lang={lang} />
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
        </div>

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

      {/* Right: Dice widget & Roll/End Turn */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {state.dice && (
          <div className="dice-box">
            <DiceFace value={state.dice.d1} size={34} />
            <DiceFace value={state.dice.d2} size={34} accent />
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
