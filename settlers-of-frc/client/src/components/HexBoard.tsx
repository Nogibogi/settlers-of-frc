import React, { useMemo, useRef, useState } from 'react';
import {
  axialToPixel,
  isValidRoadEdge,
  isValidSettlementVertex,
  vertexIntToPixel,
  type GameState,
  type TileTerrain,
} from '@settlers-frc/shared';

export type BuildMode = 'none' | 'road' | 'ship' | 'settlement' | 'city' | 'knight';

interface HexBoardProps {
  state: GameState;
  myPlayerId: string;
  buildMode: BuildMode;
  onVertexClick: (vertexId: string) => void;
  onEdgeClick: (edgeId: string, isShip: boolean) => void;
  onHexClick: (hexId: string) => void;
}

const HEX_SIZE = 54;

const TERRAIN_GRAD: Record<TileTerrain, [string, string, string]> = {
  wood: ['#2f8554', '#1d5d38', '#133e25'],
  brick: ['#cf5d42', '#a6422a', '#7a2c1b'],
  sheep: ['#8fca55', '#6ca639', '#4d7d23'],
  wheat: ['#f6ca50', '#d9a429', '#b27f14'],
  ore: ['#8596a8', '#5e6e7f', '#424f5e'],
  desert: ['#ecd5a7', '#d2b67e', '#b19259'],
  gold: ['#fcd75a', '#d9a520', '#a6790d'],
  water: ['#318fd0', '#206aa1', '#144972'],
  fog: ['#56657a', '#364558', '#1e2835'],
};

function pipDots(num: number): number {
  return Math.max(1, 6 - Math.abs(7 - num));
}

/** Darkens or lightens a #RRGGBB hex color for crisp 3D bevel faces */
function shadeColor(hex: string, percent: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + percent));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + percent));
  const b = Math.min(255, Math.max(0, (num & 255) + percent));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

