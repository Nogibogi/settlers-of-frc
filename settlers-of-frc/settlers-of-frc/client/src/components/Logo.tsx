import React from 'react';

export const Logo: React.FC<{ size?: number; compact?: boolean }> = ({ size = 34, compact = false }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="Settlers of FRC">
      <defs>
        <linearGradient id="frcHexGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <polygon
        points="32,3 58,18 58,46 32,61 6,46 6,18"
        fill="url(#frcHexGrad)"
        stroke="#F5B942"
        strokeWidth="3.5"
      />
      <path d="M20 40 L32 22 L44 40 Z" fill="#E8EEF7" />
      <rect x="28" y="32" width="8" height="8" rx="1" fill="#172032" />
      <circle cx="32" cy="15" r="3.5" fill="#F5B942" />
    </svg>
    {!compact && (
      <div style={{ lineHeight: 1.05 }}>
        <div style={{ fontWeight: 800, fontSize: 16, letterSpacing: '-0.02em', color: '#E8EEF7' }}>
          Settlers of <span style={{ color: '#F5B942' }}>FRC</span>
        </div>
        <div style={{ fontSize: 10, color: '#9CB0CC', fontWeight: 600 }}>DISCORD EDITION</div>
      </div>
    )}
  </div>
);
