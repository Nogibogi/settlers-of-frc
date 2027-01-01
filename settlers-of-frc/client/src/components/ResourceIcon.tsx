import React from 'react';
import type { Card } from '@settlers-frc/shared';

export const CARD_COLOR: Record<Card, string> = {
  wood: '#2f6b50', brick: '#b65a34', sheep: '#5fa84c', wheat: '#b5362c', ore: '#5a708c',
  cloth: '#b5457a', coin: '#c98a12', paper: '#8a6bbf',
};

/** Hand-drawn 24x24 artwork, usable inside any SVG. */
export const ResourceShape: React.FC<{ type: Card | 'back' }> = ({ type }) => {
  const line = { stroke: '#2b1a0e', strokeWidth: 1.3, strokeLinejoin: 'round' as const };
  switch (type) {
    case 'wood':
      return (
        <g transform="scale(.24)"><rect x="5" y="18" width="90" height="30" rx="13" fill="#e23744" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><path d="M12 40H88" stroke="#a71d2a" strokeWidth="7" strokeLinecap="round"/><path d="M15 26H70" stroke="#fff" strokeOpacity=".55" strokeWidth="5" strokeLinecap="round"/><path d="M31 21v24M69 21v24" stroke="#fff" strokeWidth="2" strokeDasharray="3 4"/><rect x="5" y="54" width="90" height="30" rx="13" fill="#2869e6" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><path d="M12 76H88" stroke="#17429c" strokeWidth="7" strokeLinecap="round"/><path d="M15 62H70" stroke="#fff" strokeOpacity=".55" strokeWidth="5" strokeLinecap="round"/><path d="M31 57v24M69 57v24" stroke="#fff" strokeWidth="2" strokeDasharray="3 4"/><text x="50" y="41" textAnchor="middle" fontWeight="900" fontSize="23" fill="#fff" stroke="#111" strokeWidth="1">5987</text><text x="50" y="77" textAnchor="middle" fontWeight="900" fontSize="23" fill="#fff" stroke="#111" strokeWidth="1">5987</text></g>
      );
    case 'brick':
      return (
        <g transform="scale(.24)"><path d="M22 24V12h14v12M64 24V12h14v12" fill="#c9d1da" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><rect x="10" y="22" width="80" height="68" rx="9" fill="#2a303c" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><rect x="10" y="40" width="80" height="34" fill="#ffc533" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><path d="M55 42L38 60H50L45 73L63 53H51Z" fill="#1b2130"/><path d="M22 31h12M28 25v12M66 31h12" stroke="#fff" strokeWidth="4"/></g>
      );
    case 'sheep':
      return (
        <g transform="scale(.24)"><path d="M20 96Q20 64 50 64Q80 64 80 96Z" fill="#2869e6" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><circle cx="50" cy="40" r="27" fill="#f2bd8e" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><path d="M22 40Q18 8 50 10Q84 8 78 42Q68 22 50 26Q34 30 22 40Z" fill="#6b3f22" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><g fill="#cdefff" fillOpacity=".8" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"><rect x="29" y="36" width="18" height="13" rx="5"/><rect x="53" y="36" width="18" height="13" rx="5"/></g><path d="M47 41h6" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><circle cx="38" cy="43" r="3" fill="#1b2130"/><circle cx="62" cy="43" r="3" fill="#1b2130"/><path d="M41 56Q50 63 59 56" fill="none" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><circle cx="50" cy="82" r="9" fill="#ffc533" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><path d="M82 92L90 62M84 58a9 9 0 1 0 14 5" fill="none" stroke="#c9d1da" strokeWidth="7" strokeLinecap="round"/><rect x="27" y="33" width="46" height="19" rx="8" fill="#ffe14d" fillOpacity=".35" stroke="#f2a900" strokeWidth="4" /></g>
      );
    case 'wheat':
      return (
        <g transform="scale(.24)"><path d="M12 24Q50 4 88 24L52 94Q50 97 48 94Z" fill="#ffd04a" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><path d="M8 24Q50 -2 92 24L86 35Q50 14 14 35Z" fill="#d98b35" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><g fill="#d23b2b" stroke="#8f2016" strokeWidth="3"><circle cx="35" cy="43" r="9"/><circle cx="64" cy="40" r="9"/><circle cx="51" cy="66" r="9"/></g><path d="M47 35l5 4M60 56l6 2M40 59l3 6" stroke="#3f8f3f" strokeWidth="5" strokeLinecap="round"/></g>
      );
    case 'ore':
      return (
        <g transform="scale(.24)"><g transform="translate(34 34) rotate(-24)"><rect x="-9" y="-4" width="18" height="50" rx="4" fill="#b9c4d2" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><path d="M-9 14L9 8" stroke="#647084" strokeWidth="3"/><path d="M-9 22L9 16" stroke="#647084" strokeWidth="3"/><path d="M-9 30L9 24" stroke="#647084" strokeWidth="3"/><path d="M-9 38L9 32" stroke="#647084" strokeWidth="3"/><path d="M-9 46L9 40" stroke="#647084" strokeWidth="3"/><path d="M-22 -18L-11 -30H11L22 -18V-4H-22Z" fill="#dfe6ef" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><path d="M-9 -29V-5M9 -29V-5" stroke="#8a96a8" strokeWidth="3"/></g><g transform="translate(68 48) rotate(22)"><rect x="-9" y="-4" width="18" height="50" rx="4" fill="#b9c4d2" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><path d="M-9 14L9 8" stroke="#647084" strokeWidth="3"/><path d="M-9 22L9 16" stroke="#647084" strokeWidth="3"/><path d="M-9 30L9 24" stroke="#647084" strokeWidth="3"/><path d="M-9 38L9 32" stroke="#647084" strokeWidth="3"/><path d="M-9 46L9 40" stroke="#647084" strokeWidth="3"/><path d="M-22 -18L-11 -30H11L22 -18V-4H-22Z" fill="#dfe6ef" stroke="#1b2130" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/><path d="M-9 -29V-5M9 -29V-5" stroke="#8a96a8" strokeWidth="3"/></g></g>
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
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.5))' }}>
      <rect x="1" y="1" width="22" height="22" rx="4" fill={accent ? '#a51f2d' : '#aeb9c8'} stroke="#222a38" strokeWidth="1.2" />
      <rect x="3.5" y="3.5" width="17" height="17" rx="2" fill="#141b29" stroke="#eef3f8" strokeWidth="0.5" />
      {[[2.6, 2.6], [21.4, 2.6], [2.6, 21.4], [21.4, 21.4]].map(([x, y], i) => (
        <circle key={`s${i}`} cx={x} cy={y} r="0.9" fill="#3b4556" />
      ))}
      {(pips[value] ?? pips[1]).map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="2" fill={accent ? '#ffd0d0' : '#5ee7ff'} stroke={accent ? '#ff4d5e' : '#0aa5c9'} strokeWidth="0.8" />
      ))}
    </svg>
  );
};
