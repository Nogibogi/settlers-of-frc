import React, { useState } from 'react';
import {
  ALL_RESOURCES,
  getPlayerTradeRatio,
  t,
  type GameAction,
  type GameState,
  type HandResources,
  type Language,
  type Resource,
} from '@settlers-frc/shared';
import { RESOURCE_META, ResourceIcon } from './ResourceIcon';

interface TradeModalProps {
  state: GameState;
  myPlayerId: string;
  lang: Language;
  onAction: (action: GameAction) => void;
  onClose: () => void;
}

export const TradeModal: React.FC<TradeModalProps> = ({ state, myPlayerId, lang, onAction, onClose }) => {
  const [tab, setTab] = useState<'bank' | 'players'>('players');
  const [giveRes, setGiveRes] = useState<Resource>('wood');
  const [getRes, setGetRes] = useState<Resource>('brick');
  const [offer, setOffer] = useState<Partial<HandResources>>({ wood: 1 });
  const [request, setRequest] = useState<Partial<HandResources>>({ brick: 1 });

  const me = state.players.find((p) => p.id === myPlayerId);
  if (!me) return null;

  const bankRatio = getPlayerTradeRatio(state, myPlayerId, giveRes);
  const canBank = me.resources[giveRes] >= bankRatio && giveRes !== getRes;

  const adjust = (side: 'offer' | 'request', res: Resource, delta: number) => {
    const setter = side === 'offer' ? setOffer : setRequest;
    setter((prev) => ({ ...prev, [res]: Math.max(0, (prev[res] ?? 0) + delta) }));
  };

  return (
    <div className="trade-floating">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <strong style={{ fontSize: 15, color: '#f8fafc' }}>{t(lang, 'trade.title')}</strong>
        <button className="pill-btn" onClick={onClose}>✕</button>
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        <button
          className={tab === 'players' ? 'primary-btn' : 'secondary-btn'}
          style={{ flex: 1, padding: '7px 10px', fontSize: 12.5 }}
          onClick={() => setTab('players')}
        >
          {t(lang, 'trade.players')}
        </button>
        <button
          className={tab === 'bank' ? 'primary-btn' : 'secondary-btn'}
          style={{ flex: 1, padding: '7px 10px', fontSize: 12.5 }}
          onClick={() => setTab('bank')}
        >
          {t(lang, 'trade.bank')}
        </button>
      </div>

      {tab === 'bank' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 700, marginBottom: 5 }}>
              {t(lang, 'trade.give')} ({bankRatio}:1)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 5 }}>
              {ALL_RESOURCES.map((r) => (
                <button
                  key={r}
                  onClick={() => setGiveRes(r)}
                  style={{
                    padding: '8px 4px',
                    borderRadius: 9,
                    background: RESOURCE_META[r].bg,
                    border: `2px solid ${giveRes === r ? '#f5b942' : RESOURCE_META[r].border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 3,
                    opacity: me.resources[r] >= getPlayerTradeRatio(state, myPlayerId, r) ? 1 : 0.45,
                  }}
                >
                  <ResourceIcon type={r} size={22} />
                  <span style={{ fontSize: 11, fontWeight: 800 }}>{me.resources[r]}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 700, marginBottom: 5 }}>
              {t(lang, 'trade.get')} (1)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 5 }}>
              {ALL_RESOURCES.map((r) => (
                <button
                  key={r}
                  onClick={() => setGetRes(r)}
                  style={{
                    padding: '8px 4px',
                    borderRadius: 9,
                    background: RESOURCE_META[r].bg,
                    border: `2px solid ${getRes === r ? '#f5b942' : RESOURCE_META[r].border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <ResourceIcon type={r} size={22} />
                </button>
              ))}
            </div>
          </div>

          <button
            className="gold-btn"
            disabled={!canBank}
            onClick={() => {
              onAction({ type: 'maritime_trade', give: giveRes, giveCount: bankRatio, receive: getRes });
              onClose();
            }}
          >
            {t(lang, 'common.confirm')} ({bankRatio} → 1)
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          {(['offer', 'request'] as const).map((side) => {
            const bag = side === 'offer' ? offer : request;
            return (
              <div key={side}>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 700, marginBottom: 5 }}>
                  {side === 'offer' ? t(lang, 'trade.give') : t(lang, 'trade.get')}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 5 }}>
                  {ALL_RESOURCES.map((r) => (
                    <div key={r} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                      <button
                        onClick={() => adjust(side, r, 1)}
                        style={{
                          width: '100%',
                          padding: '7px 2px',
                          borderRadius: 9,
                          background: RESOURCE_META[r].bg,
                          border: `2px solid ${(bag[r] ?? 0) > 0 ? '#f5b942' : RESOURCE_META[r].border}`,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 2,
                        }}
                      >
                        <ResourceIcon type={r} size={20} />
                        <span style={{ fontSize: 11.5, fontWeight: 900 }}>{bag[r] ?? 0}</span>
                      </button>
                      {(bag[r] ?? 0) > 0 && (
                        <button className="pill-btn" style={{ padding: '1px 8px', fontSize: 11 }} onClick={() => adjust(side, r, -1)}>−</button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <button
            className="primary-btn"
            onClick={() => {
              onAction({ type: 'create_trade', offer, request, toPlayerId: null });
              onClose();
            }}
          >
            {t(lang, 'trade.send')}
          </button>
        </div>
      )}
    </div>
  );
};
