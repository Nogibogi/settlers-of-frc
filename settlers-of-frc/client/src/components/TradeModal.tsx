import React, { useState } from 'react';
import {
  ALL_CARDS,
  ALL_RESOURCES,
  bagSize,
  bankCount,
  cardCount,
  getPlayerTradeRatio,
  t,
  type Card,
  type CardBag,
  type GameAction,
  type GameState,
  type Language,
} from '@settlers-frc/shared';
import { CardChip, Modal } from './Dialogs';

interface Props {
  state: GameState;
  myPlayerId: string;
  lang: Language;
  onAction: (action: GameAction) => void;
  onClose: () => void;
}

export const TradeModal: React.FC<Props> = ({ state, myPlayerId, lang, onAction, onClose }) => {
  const isMyTurn = state.players[state.currentPlayerIndex]?.id === myPlayerId;
  const [tab, setTab] = useState<'bank' | 'players'>('players');
  const [give, setGive] = useState<Card | null>(null);
  const [get, setGet] = useState<Card | null>(null);
  const [offer, setOffer] = useState<CardBag>({});
  const [request, setRequest] = useState<CardBag>({});

  const me = state.players.find((p) => p.id === myPlayerId);
  if (!me) return null;
  const cards: readonly Card[] = state.config.enableCitiesKnights ? ALL_CARDS : ALL_RESOURCES;
  const ratio = give ? getPlayerTradeRatio(state, myPlayerId, give) : 4;

  const bagRow = (bag: CardBag, set: (b: CardBag) => void, limit: (c: Card) => number) => (
    <div className="chip-row">
      {cards.map((c) => (
        <div key={c} className="stepper">
          <CardChip
            card={c}
            lang={lang}
            count={bag[c] ?? 0}
            selected={Boolean(bag[c])}
            disabled={limit(c) <= 0}
            onClick={() => (bag[c] ?? 0) < limit(c) && set({ ...bag, [c]: (bag[c] ?? 0) + 1 })}
          />
          <button className="minus" disabled={!bag[c]} onClick={() => set({ ...bag, [c]: bag[c]! - 1 })}>−</button>
        </div>
      ))}
    </div>
  );

  return (
    <Modal title={t(lang, 'trade.title')} onClose={onClose}>
      {isMyTurn && (
        <div className="tabs">
          <button className={tab === 'players' ? 'on' : ''} onClick={() => setTab('players')}>{t(lang, 'trade.players')}</button>
          <button className={tab === 'bank' ? 'on' : ''} onClick={() => setTab('bank')}>{t(lang, 'trade.bank')}</button>
        </div>
      )}

      {tab === 'bank' && isMyTurn ? (
        <>
          <h4>{t(lang, 'trade.give')}</h4>
          <div className="chip-row">
            {cards.map((c) => (
              <CardChip
                key={c}
                card={c}
                lang={lang}
                selected={give === c}
                count={`${getPlayerTradeRatio(state, myPlayerId, c)}:1`}
                disabled={cardCount(me, c) < getPlayerTradeRatio(state, myPlayerId, c)}
                onClick={() => setGive(c)}
              />
            ))}
          </div>
          <h4>{t(lang, 'trade.get')}</h4>
          <div className="chip-row">
            {cards.map((c) => (
              <CardChip key={c} card={c} lang={lang} selected={get === c} disabled={c === give || bankCount(state, c) < 1} onClick={() => setGet(c)} />
            ))}
          </div>
          <button
            className="btn btn-gold wide"
            disabled={!give || !get || give === get || cardCount(me, give) < ratio}
            onClick={() => {
              onAction({ type: 'maritime_trade', give: give!, receive: get! });
              setGive(null);
              setGet(null);
            }}
          >
            {t(lang, 'common.confirm')} ({ratio} → 1)
          </button>
        </>
      ) : (
        <>
          <h4>{t(lang, 'trade.give')}</h4>
          {bagRow(offer, setOffer, (c) => (request[c] ? 0 : cardCount(me, c)))}
          <h4>{t(lang, 'trade.get')}</h4>
          {bagRow(request, setRequest, (c) => (offer[c] ? 0 : 9))}
          <button
            className="btn btn-go wide"
            disabled={!bagSize(offer) || !bagSize(request)}
            onClick={() => {
              const clean = (b: CardBag) => Object.fromEntries(Object.entries(b).filter(([, n]) => n! > 0)) as CardBag;
              onAction({ type: 'create_trade', offer: clean(offer), request: clean(request) });
              onClose();
            }}
          >
            {t(lang, 'trade.send')}
          </button>
        </>
      )}
    </Modal>
  );
};
