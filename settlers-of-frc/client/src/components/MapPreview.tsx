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

const PREVIEW_COLORS: Record<TileTerrain, string> = {
  wood: '#257046',
  brick: '#be5239',
  sheep: '#7ec04a',
  wheat: '#e5b83b',
  ore: '#6d7c8e',
  desert: '#dfc594',
  gold: '#f7c93c',
  water: '#1e6ca6',
  fog: '#475569',
};

const HEX_R = 16;

function hashStringToSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Generates and renders a REAL miniature SVG preview of any map in the catalog
 * directly from the shared board generator — zero fake placeholders or emojis.
 */
export const MapPreview: React.FC<MapPreviewProps> = ({
  mode,
  mapId,
  seed,
  width = '100%',
  height = '100%',
  showNumbers = false,
  className,
}) => {
  const board = useMemo(() => {
    const cfg = defaultConfig(mode);
    cfg.mapId = mapId;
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
      minX = Math.min(minX, x - HEX_R * 1.25);
      maxX = Math.max(maxX, x + HEX_R * 1.25);
      minY = Math.min(minY, y - HEX_R * 1.25);
      maxY = Math.max(maxY, y + HEX_R * 1.25);
    }
    return `${minX} ${minY} ${Math.max(60, maxX - minX)} ${Math.max(60, maxY - minY)}`;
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
      {/* Subtle sand/coast halo under land hexes */}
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
              fill="#e8d8b5"
              stroke="#e8d8b5"
              strokeWidth={3.5}
              strokeLinejoin="round"
            />
          );
        })}

      {/* Actual hex tiles */}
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
              fill={PREVIEW_COLORS[hex.terrain]}
              stroke={hex.terrain === 'water' ? 'rgba(255,255,255,0.12)' : '#e8d8b5'}
              strokeWidth={hex.terrain === 'water' ? 0.5 : 1.1}
              strokeLinejoin="round"
            />
            {showNumbers && hex.number && (
              <g>
                <circle cx={x} cy={y} r={5.4} fill="#f8f1e1" stroke={isHot ? '#c0392b' : '#a89268'} strokeWidth={0.7} />
                <text
                  x={x}
                  y={y + 0.4}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={5.5}
                  fontWeight={900}
                  fill={isHot ? '#c0392b' : '#1e293b'}
                >
                  {hex.number}
                </text>
              </g>
            )}
            {hex.terrain === 'fog' && (
              <text
                x={x}
                y={y + 0.5}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={8}
                fontWeight={900}
                fill="#e2e8f0"
              >
                ?
              </text>
            )}
            {hex.terrain === 'gold' && !showNumbers && (
              <circle cx={x} cy={y} r={3.2} fill="#fff7cc" opacity={0.75} />
            )}
          </g>
        );
      })}
    </svg>
  );
};
