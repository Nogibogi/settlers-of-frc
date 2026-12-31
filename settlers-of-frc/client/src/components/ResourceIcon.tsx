import React from 'react';
import type { Card } from '@settlers-frc/shared';

export const CARD_COLOR: Record<Card, string> = {
  wood: '#2f7d46', brick: '#c4552f', sheep: '#86b83a', wheat: '#e3a81f', ore: '#69798c',
  cloth: '#b5457a', coin: '#c98a12', paper: '#8a6bbf',
};

/** Hand-drawn 24x24 artwork, usable inside any SVG. */
export const ResourceShape: React.FC<{ type: Card | 'back' }> = ({ type }) => {
  const line = { stroke: '#2b1a0e', strokeWidth: 1.3, strokeLinejoin: 'round' as const };
  switch (type) {
    case 'wood':
      return (
        <g {...line}>
          <path d="M3 17 L15 9 a3 4 55 0 1 5 6 L9 22 Z" fill="#9b6131" />
          <ellipse cx="6" cy="19.5" rx="3" ry="3.6" transform="rotate(-35 6 19.5)" fill="#e9bd7e" />
          <path d="M3 9 L13 3 a3 4 55 0 1 5 6 L8 15 Z" fill="#b9773d" />
          <ellipse cx="5.6" cy="12" rx="3" ry="3.6" transform="rotate(-35 5.6 12)" fill="#f2cd92" />
        </g>
      );
    case 'brick':
      return (
        <g {...line} fill="#d9603a">
          <path d="M7 4 H18 V11 H7 Z" />
          <path d="M1.5 12 H12 V20 H1.5 Z" />
          <path d="M12.5 12 H22.5 V20 H12.5 Z" fill="#c34d2a" />
          <path d="M9 6.5 h6 M4 15 h4 M15 15 h4" stroke="#ffb59a" />
        </g>
      );
    case 'sheep':
      return (
        <g {...line}>
          <path d="M8 17 v5 M15 17 v5" strokeWidth="2.4" />
          <path d="M4 16 a4 4 0 0 1 0-7 a4.5 4.5 0 0 1 7-4 a4.5 4.5 0 0 1 7 3 a4.5 4.5 0 0 1-2 9 Z" fill="#fffdf5" />
          <ellipse cx="18.5" cy="12" rx="3.6" ry="4.4" fill="#4a3a30" />
          <circle cx="19.6" cy="10.6" r=".9" fill="#fff" stroke="none" />
        </g>
      );
    case 'wheat':
      return (
        <g {...line} fill="#ffd23f">
          <path d="M12 23 V8" fill="none" strokeWidth="1.8" />
          <ellipse cx="12" cy="4.5" rx="2.4" ry="3.8" />
          {[9, 13.5, 18].map((y) => (
            <g key={y}>
              <ellipse cx="7.8" cy={y} rx="4" ry="2.2" transform={`rotate(38 7.8 ${y})`} />
              <ellipse cx="16.2" cy={y} rx="4" ry="2.2" transform={`rotate(-38 16.2 ${y})`} />
            </g>
          ))}
        </g>
      );
    case 'ore':
      return (
        <g {...line}>
          <path d="M2 18 L6 8 L12 5 L14 14 L10 21 Z" fill="#8b9bb0" />
          <path d="M12 5 L20 9 L22 18 L16 21 L14 14 Z" fill="#5f6f86" />
          <path d="M6 8 L12 5 L14 14 L8 13 Z" fill="#c8d4e2" />
        </g>
      );
    case 'cloth':
      return (
        <g {...line}>
          <path d="M3 6 Q8 3 12 6 T21 6 V19 Q16 22 12 19 T3 19 Z" fill="#d65c95" />
          <path d="M3 11 Q8 8 12 11 T21 11" fill="none" stroke="#ffd3e6" />
        </g>
      );
    case 'coin':
      return (
        <g {...line}>
          <circle cx="12" cy="12" r="10" fill="#ffca3a" />
          <circle cx="12" cy="12" r="6" fill="#f0a818" />
          <path d="M12 8.5 v7" />
        </g>
      );
    case 'paper':
      return (
        <g {...line}>
          <path d="M5 3 H19 V18 a3 3 0 0 1-3 3 H8 a3 3 0 0 1-3-3 Z" fill="#fff3cf" />
          <path d="M8 8 h8 M8 12 h8 M8 16 h5" fill="none" />
        </g>
      );
    default:
      return (
        <g {...line} fill="#fff6dc">
          <path d="M12 3 L20 7.5 V16.5 L12 21 L4 16.5 V7.5 Z" />
        </g>
      );
  }
};

export const ResourceIcon: React.FC<{ type: Card | 'back'; size?: number }> = ({ type, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <ResourceShape type={type} />
  </svg>
);

export const DiceFace: React.FC<{ value: number; size?: number; accent?: boolean }> = ({
  value,
  size = 34,
  accent = false,
}) => {
  const pips: Record<number, Array<[number, number]>> = {
    1: [[12, 12]],
    2: [[7, 7], [17, 17]],
    3: [[7, 7], [12, 12], [17, 17]],
    4: [[7, 7], [17, 7], [7, 17], [17, 17]],
    5: [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]],
    6: [[7, 6.5], [17, 6.5], [7, 12], [17, 12], [7, 17.5], [17, 17.5]],
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.4))' }}>
      <rect
        x="1.5"
        y="1.5"
        width="21"
        height="21"
        rx="4.5"
        fill={accent ? '#d23b2b' : '#fff6dc'}
        stroke={accent ? '#7f1d1d' : '#8a6a3f'}
        strokeWidth="1.5"
      />
      {(pips[value] ?? pips[1]).map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="2.1" fill={accent ? '#f8fafc' : '#1e293b'} />
      ))}
    </svg>
  );
};
