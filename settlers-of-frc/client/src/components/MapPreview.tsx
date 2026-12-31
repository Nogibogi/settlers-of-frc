import React, { useMemo } from 'react';
import {
  axialToPixel,
  defaultConfig,
  generateBoard,
  vertexIntToPixel,
  type GameMode,
  type TileTerrain,
} from '@settlers-frc/shared';

interface MapPreviewProps {
  mode: GameMode;
  mapId: string;
  seed?: number;
  width?: number | string;
  height?: number | string;
  showNumbers?: boolean;
  className?: string;
}

const GRAD: Record<TileTerrain, [string, string, string]> = {
  wood: ['#2e8554', '#1d5d38', '#144127'],
  brick: ['#cf5f44', '#a8432b', '#7e2f1e'],
  sheep: ['#90cc58', '#6ea83b', '#508025'],
  wheat: ['#f6cb52', '#d9a429', '#b27f14'],
  ore: ['#8596a8', '#606f80', '#445160'],
  desert: ['#ead3a5', '#d2b67e', '#b3955d'],
  gold: ['#fbd455', '#d9a520', '#a6790d'],
  water: ['#00000000', '#00000000', '#00000000'],
  fog: ['#56657a', '#38465a', '#212b38'],
};

const HEX_R = 22;

function hashStringToSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

const MiniArt: React.FC<{ terrain: TileTerrain; x: number; y: number; hasNum: boolean }> = ({
  terrain,
  x,
  y,
  hasNum,
}) => {
  const dy = hasNum ? -7 : 0;
  switch (terrain) {
    case 'wood':
      return (
        <g transform={`translate(${x}, ${y + dy})`}>
          <polygon points="-6,4 -3,-4 0,4" fill="#154428" />
          <polygon points="0,4 3,-4 6,4" fill="#154428" />
          <polygon points="-3.5,5 0,-6 3.5,5" fill="#277944" />
        </g>
      );
    case 'brick':
      return (
        <g transform={`translate(${x}, ${y + dy})`}>
          <rect x="-5.5" y="-3" width="5" height="2.6" rx="0.4" fill="#e57d64" />
          <rect x="0.5" y="-3" width="5" height="2.6" rx="0.4" fill="#dc6a50" />
          <rect x="-3" y="0.5" width="6" height="2.6" rx="0.4" fill="#b94832" />
        </g>
      );
    case 'sheep':
      return (
        <g transform={`translate(${x}, ${y + dy})`}>
          <ellipse cx="-1" cy="0" rx="5" ry="3.2" fill="#f8fafc" />
          <circle cx="4" cy="-0.5" r="1.6" fill="#334155" />
        </g>
      );
    case 'wheat':
      return (
        <g transform={`translate(${x}, ${y + dy})`}>
          <line x1="-3" y1="4" x2="-3" y2="-4" stroke="#92400e" strokeWidth="1.2" />
          <line x1="0" y1="4" x2="0" y2="-5" stroke="#fef08a" strokeWidth="1.6" />
          <line x1="3" y1="4" x2="3" y2="-4" stroke="#92400e" strokeWidth="1.2" />
        </g>
      );
    case 'ore':
      return (
        <g transform={`translate(${x}, ${y + dy})`}>
          <polygon points="-7,4 -2,-5 3,4" fill="#475569" />
          <polygon points="-2,-5 0,-1.5 -3.5,-1.5" fill="#f1f5f9" />
          <polygon points="-1,4 3.5,-3.5 7.5,4" fill="#64748b" />
        </g>
      );
    case 'gold':
      return (
        <g transform={`translate(${x}, ${y + dy})`}>
          <polygon points="-5,3 -3,-2.5 3,-2.5 5,3" fill="#fef08a" stroke="#92400e" strokeWidth="0.7" />
        </g>
      );
    case 'desert':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <path d="M-8,4 Q-2,-2 4,4 Q7,1 9,4 Z" fill="#c7a970" />
          <line x1="-3" y1="-1" x2="-3" y2="-5" stroke="#2d6a4f" strokeWidth="1.4" />
        </g>
      );
    case 'fog':
      return (
        <text
          x={x}
          y={y + 0.8}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={11}
          fontWeight={900}
          fill="#e2e8f0"
        >
          ?
        </text>
      );
    default:
      return null;
  }
};

