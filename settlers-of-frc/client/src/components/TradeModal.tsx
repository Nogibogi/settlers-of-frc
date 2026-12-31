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

interface TradeModalProps {
  state: GameState;
  myPlayerId: string;
  lang: Language;
  onAction: (action: GameAction) => void;
  onClose: () => void;
}

const RES_EMOJI: Record<Resource, string> = {
  wood: '🌲',
  brick: '🧱',
  sheep: '🐑',
  wheat: '🌾',
  ore: '⛰️',
};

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
    setter((prev) => {
      const next = Math.max(0, (prev[res] ?? 0) + delta);
      return { ...prev, [res]: next };
    });
  };

  return (
    <div className="trade-floating">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <strong style={{ fontSize: 15 }}>🤝 {t(lang, 'trade.title')}</strong>
        <button className="pill-btn" onClick={onClose}>✕</button>
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        <button
          className={tab === 'players' ? 'primary-btn' : 'secondary-btn'}
          style={{ flex: 1, padding: '6px 10px', fontSize: 12.5 }}
          onClick={() => setTab('players')}
        >
          {t(lang, 'trade.players')}
        </button>
        <button
          className={tab === 'bank' ? 'primary-btn' : 'secondary-btn'}
          style={{ flex: 1, padding: '6px 10px', fontSize: 12.5 }}
          onClick={() => setTab('bank')}
        >
          {t(lang, 'trade.bank')}
        </button>
      </div>

      {tab === 'bank' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
              {t(lang, 'trade.give')} ({bankRatio}:1)
            </div>
            <div style={{ display: 'flex', gap: 5 }}>
              {ALL_RESOURCES.map((r) => (
                <button
                  key={r}
                  className={`action-btn ${giveRes === r ? 'active' : ''}`}
                  style={{ flex: 1, minWidth: 0, padding: '6px 4px' }}
                  onClick={() => setGiveRes(r)}
                >
                  <span>{RES_EMOJI[r]}</span>
                  <span>{me.resources[r]}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
              {t(lang, 'trade.get')} (1)
            </div>
            <div style={{ display: 'flex', gap: 5 }}>
              {ALL_RESOURCES.map((r) => (
                <button
                  key={r}
                  className={`action-btn ${getRes === r ? 'active' : ''}`}
                  style={{ flex: 1, minWidth: 0, padding: '6px 4px' }}
                  onClick={() => setGetRes(r)}
                >
                  <span>{RES_EMOJI[r]}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            className="primary-btn"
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>{t(lang, 'trade.give')}</div>
            <div style={{ display: 'flex', gap: 5 }}>
              {ALL_RESOURCES.map((r) => (
                <div key={r} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                  <button
                    className="pill-btn"
                    style={{ width: '100%', justifyContent: 'center', padding: '4px 0' }}
                    onClick={() => adjust('offer', r, 1)}
                  >
                    {RES_EMOJI[r]} {offer[r] ?? 0}
                  </button>
                  {(offer[r] ?? 0) > 0 && (
                    <button style={{ fontSize: 11, color: '#9cb0cc' }} onClick={() => adjust('offer', r, -1)}>−</button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>{t(lang, 'trade.get')}</div>
            <div style={{ display: 'flex', gap: 5 }}>
              {ALL_RESOURCES.map((r) => (
                <div key={r} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                  <button
                    className="pill-btn"
                    style={{ width: '100%', justifyContent: 'center', padding: '4px 0' }}
                    onClick={() => adjust('request', r, 1)}
                  >
                    {RES_EMOJI[r]} {request[r] ?? 0}
                  </button>
                  {(request[r] ?? 0) > 0 && (
                    <button style={{ fontSize: 11, color: '#9cb0cc' }} onClick={() => adjust('request', r, -1)}>−</button>
                  )}
                </div>
              ))}
            </div>
          </div>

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
