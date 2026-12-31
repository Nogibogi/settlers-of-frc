import React, { useState } from 'react';
import {
  ALL_CARDS,
  ALL_COMMODITIES,
  ALL_RESOURCES,
  ALL_TRACKS,
  bagSize,
  bankCount,
  cardCount,
  handSize,
  t,
  type Card,
  type CardBag,
  type Language,
  type PlayerState,
} from '@settlers-frc/shared';
import { ResourceIcon, CARD_COLOR, DiceFace } from './ResourceIcon';

export const Modal: React.FC<{ title: string; onClose?: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => (
  <div className="modal-backdrop">
    <div className="modal" role="dialog" aria-label={title}>
      <div className="modal-head">
        <h3>{title}</h3>
        {onClose && <button className="close-btn" aria-label="Close" onClick={onClose}>✕</button>}
      </div>
      {children}
    </div>
  </div>
);

export const CardChip: React.FC<{
  card: Card;
  lang: Language;
  count?: React.ReactNode;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}> = ({ card, lang, count, selected, disabled, onClick }) => (
  <button type="button" className={`card-chip ${selected ? 'selected' : ''}`} style={{ '--c': CARD_COLOR[card] } as React.CSSProperties} disabled={disabled} onClick={onClick}>
    <ResourceIcon type={card} size={30} />
    <span>{t(lang, `res.${card}`)}</span>
    {count !== undefined && <b>{count}</b>}
  </button>
);

export const CardRow: React.FC<{ cards: readonly Card[]; lang: Language; onPick: (c: Card) => void; disabled?: (c: Card) => boolean }> = ({
  cards,
  lang,
  onPick,
  disabled,
}) => (
  <div className="chip-row">
    {cards.map((c) => (
      <CardChip key={c} card={c} lang={lang} disabled={disabled?.(c)} onClick={() => onPick(c)} />
    ))}
  </div>
);

/** Choose exactly `count` cards. `limit` says how many of each may be chosen. */
export const CardPicker: React.FC<{
  title: string;
  count: number;
  cards?: readonly Card[];
  limit: (c: Card) => number;
  lang: Language;
  onDone: (bag: CardBag) => void;
}> = ({ title, count, cards = ALL_CARDS, limit, lang, onDone }) => {
  const [bag, setBag] = useState<CardBag>({});
  const total = bagSize(bag);
  const shown = cards.filter((c) => limit(c) > 0);
  return (
    <Modal title={`${title} (${total}/${count})`}>
      <div className="chip-row">
        {shown.map((c) => (
          <div key={c} className="stepper">
            <CardChip
              card={c}
              lang={lang}
              count={`${bag[c] ?? 0}/${limit(c)}`}
              selected={Boolean(bag[c])}
              onClick={() => total < count && (bag[c] ?? 0) < limit(c) && setBag({ ...bag, [c]: (bag[c] ?? 0) + 1 })}
            />
            <button className="minus" disabled={!bag[c]} onClick={() => setBag({ ...bag, [c]: bag[c]! - 1 })}>−</button>
          </div>
        ))}
      </div>
      <button className="btn btn-go wide" disabled={total !== count} onClick={() => onDone(bag)}>{t(lang, 'common.confirm')}</button>
    </Modal>
  );
};

export const PlayerPicker: React.FC<{
  title: string;
  players: PlayerState[];
  lang: Language;
  onPick: (id: string) => void;
  onClose?: () => void;
}> = ({ title, players, lang, onPick, onClose }) => (
  <Modal title={title} onClose={onClose}>
    <div className="list">
      {players.map((p) => (
        <button key={p.id} className="list-row" onClick={() => onPick(p.id)}>
          <span className="avatar" style={{ background: p.color }}>{p.name.slice(0, 1).toUpperCase()}</span>
          <b>{p.name}</b>
          <small>{handSize(p)} {t(lang, 'player.cards')}</small>
        </button>
      ))}
    </div>
  </Modal>
);

export const TrackPicker: React.FC<{ lang: Language; onPick: (t: (typeof ALL_TRACKS)[number]) => void; onClose?: () => void }> = ({ lang, onPick, onClose }) => (
  <Modal title={t(lang, 'dlg.track')} onClose={onClose}>
    <div className="list">
      {ALL_TRACKS.map((track) => (
        <button key={track} className={`list-row track-${track}`} onClick={() => onPick(track)}>
          <b>{t(lang, `track.${track}`)}</b>
        </button>
      ))}
    </div>
  </Modal>
);

export const DicePicker: React.FC<{ lang: Language; onPick: (d1: number, d2: number) => void; onClose: () => void }> = ({ lang, onPick, onClose }) => {
  const [d, setD] = useState([3, 4]);
  return (
    <Modal title={t(lang, 'dlg.dice')} onClose={onClose}>
      {[0, 1].map((i) => (
        <div key={i} className="chip-row">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <button key={n} className={`die-btn ${d[i] === n ? 'selected' : ''}`} onClick={() => setD(i === 0 ? [n, d[1]] : [d[0], n])}>
              <DiceFace value={n} size={36} accent={i === 1} />
            </button>
          ))}
        </div>
      ))}
      <button className="btn btn-go wide" onClick={() => onPick(d[0], d[1])}>{t(lang, 'common.confirm')}</button>
    </Modal>
  );
};

export { ALL_COMMODITIES, ALL_RESOURCES, bankCount, cardCount };