export const MapPreview: React.FC<MapPreviewProps> = ({
  mode,
  mapId,
  seed,
  width = '100%',
  height = '100%',
  showNumbers = false,
  className,
}) => {
  const uid = useMemo(() => `mp-${mode}-${mapId}-${seed ?? 'd'}`, [mode, mapId, seed]);

  const board = useMemo(() => {
    const cfg = defaultConfig(mode);
    cfg.mapId = mapId;
    if (cfg.maxPlayers > 4 && mode !== 'expansion') cfg.maxPlayers = 4;
    cfg.mapSeed = seed ?? hashStringToSeed(`${mode}:${mapId}`);
    return generateBoard(cfg);
  }, [mode, mapId, seed]);

  const hexList = useMemo(() => Object.values(board.hexes), [board]);

  const viewBox = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const h of hexList) {
      const { x, y } = axialToPixel(h.q, h.r, HEX_R);
      minX = Math.min(minX, x - HEX_R * 1.28);
      maxX = Math.max(maxX, x + HEX_R * 1.28);
      minY = Math.min(minY, y - HEX_R * 1.28);
      maxY = Math.max(maxY, y + HEX_R * 1.28);
    }
    return `${minX} ${minY} ${Math.max(80, maxX - minX)} ${Math.max(80, maxY - minY)}`;
  }, [hexList]);

  return (
    <svg
      width={width}
      height={height}
      viewBox={viewBox}
      className={className}
      preserveAspectRatio="xMidYMid meet"
      style={{ display: 'block' }}
    >
      <defs>
        {(Object.keys(GRAD) as TileTerrain[]).map((k) => (
          <radialGradient key={k} id={`${uid}-${k}`} cx="38%" cy="30%" r="74%">
            <stop offset="0%" stopColor={GRAD[k][0]} />
            <stop offset="68%" stopColor={GRAD[k][1]} />
            <stop offset="100%" stopColor={GRAD[k][2]} />
          </radialGradient>
        ))}
        {(['wood', 'brick', 'sheep', 'wheat', 'ore', 'desert', 'gold'] as const).map((k) => (
          <pattern
            key={`pat-${k}`}
            id={`${uid}-tex-${k}`}
            patternUnits="objectBoundingBox"
            width="1"
            height="1"
            patternContentUnits="objectBoundingBox"
          >
            <image
              href={`/assets/tile-${k}.jpg`}
              width="1"
              height="1"
              preserveAspectRatio="xMidYMid slice"
            />
          </pattern>
        ))}
      </defs>

      {/* Coastal sand/foam halo */}
      {hexList
        .filter((h) => h.terrain !== 'water')
        .map((hex) => {
          const pts = hex.vertexIds
            .map((vId) => {
              const v = board.vertices[vId];
              const p = vertexIntToPixel(v.vx, v.vy, HEX_R);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={`h-${hex.id}`}
              points={pts}
              fill="#efd9a0"
              stroke="#efd9a0"
              strokeWidth={5.2}
              strokeLinejoin="round"
            />
          );
        })}

      {/* Actual hex tiles with terrain art */}
      {hexList.map((hex) => {
        const pts = hex.vertexIds
          .map((vId) => {
            const v = board.vertices[vId];
            const p = vertexIntToPixel(v.vx, v.vy, HEX_R);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ');
        const { x, y } = axialToPixel(hex.q, hex.r, HEX_R);
        const isHot = hex.number === 6 || hex.number === 8;

        return (
          <g key={hex.id}>
            <polygon
              points={pts}
              fill={['wood','brick','sheep','wheat','ore','desert','gold'].includes(hex.terrain) ? `url(#${uid}-tex-${hex.terrain})` : `url(#${uid}-${hex.terrain})`}
              stroke={hex.terrain === 'water' ? 'rgba(255,255,255,0.14)' : '#efd9a0'}
              strokeWidth={hex.terrain === 'water' ? 0.6 : 1.4}
              strokeLinejoin="round"
            />
            {!['wood','brick','sheep','wheat','ore','desert','gold','water'].includes(hex.terrain) && <MiniArt terrain={hex.terrain} x={x} y={y} hasNum={Boolean(showNumbers && hex.number)} />}
            {showNumbers && hex.number && (
              <g>
                <circle
                  cx={x}
                  cy={y + 6}
                  r={6.8}
                  fill="#f8f1e1"
                  stroke={isHot ? '#c0392b' : '#b29c73'}
                  strokeWidth={0.9}
                />
                <text
                  x={x}
                  y={y + 6.4}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={6.8}
                  fontWeight={900}
                  fill={isHot ? '#c0392b' : '#1e293b'}
                >
                  {hex.number}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Mini port docks on large preview */}
      {showNumbers &&
        board.ports.map((port) => {
          const v1 = board.vertices[port.vertexIds[0]];
          const v2 = board.vertices[port.vertexIds[1]];
          if (!v1 || !v2) return null;
          const p1 = vertexIntToPixel(v1.vx, v1.vy, HEX_R);
          const p2 = vertexIntToPixel(v2.vx, v2.vy, HEX_R);
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2;
          return (
            <circle
              key={port.id}
              cx={mx}
              cy={my}
              r={4.2}
              fill={port.type === 'any' ? '#f8fafc' : '#fbbf24'}
              stroke="#0f172a"
              strokeWidth={0.9}
            />
          );
        })}
    </svg>
  );
};
