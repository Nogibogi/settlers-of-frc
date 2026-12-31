import React from 'react';

export const Logo: React.FC<{ size?: number; compact?: boolean }> = ({ size = 34, compact = false }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="Settlers of FRC">
      <defs>
        <linearGradient id="frcCrestBg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3589c9" />
          <stop offset="55%" stopColor="#1d5f94" />
          <stop offset="100%" stopColor="#133d61" />
        </linearGradient>
        <linearGradient id="frcGoldRim" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="50%" stopColor="#f5b942" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      {/* Outer gold crest hex */}
      <polygon
        points="32,2.5 58.5,17.5 58.5,46.5 32,61.5 5.5,46.5 5.5,17.5"
        fill="url(#frcCrestBg)"
        stroke="url(#frcGoldRim)"
        strokeWidth="3.2"
      />
      {/* Inner sand island silhouette */}
      <polygon
        points="32,12 49,21.5 49,42.5 32,52 15,42.5 15,21.5"
        fill="#277341"
        stroke="#e8d8b5"
        strokeWidth="2.2"
        opacity="0.95"
      />
      {/* Sunlit settlement icon */}
      <path d="M21 40L32 27L43 40V46H21V40Z" fill="#f8f1e1" stroke="#0f172a" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="29" y="37" width="6" height="9" rx="1" fill="#1e293b" />
      {/* Golden star/dice pip */}
      <polygon points="32,15 34.2,20.2 39.8,20.6 35.4,24.2 36.8,29.6 32,26.6 27.2,29.6 28.6,24.2 24.2,20.6 29.8,20.2" fill="#fde047" stroke="#92400e" strokeWidth="0.9" />
    </svg>
    {!compact && (
      <div style={{ lineHeight: 1.05 }}>
        <div style={{ fontWeight: 900, fontSize: 16.5, letterSpacing: '-0.02em', color: '#f8fafc' }}>
          Settlers of <span style={{ color: '#fbbf24' }}>FRC</span>
        </div>
        <div style={{ fontSize: 9.5, color: '#93c5fd', fontWeight: 700, letterSpacing: '0.09em' }}>
          DISCORD EDITION
        </div>
      </div>
    )}
  </div>
);
