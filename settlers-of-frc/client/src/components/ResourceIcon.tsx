import React from 'react';
import type { Commodity, Resource, TileTerrain } from '@settlers-frc/shared';

export const RESOURCE_META: Record<
  Resource,
  { color: string; bg: string; border: string; labelHe: string; labelEn: string }
> = {
  wood: { color: '#2ecc71', bg: '#1f4d36', border: '#388e5c', labelHe: 'עץ', labelEn: 'Wood' },
  brick: { color: '#e67e5e', bg: '#6e2c1f', border: '#b84e38', labelHe: 'לבנים', labelEn: 'Brick' },
  sheep: { color: '#a3d977', bg: '#3e5e26', border: '#6ea344', labelHe: 'כבשים', labelEn: 'Sheep' },
  wheat: { color: '#f6c85f', bg: '#6e5219', border: '#c4962c', labelHe: 'חיטה', labelEn: 'Wheat' },
  ore: { color: '#cbd5e1', bg: '#334155', border: '#64748b', labelHe: 'ברזל', labelEn: 'Ore' },
};

export const ResourceIcon: React.FC<{
  type: Resource | Commodity | TileTerrain | 'any';
  size?: number;
}> = ({ type, size = 20 }) => {
  switch (type) {
    case 'wood':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path d="M12 2L5 11h4l-3 7h12l-3-7h4L12 2z" fill="#34d399" stroke="#0f3d28" strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="10.5" y="18" width="3" height="4" rx="0.6" fill="#7c4a26" />
        </svg>
      );
    case 'brick':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <rect x="2.5" y="5" width="9" height="6" rx="1" fill="#d9644a" stroke="#5c2116" strokeWidth="1.3" />
          <rect x="12.5" y="5" width="9" height="6" rx="1" fill="#e07257" stroke="#5c2116" strokeWidth="1.3" />
          <rect x="6.5" y="12.5" width="11" height="6.5" rx="1" fill="#c7533c" stroke="#5c2116" strokeWidth="1.3" />
          <rect x="2.5" y="12.5" width="3" height="6.5" rx="0.8" fill="#e07257" stroke="#5c2116" strokeWidth="1.2" />
          <rect x="18.5" y="12.5" width="3" height="6.5" rx="0.8" fill="#d9644a" stroke="#5c2116" strokeWidth="1.2" />
        </svg>
      );
    case 'sheep':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path
            d="M7 17h10a3.5 3.5 0 0 0 1-6.85A4 4 0 0 0 11 7.5 3.5 3.5 0 0 0 5.5 10.5 3.3 3.3 0 0 0 7 17z"
            fill="#f8fafc"
            stroke="#475569"
            strokeWidth="1.3"
          />
          <circle cx="17.2" cy="12" r="2.2" fill="#334155" />
          <line x1="9" y1="17" x2="9" y2="20" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="15" y1="17" x2="15" y2="20" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'wheat':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path d="M12 21V5" stroke="#f5b942" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="9" cy="8" rx="2.8" ry="1.6" transform="rotate(-35 9 8)" fill="#fde047" stroke="#92400e" strokeWidth="0.9" />
          <ellipse cx="15" cy="8" rx="2.8" ry="1.6" transform="rotate(35 15 8)" fill="#fde047" stroke="#92400e" strokeWidth="0.9" />
          <ellipse cx="8.8" cy="12.5" rx="2.8" ry="1.6" transform="rotate(-35 8.8 12.5)" fill="#facc15" stroke="#92400e" strokeWidth="0.9" />
          <ellipse cx="15.2" cy="12.5" rx="2.8" ry="1.6" transform="rotate(35 15.2 12.5)" fill="#facc15" stroke="#92400e" strokeWidth="0.9" />
          <ellipse cx="12" cy="4.2" rx="1.6" ry="2.4" fill="#fef08a" stroke="#92400e" strokeWidth="0.9" />
        </svg>
      );
    case 'ore':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path d="M3 19L9.5 6l4 7.5L16.5 9 21 19H3z" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M9.5 6l1.7 3.2L9 11l-1.3-1.2L9.5 6z" fill="#e2e8f0" />
          <path d="M16.5 9l1.4 3.1-2 .8L16.5 9z" fill="#cbd5e1" />
        </svg>
      );
    case 'gold':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path d="M4 17l3-8h10l3 8H4z" fill="#f5b942" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M7.5 11.5h9" stroke="#fef3c7" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'cloth':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <rect x="4" y="5" width="16" height="14" rx="2" fill="#a3e635" stroke="#365314" strokeWidth="1.3" />
          <path d="M4 10h16M4 14h16" stroke="#4d7c0f" strokeWidth="1.2" />
        </svg>
      );
    case 'coin':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="8" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="4.5" stroke="#92400e" strokeWidth="1.1" />
        </svg>
      );
    case 'paper':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <rect x="5" y="3" width="14" height="18" rx="2" fill="#93c5fd" stroke="#1e3a8a" strokeWidth="1.3" />
          <path d="M8.5 8h7M8.5 12h7M8.5 16h4" stroke="#1e3a8a" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'desert':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path d="M3 18c4-5 7-5 10 0 3-4 6-4 8 0H3z" fill="#e6cfa3" stroke="#856536" strokeWidth="1.2" />
          <circle cx="16.5" cy="7" r="2.8" fill="#fde047" />
        </svg>
      );
    case 'fog':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path d="M7 15h10a3.5 3.5 0 0 0 .5-7A5 5 0 0 0 8 7.5 3.5 3.5 0 0 0 7 15z" fill="#94a3b8" stroke="#334155" strokeWidth="1.2" />
          <text x="12" y="13.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0f172a">?</text>
        </svg>
      );
    case 'any':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" fill="#f8fafc" stroke="#334155" strokeWidth="1.4" />
          <text x="12" y="16" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1e293b">?</text>
        </svg>
      );
  }
};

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
        fill={accent ? '#c0392b' : '#f8f5ec'}
        stroke={accent ? '#7f1d1d' : '#cbd5e1'}
        strokeWidth="1.5"
      />
      {(pips[value] ?? pips[1]).map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="2.1" fill={accent ? '#f8fafc' : '#1e293b'} />
      ))}
    </svg>
  );
};