const TerrainArt: React.FC<{ terrain: TileTerrain; x: number; y: number }> = ({ terrain, x, y }) => {
  switch (terrain) {
    case 'wood':
      return (
        <g transform={`translate(${x}, ${y - 18})`} style={{ pointerEvents: 'none' }}>
          <ellipse cx="0" cy="11" rx="17" ry="4" fill="rgba(0,0,0,0.22)" />
          <polygon points="-15,7 -8,-8 -1,7" fill="#16472a" stroke="#0b2415" strokeWidth="1" />
          <polygon points="1,7 8,-8 15,7" fill="#16472a" stroke="#0b2415" strokeWidth="1" />
          <polygon points="-8,9 0,-13 8,9" fill="#2a7c45" stroke="#0b2415" strokeWidth="1" />
          <polygon points="0,-13 4,9 8,9" fill="rgba(0,0,0,0.18)" />
          <rect x="-1.6" y="9" width="3.2" height="4" fill="#5c381f" />
        </g>
      );
    case 'brick':
      return (
        <g transform={`translate(${x}, ${y - 17})`} style={{ pointerEvents: 'none' }}>
          <ellipse cx="0" cy="9" rx="16" ry="3.5" fill="rgba(0,0,0,0.2)" />
          <rect x="-13.5" y="-6" width="12.5" height="6" rx="1" fill="#df7459" stroke="#5c1f14" strokeWidth="1" />
          <rect x="0.8" y="-6" width="12.5" height="6" rx="1" fill="#cf6348" stroke="#5c1f14" strokeWidth="1" />
          <rect x="-7.5" y="1" width="15" height="6" rx="1" fill="#ba4b34" stroke="#5c1f14" strokeWidth="1" />
        </g>
      );
    case 'sheep':
      return (
        <g transform={`translate(${x}, ${y - 18})`} style={{ pointerEvents: 'none' }}>
          <ellipse cx="0" cy="9" rx="12" ry="3" fill="rgba(0,0,0,0.18)" />
          <path d="M-9,4 h18 a4,4 0 0 0 -1,-7.5 a5,5 0 0 0 -9.5,-1 a4,4 0 0 0 -7.5,2.5 a3.5,3.5 0 0 0 0,6z" fill="#f8fafc" stroke="#475569" strokeWidth="1.1" />
          <circle cx="8" cy="-1" r="2.7" fill="#334155" />
          <line x1="-5" y1="4" x2="-5" y2="8" stroke="#334155" strokeWidth="1.7" strokeLinecap="round" />
          <line x1="4" y1="4" x2="4" y2="8" stroke="#334155" strokeWidth="1.7" strokeLinecap="round" />
        </g>
      );
    case 'wheat':
      return (
        <g transform={`translate(${x}, ${y - 19})`} style={{ pointerEvents: 'none' }}>
          {[-10, 0, 10].map((dx) => (
            <g key={dx} transform={`translate(${dx}, 0)`}>
              <line x1="0" y1="9" x2="0" y2="-8" stroke="#92400e" strokeWidth="1.5" />
              <ellipse cx="-2.8" cy="-4" rx="2.6" ry="1.4" transform="rotate(-35 -2.8 -4)" fill="#fef08a" stroke="#92400e" strokeWidth="0.7" />
              <ellipse cx="2.8" cy="-4" rx="2.6" ry="1.4" transform="rotate(35 2.8 -4)" fill="#fef08a" stroke="#92400e" strokeWidth="0.7" />
              <ellipse cx="-2.8" cy="1" rx="2.6" ry="1.4" transform="rotate(-35 -2.8 1)" fill="#fde047" stroke="#92400e" strokeWidth="0.7" />
              <ellipse cx="2.8" cy="1" rx="2.6" ry="1.4" transform="rotate(35 2.8 1)" fill="#fde047" stroke="#92400e" strokeWidth="0.7" />
            </g>
          ))}
        </g>
      );
    case 'ore':
      return (
        <g transform={`translate(${x}, ${y - 16})`} style={{ pointerEvents: 'none' }}>
          <ellipse cx="0" cy="9" rx="18" ry="3.5" fill="rgba(0,0,0,0.22)" />
          <polygon points="-16,8 -5,-12 6,8" fill="#475569" stroke="#1e293b" strokeWidth="1" />
          <polygon points="-5,-12 6,8 0,8" fill="#334155" />
          <polygon points="-5,-12 -1,-4.5 -7.5,-3" fill="#f1f5f9" />
          <polygon points="-2,8 8,-7 17,8" fill="#64748b" stroke="#1e293b" strokeWidth="1" />
          <polygon points="8,-7 11.5,-2 6,-1.5" fill="#cbd5e1" />
        </g>
      );
    case 'gold':
      return (
        <g transform={`translate(${x}, ${y - 18})`} style={{ pointerEvents: 'none' }}>
          <ellipse cx="0" cy="8" rx="13" ry="3" fill="rgba(0,0,0,0.2)" />
          <polygon points="-12,6 -8,-5 8,-5 12,6" fill="#fde047" stroke="#92400e" strokeWidth="1.2" />
          <polygon points="-8,-5 8,-5 5,0 -5,0" fill="#fef9c3" />
        </g>
      );
    case 'desert':
      return (
        <g transform={`translate(${x}, ${y})`} style={{ pointerEvents: 'none' }}>
          <path d="M-21,11 Q-8,-5 4,11 Q13,1 21,11 Z" fill="#c7a970" />
          <path d="M-12,-2 v-10 M-12,-7 h-4 v-3 M-12,-6 h4 v-3" stroke="#2d6a4f" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'fog':
      return (
        <g transform={`translate(${x}, ${y})`} style={{ pointerEvents: 'none' }}>
          <path d="M-14,6 h28 a6,6 0 0 0 -1,-12 a8,8 0 0 0 -15,-2 a6,6 0 0 0 -12,4 a5,5 0 0 0 0,10z" fill="#64748b" stroke="#1e293b" strokeWidth="1.2" />
          <text x="0" y="3.5" textAnchor="middle" fontSize="14" fontWeight="900" fill="#f8fafc">?</text>
        </g>
      );
    case 'water':
      return (
        <g transform={`translate(${x}, ${y})`} opacity={0.2} style={{ pointerEvents: 'none' }}>
          <path d="M-16,0 Q-8,-5 0,0 T16,0" stroke="#e0f2fe" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M-10,9 Q-2,4 6,9 T18,9" stroke="#e0f2fe" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
      );
  }
};

/** Isometric 3D Settlement piece */
const Settlement3D: React.FC<{ color: string; highlight?: boolean }> = ({ color, highlight }) => {
  const light = shadeColor(color, 36);
  const dark = shadeColor(color, -44);
  const stroke = highlight ? '#fde047' : '#0f172a';
  return (
    <g>
      <ellipse cx="1" cy="10" rx="12" ry="4.5" fill="rgba(0,0,0,0.34)" />
      {/* Front wall */}
      <polygon points="-10,-1 2,-1 2,10 -10,10" fill={color} stroke={stroke} strokeWidth={highlight ? 2.2 : 1.5} strokeLinejoin="round" />
      {/* Right shaded side wall */}
      <polygon points="2,-1 10,-5 10,6 2,10" fill={dark} stroke={stroke} strokeWidth={1.4} strokeLinejoin="round" />
      {/* Front roof plane */}
      <polygon points="-11,-1 -4,-10 2,-1" fill={light} stroke={stroke} strokeWidth={1.4} strokeLinejoin="round" />
      {/* Side roof plane */}
      <polygon points="-4,-10 5,-13 11,-5 2,-1" fill={shadeColor(color, -18)} stroke={stroke} strokeWidth={1.4} strokeLinejoin="round" />
      {/* Door */}
      <rect x="-5.5" y="4" width="3.5" height="6" rx="0.6" fill="#0f172a" opacity={0.55} />
    </g>
  );
};

/** Isometric 3D City piece */
const City3D: React.FC<{ color: string; isMetropolis?: boolean }> = ({ color, isMetropolis }) => {
  const light = shadeColor(color, 40);
  const dark = shadeColor(color, -46);
  const stroke = isMetropolis ? '#fde047' : '#0f172a';
  return (
    <g>
      <ellipse cx="1" cy="11" rx="15" ry="5" fill="rgba(0,0,0,0.38)" />
      {/* Lower wing front */}
      <polygon points="-13,1 3,1 3,11 -13,11" fill={color} stroke={stroke} strokeWidth={1.5} strokeLinejoin="round" />
      {/* Lower wing side */}
      <polygon points="3,1 13,-4 13,6 3,11" fill={dark} stroke={stroke} strokeWidth={1.4} strokeLinejoin="round" />
      {/* Lower roof */}
      <polygon points="-13,1 -4,-4 13,-4 3,1" fill={light} stroke={stroke} strokeWidth={1.3} strokeLinejoin="round" />
      {/* Tall tower keep */}
      <polygon points="-12,-10 -2,-10 -2,1 -12,1" fill={color} stroke={stroke} strokeWidth={1.5} strokeLinejoin="round" />
      <polygon points="-2,-10 5,-14 5,-3 -2,1" fill={dark} stroke={stroke} strokeWidth={1.3} strokeLinejoin="round" />
      <polygon points="-13,-10 -7,-18 -2,-10" fill={light} stroke={stroke} strokeWidth={1.3} strokeLinejoin="round" />
      <polygon points="-7,-18 0,-21 5,-14 -2,-10" fill={shadeColor(color, -18)} stroke={stroke} strokeWidth={1.3} strokeLinejoin="round" />
      {/* Golden Metropolis crown */}
      {isMetropolis && (
        <polygon points="-9,-20 -6,-26 -2,-21 2,-26 5,-20" fill="#fbbf24" stroke="#78350f" strokeWidth="1" />
      )}
    </g>
  );
};

export const HexBoard: React.FC<HexBoardProps> = ({
  state,
  myPlayerId,
  buildMode,
  onVertexClick,
  onEdgeClick,
  onHexClick,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const playerColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of state.players) map[p.id] = p.color;
    return map;
  }, [state.players]);

  const activePlayer = state.players[state.currentPlayerIndex];
  const isMyTurn = activePlayer?.id === myPlayerId;
  const isSetupSettlement =
    isMyTurn && (state.phase === 'setup_settlement_1' || state.phase === 'setup_settlement_2');
  const isSetupRoad =
    isMyTurn && (state.phase === 'setup_road_1' || state.phase === 'setup_road_2');
  const isRobberPhase = isMyTurn && state.phase === 'move_robber';
  const isRoadBuildingFree = isMyTurn && state.phase === 'road_building';

  const hexList = useMemo(() => Object.values(state.hexes), [state.hexes]);
  const vertexList = useMemo(() => Object.values(state.vertices), [state.vertices]);
  const edgeList = useMemo(() => Object.values(state.edges), [state.edges]);

  // Smooth animated positions for Robber & Pirate
  const robberHex = hexList.find((h) => h.hasRobber);
  const pirateHex = hexList.find((h) => h.hasPirate);
  const robberPos = robberHex ? axialToPixel(robberHex.q, robberHex.r, HEX_SIZE) : null;
  const piratePos = pirateHex ? axialToPixel(pirateHex.q, pirateHex.r, HEX_SIZE) : null;

  const viewBox = useMemo(() => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const h of hexList) {
      const { x, y } = axialToPixel(h.q, h.r, HEX_SIZE);
      minX = Math.min(minX, x - HEX_SIZE * 1.45);
      maxX = Math.max(maxX, x + HEX_SIZE * 1.45);
      minY = Math.min(minY, y - HEX_SIZE * 1.45);
      maxY = Math.max(maxY, y + HEX_SIZE * 1.45);
    }
    return {
      x: minX,
      y: minY,
      w: Math.max(420, maxX - minX),
      h: Math.max(420, maxY - minY),
    };
  }, [hexList]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setZoom((z) => Math.max(0.55, Math.min(2.3, z * factor)));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as Element).getAttribute('data-interactive') === 'true') return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        touchAction: 'none',
        cursor: dragRef.current.active ? 'grabbing' : 'grab',
      }}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      <div style={{ position: 'absolute', bottom: 12, insetInlineStart: 12, zIndex: 12, display: 'flex', gap: 5 }}>
        <button className="pill-btn" onClick={() => setZoom((z) => Math.min(2.3, z + 0.16))}>+</button>
        <button className="pill-btn" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>⟲</button>
        <button className="pill-btn" onClick={() => setZoom((z) => Math.max(0.55, z - 0.16))}>−</button>
      </div>

      <svg
        width="100%"
        height="100%"
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
          transition: dragRef.current.active ? 'none' : 'transform 0.14s ease-out',
        }}
      >
        <defs>
          {(Object.keys(TERRAIN_GRAD) as TileTerrain[]).map((tKey) => (
            <radialGradient key={tKey} id={`grad-${tKey}`} cx="38%" cy="30%" r="74%">
              <stop offset="0%" stopColor={TERRAIN_GRAD[tKey][0]} />
              <stop offset="68%" stopColor={TERRAIN_GRAD[tKey][1]} />
              <stop offset="100%" stopColor={TERRAIN_GRAD[tKey][2]} />
            </radialGradient>
          ))}
          <radialGradient id="robberGrad" cx="35%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="48%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#020617" />
          </radialGradient>
          <filter id="chipShadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" floodColor="#000" floodOpacity="0.48" />
          </filter>
          {(['wood', 'brick', 'sheep', 'wheat', 'ore', 'desert', 'gold'] as const).map((tKey) => (
            <pattern
              key={`pat-${tKey}`}
              id={`tex-${tKey}`}
              patternUnits="objectBoundingBox"
              width="1"
              height="1"
              patternContentUnits="objectBoundingBox"
            >
              <image
                href={`/assets/tile-${tKey}.jpg`}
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
                const v = state.vertices[vId];
                const p = vertexIntToPixel(v.vx, v.vy, HEX_SIZE);
                return `${p.x},${p.y}`;
              })
              .join(' ');
            return (
              <polygon
                key={`halo-${hex.id}`}
                points={pts}
                fill="#e7d9b8"
                stroke="#e7d9b8"
                strokeWidth={12}
                strokeLinejoin="round"
                opacity={0.94}
              />
            );
          })}

        {/* 1. Hex tiles */}
        {hexList.map((hex) => {
          const { x, y } = axialToPixel(hex.q, hex.r, HEX_SIZE);
          const pts = hex.vertexIds
            .map((vId) => {
              const v = state.vertices[vId];
              const p = vertexIntToPixel(v.vx, v.vy, HEX_SIZE);
              return `${p.x},${p.y}`;
            })
            .join(' ');
          const isHot = hex.number === 6 || hex.number === 8;
          const isRobberTarget = isRobberPhase && (hex.terrain !== 'water' || state.config.enableSeafarers);
          const isRolledMatch = state.dice && hex.number === state.dice.total && !hex.hasRobber;

          return (
            <g
              key={hex.id}
              data-interactive={isRobberTarget ? 'true' : undefined}
              onClick={() => isRobberTarget && onHexClick(hex.id)}
              style={{ cursor: isRobberTarget ? 'pointer' : 'inherit' }}
            >
              <polygon
                points={pts}
                fill={['wood','brick','sheep','wheat','ore','desert','gold'].includes(hex.terrain) ? `url(#tex-${hex.terrain})` : `url(#grad-${hex.terrain})`}
                stroke={isRolledMatch ? '#fde047' : isRobberTarget ? '#ef4444' : hex.terrain === 'water' ? 'rgba(255,255,255,0.12)' : '#e7d9b8'}
                strokeWidth={isRolledMatch ? 4.5 : isRobberTarget ? 3.5 : hex.terrain === 'water' ? 1.2 : 2.6}
                strokeLinejoin="round"
                className={isRolledMatch ? 'hex-pulse' : undefined}
              />
              {!['wood','brick','sheep','wheat','ore','desert','gold'].includes(hex.terrain) && <TerrainArt terrain={hex.terrain} x={x} y={y} />}

              {hex.number && (
                <g filter="url(#chipShadow)" style={{ pointerEvents: 'none' }}>
                  <circle
                    cx={x}
                    cy={y + 12}
                    r={16.5}
                    fill="#f8f1e1"
                    stroke={isHot ? '#c0392b' : '#b29c73'}
                    strokeWidth={isHot ? 2.1 : 1.6}
                  />
                  <text
                    x={x}
                    y={y + 11.5}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={isHot ? 15.5 : 14}
                    fontWeight={900}
                    fill={isHot ? '#c0392b' : '#1e293b'}
                  >
                    {hex.number}
                  </text>
                  <g transform={`translate(${x}, ${y + 22})`}>
                    {Array.from({ length: pipDots(hex.number) }).map((_, i, arr) => (
                      <circle
                        key={i}
                        cx={(i - (arr.length - 1) / 2) * 3.8}
                        cy={0}
                        r={1.3}
                        fill={isHot ? '#c0392b' : '#334155'}
                      />
                    ))}
                  </g>
                </g>
              )}
            </g>
          );
        })}

        {/* 2. Port piers */}
        {state.ports.map((port) => {
          const v1 = state.vertices[port.vertexIds[0]];
          const v2 = state.vertices[port.vertexIds[1]];
          if (!v1 || !v2) return null;
          const p1 = vertexIntToPixel(v1.vx, v1.vy, HEX_SIZE);
          const p2 = vertexIntToPixel(v2.vx, v2.vy, HEX_SIZE);
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2;
          const portBg: Record<string, string> = {
            any: '#f8fafc',
            wood: '#2e7d4f',
            brick: '#b84e38',
            sheep: '#6ea83b',
            wheat: '#d9a429',
            ore: '#64748b',
          };
          return (
            <g key={port.id} filter="url(#chipShadow)" style={{ pointerEvents: 'none' }}>
              <line x1={p1.x} y1={p1.y} x2={mx} y2={my} stroke="#7c4f27" strokeWidth="4.5" />
              <line x1={p2.x} y1={p2.y} x2={mx} y2={my} stroke="#7c4f27" strokeWidth="4.5" />
              <circle cx={mx} cy={my} r={14} fill={portBg[port.type] ?? '#f8fafc'} stroke="#f8f1e1" strokeWidth="2.2" />
              <text
                x={mx}
                y={my + 0.5}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={9.5}
                fontWeight={900}
                fill={port.type === 'any' ? '#1e293b' : '#ffffff'}
              >
                {port.ratio}:1
              </text>
            </g>
          );
        })}

        {/* 3. Beveled 3D Roads, Ships & placement highlights */}
        {edgeList.map((edge) => {
          const v1 = state.vertices[edge.v1];
          const v2 = state.vertices[edge.v2];
          if (!v1 || !v2) return null;
          const p1 = vertexIntToPixel(v1.vx, v1.vy, HEX_SIZE);
          const p2 = vertexIntToPixel(v2.vx, v2.vy, HEX_SIZE);

          const wantShip = buildMode === 'ship';
          const showCandidate =
            !edge.road &&
            ((buildMode === 'road' && isValidRoadEdge(state, myPlayerId, edge.id, false, false)) ||
              (buildMode === 'ship' && isValidRoadEdge(state, myPlayerId, edge.id, true, false)) ||
              (isSetupRoad && isValidRoadEdge(state, myPlayerId, edge.id, false, true)) ||
              (isRoadBuildingFree && isValidRoadEdge(state, myPlayerId, edge.id, false, false)));

          if (!edge.road && !showCandidate) return null;
          const col = edge.road ? (playerColorMap[edge.road.ownerId] ?? '#fff') : '#fde047';

          return (
            <g
              key={edge.id}
              data-interactive={showCandidate ? 'true' : undefined}
              onClick={() => showCandidate && onEdgeClick(edge.id, wantShip)}
              style={{ cursor: showCandidate ? 'pointer' : 'inherit' }}
            >
              {edge.road ? (
                edge.road.type === 'ship' ? (
                  <>
                    <line x1={p1.x} y1={p1.y + 2} x2={p2.x} y2={p2.y + 2} stroke="rgba(0,0,0,0.4)" strokeWidth={9} strokeLinecap="round" strokeDasharray="8 6" />
                    <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#0f172a" strokeWidth={10} strokeLinecap="round" strokeDasharray="8 6" />
                    <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={col} strokeWidth={6} strokeLinecap="round" strokeDasharray="8 6" />
                  </>
                ) : (
                  <>
                    {/* 3D Road cast shadow */}
                    <line x1={p1.x} y1={p1.y + 3} x2={p2.x} y2={p2.y + 3} stroke="rgba(0,0,0,0.38)" strokeWidth={11} strokeLinecap="round" />
                    {/* Dark beveled edge */}
                    <line x1={p1.x} y1={p1.y + 1.5} x2={p2.x} y2={p2.y + 1.5} stroke={shadeColor(col, -55)} strokeWidth={10.5} strokeLinecap="round" />
                    {/* Main colored face */}
                    <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={col} strokeWidth={7.5} strokeLinecap="round" />
                    {/* Top specular bevel highlight */}
                    <line x1={p1.x} y1={p1.y - 1.5} x2={p2.x} y2={p2.y - 1.5} stroke={shadeColor(col, 55)} strokeWidth={2.2} strokeLinecap="round" opacity={0.85} />
                  </>
                )
              ) : (
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={wantShip ? '#7dd3fc' : '#fde047'}
                  strokeWidth={9}
                  strokeLinecap="round"
                  className="hex-pulse"
                />
              )}
            </g>
          );
        })}

        {/* 4. 3D Settlements, Cities, Knights & placement rings */}
        {vertexList.map((v) => {
          const p = vertexIntToPixel(v.vx, v.vy, HEX_SIZE);
          const canPlaceSettlement =
            (isSetupSettlement || buildMode === 'settlement') &&
            isValidSettlementVertex(state, myPlayerId, v.id, isSetupSettlement);
          const canUpgradeCity =
            buildMode === 'city' &&
            v.building?.ownerId === myPlayerId &&
            v.building.type === 'settlement';
          const canPlaceKnight =
            buildMode === 'knight' &&
            !v.building &&
            !v.knight &&
            v.edgeIds.some((eId) => state.edges[eId]?.road?.ownerId === myPlayerId);

          const isInteractive = canPlaceSettlement || canUpgradeCity || canPlaceKnight;
          if (!v.building && !v.knight && !isInteractive) return null;

          return (
            <g
              key={v.id}
              transform={`translate(${p.x}, ${p.y})`}
              data-interactive={isInteractive ? 'true' : undefined}
              onClick={() => isInteractive && onVertexClick(v.id)}
              style={{ cursor: isInteractive ? 'pointer' : 'inherit' }}
            >
              {isInteractive && !v.building && (
                <circle r={11} fill="rgba(253, 224, 71, 0.48)" stroke="#fef08a" strokeWidth={2.8} className="hex-pulse" />
              )}

              {v.building?.type === 'settlement' && (
                <Settlement3D color={playerColorMap[v.building.ownerId] ?? '#fff'} highlight={canUpgradeCity} />
              )}

              {v.building?.type === 'city' && (
                <City3D color={playerColorMap[v.building.ownerId] ?? '#fff'} isMetropolis={Boolean(v.building.isMetropolis)} />
              )}

              {v.knight && (
                <g filter="url(#chipShadow)">
                  <ellipse cx="0" cy="7" rx="9" ry="3.5" fill="rgba(0,0,0,0.35)" />
                  <circle
                    r={10}
                    fill={playerColorMap[v.knight.ownerId] ?? '#fff'}
                    stroke={v.knight.active ? '#fde047' : '#0f172a'}
                    strokeWidth={2.5}
                  />
                  <text x={0} y={3.5} textAnchor="middle" fontSize={10.5} fontWeight={900} fill="#0f172a">
                    {v.knight.level}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* 5. Smoothly Animated 3D Robber Pawn */}
        {robberPos && (
          <g
            key="animated-robber"
            className="pawn-glide"
            style={{
              transform: `translate(${robberPos.x + 21}px, ${robberPos.y - 6}px)`,
              pointerEvents: 'none',
            }}
          >
            <g className="pawn-hop" key={robberHex?.id}>
              <ellipse cx="0" cy="14" rx="10" ry="4" fill="rgba(0,0,0,0.42)" />
              <path
                d="M-9,13 C-9,2 -5,0 -5,-1 C-8,-4 -7,-12 0,-12 C7,-12 8,-4 5,-1 C5,0 9,2 9,13 Z"
                fill="url(#robberGrad)"
                stroke="#f5b942"
                strokeWidth="1.7"
              />
              {/* Glossy 3D highlight */}
              <path d="M-3.5,-8 C-4,-6 -4,-3 -2,-2" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" strokeLinecap="round" fill="none" />
              <ellipse cx="-2.5" cy="5" rx="2" ry="4.5" fill="rgba(255,255,255,0.14)" />
            </g>
          </g>
        )}

        {/* 6. Smoothly Animated 3D Pirate Ship */}
        {piratePos && (
          <g
            key="animated-pirate"
            className="pawn-glide"
            style={{
              transform: `translate(${piratePos.x}px, ${piratePos.y}px)`,
              pointerEvents: 'none',
            }}
          >
            <g className="pawn-hop" key={pirateHex?.id}>
              <ellipse cx="0" cy="13" rx="14" ry="4" fill="rgba(0,0,0,0.38)" />
              <path d="M-13,4 h26 l-4.5,8 h-17 Z" fill="#5c381f" stroke="#0f172a" strokeWidth="1.5" />
              <line x1="0" y1="4" x2="0" y2="-13" stroke="#1e293b" strokeWidth="2.4" />
              <polygon points="0,-12 13,-4.5 0,1.5" fill="#111827" stroke="#ef4444" strokeWidth="1.1" />
            </g>
          </g>
        )}
      </svg>
    </div>
  );
};
