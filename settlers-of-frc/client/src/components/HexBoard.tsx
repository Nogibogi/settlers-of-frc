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
  wood: ['#2e7d4f', '#1e5b38', '#154228'],
  brick: ['#c85a3f', '#a6422c', '#7d2f1f'],
  sheep: ['#89c454', '#6ea83b', '#508225'],
  wheat: ['#f2c44c', '#d9a429', '#b58316'],
  ore: ['#7f8e9f', '#606f80', '#44515f'],
  desert: ['#e6cfa0', '#d1b57e', '#b3955f'],
  gold: ['#f7d054', '#d9a520', '#a87b0d'],
  water: ['#2f89c9', '#216ba3', '#164d78'],
  fog: ['#475569', '#334155', '#1e293b'],
};

function pipDots(num: number): number {
  return Math.max(1, 6 - Math.abs(7 - num));
}

const TerrainArt: React.FC<{ terrain: TileTerrain; x: number; y: number }> = ({ terrain, x, y }) => {
  switch (terrain) {
    case 'wood':
      return (
        <g transform={`translate(${x}, ${y - 19})`} opacity={0.95} style={{ pointerEvents: 'none' }}>
          <polygon points="-14,6 -8,-8 -2,6" fill="#184729" stroke="#0d2917" strokeWidth="1" />
          <polygon points="2,6 8,-8 14,6" fill="#184729" stroke="#0d2917" strokeWidth="1" />
          <polygon points="-8,8 0,-12 8,8" fill="#277341" stroke="#0d2917" strokeWidth="1" />
          <rect x="-1.5" y="8" width="3" height="4" fill="#5c381f" />
        </g>
      );
    case 'brick':
      return (
        <g transform={`translate(${x}, ${y - 18})`} opacity={0.9} style={{ pointerEvents: 'none' }}>
          <rect x="-13" y="-6" width="12" height="5.5" rx="0.8" fill="#d97157" stroke="#5e2115" strokeWidth="0.9" />
          <rect x="0.5" y="-6" width="12" height="5.5" rx="0.8" fill="#e07b62" stroke="#5e2115" strokeWidth="0.9" />
          <rect x="-7" y="1" width="14" height="5.5" rx="0.8" fill="#b84a33" stroke="#5e2115" strokeWidth="0.9" />
        </g>
      );
    case 'sheep':
      return (
        <g transform={`translate(${x}, ${y - 18})`} opacity={0.95} style={{ pointerEvents: 'none' }}>
          <path d="M-9,4 h18 a4,4 0 0 0 -1,-7.5 a5,5 0 0 0 -9.5,-1 a4,4 0 0 0 -7.5,2.5 a3.5,3.5 0 0 0 0,6z" fill="#f8fafc" stroke="#475569" strokeWidth="1" />
          <circle cx="8" cy="-1" r="2.6" fill="#334155" />
          <line x1="-5" y1="4" x2="-5" y2="7.5" stroke="#334155" strokeWidth="1.5" />
          <line x1="4" y1="4" x2="4" y2="7.5" stroke="#334155" strokeWidth="1.5" />
        </g>
      );
    case 'wheat':
      return (
        <g transform={`translate(${x}, ${y - 19})`} opacity={0.95} style={{ pointerEvents: 'none' }}>
          {[-10, 0, 10].map((dx) => (
            <g key={dx} transform={`translate(${dx}, 0)`}>
              <line x1="0" y1="8" x2="0" y2="-8" stroke="#92400e" strokeWidth="1.4" />
              <ellipse cx="-2.6" cy="-4" rx="2.5" ry="1.3" transform="rotate(-35 -2.6 -4)" fill="#fef08a" stroke="#92400e" strokeWidth="0.7" />
              <ellipse cx="2.6" cy="-4" rx="2.5" ry="1.3" transform="rotate(35 2.6 -4)" fill="#fef08a" stroke="#92400e" strokeWidth="0.7" />
              <ellipse cx="-2.6" cy="1" rx="2.5" ry="1.3" transform="rotate(-35 -2.6 1)" fill="#fde047" stroke="#92400e" strokeWidth="0.7" />
              <ellipse cx="2.6" cy="1" rx="2.5" ry="1.3" transform="rotate(35 2.6 1)" fill="#fde047" stroke="#92400e" strokeWidth="0.7" />
            </g>
          ))}
        </g>
      );
    case 'ore':
      return (
        <g transform={`translate(${x}, ${y - 17})`} opacity={0.95} style={{ pointerEvents: 'none' }}>
          <polygon points="-16,8 -5,-11 6,8" fill="#475569" stroke="#1e293b" strokeWidth="1" />
          <polygon points="-5,-11 -1,-4 -7,-3" fill="#e2e8f0" />
          <polygon points="-2,8 8,-7 17,8" fill="#64748b" stroke="#1e293b" strokeWidth="1" />
          <polygon points="8,-7 11,-2 6,-1.5" fill="#cbd5e1" />
        </g>
      );
    case 'gold':
      return (
        <g transform={`translate(${x}, ${y - 18})`} opacity={0.95} style={{ pointerEvents: 'none' }}>
          <polygon points="-11,6 -7,-4 7,-4 11,6" fill="#fde047" stroke="#92400e" strokeWidth="1.2" />
          <line x1="-6" y1="0" x2="6" y2="0" stroke="#fef9c3" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );
    case 'desert':
      return (
        <g transform={`translate(${x}, ${y})`} opacity={0.85} style={{ pointerEvents: 'none' }}>
          <path d="M-20,10 Q-8,-4 4,10 Q12,1 20,10 Z" fill="#c9ab73" />
          <path d="M-12,-2 v-10 M-12,-7 h-4 v-3 M-12,-6 h4 v-3" stroke="#2d6a4f" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'fog':
      return (
        <g transform={`translate(${x}, ${y})`} opacity={0.9} style={{ pointerEvents: 'none' }}>
          <path d="M-14,6 h28 a6,6 0 0 0 -1,-12 a8,8 0 0 0 -15,-2 a6,6 0 0 0 -12,4 a5,5 0 0 0 0,10z" fill="#64748b" stroke="#1e293b" strokeWidth="1.2" />
          <text x="0" y="3" textAnchor="middle" fontSize="14" fontWeight="900" fill="#f8fafc">?</text>
        </g>
      );
    case 'water':
      return (
        <g transform={`translate(${x}, ${y})`} opacity={0.22} style={{ pointerEvents: 'none' }}>
          <path d="M-16,0 Q-8,-5 0,0 T16,0" stroke="#e0f2fe" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M-10,9 Q-2,4 6,9 T18,9" stroke="#e0f2fe" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
      );
  }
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
      {/* Zoom controls */}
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
            <radialGradient key={tKey} id={`grad-${tKey}`} cx="40%" cy="32%" r="72%">
              <stop offset="0%" stopColor={TERRAIN_GRAD[tKey][0]} />
              <stop offset="68%" stopColor={TERRAIN_GRAD[tKey][1]} />
              <stop offset="100%" stopColor={TERRAIN_GRAD[tKey][2]} />
            </radialGradient>
          ))}
          <filter id="chipShadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#000" floodOpacity="0.45" />
          </filter>
        </defs>

        {/* Coastal sand/foam halo beneath land tiles */}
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
                strokeWidth={11}
                strokeLinejoin="round"
                opacity={0.92}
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
                fill={`url(#grad-${hex.terrain})`}
                stroke={isRolledMatch ? '#fde047' : isRobberTarget ? '#ef4444' : hex.terrain === 'water' ? 'rgba(255,255,255,0.12)' : '#e7d9b8'}
                strokeWidth={isRolledMatch ? 4.5 : isRobberTarget ? 3.5 : hex.terrain === 'water' ? 1.2 : 2.6}
                strokeLinejoin="round"
                className={isRolledMatch ? 'hex-pulse' : undefined}
              />

              <TerrainArt terrain={hex.terrain} x={x} y={y} />

              {/* Classic Colonist ivory number token */}
              {hex.number && (
                <g filter="url(#chipShadow)" style={{ pointerEvents: 'none' }}>
                  <circle
                    cx={x}
                    cy={y + 12}
                    r={16.5}
                    fill="#f8f1e1"
                    stroke={isHot ? '#c0392b' : '#b8a27a'}
                    strokeWidth={isHot ? 2 : 1.5}
                  />
                  <text
                    x={x}
                    y={y + 11.5}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={isHot ? 15.5 : 14}
                    fontWeight={900}
                    fill={isHot ? '#c0392b' : '#1e293b'}
                    style={{ userSelect: 'none' }}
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

              {/* Classic wooden Robber pawn */}
              {hex.hasRobber && (
                <g transform={`translate(${x + 21}, ${y - 6})`} filter="url(#chipShadow)" style={{ pointerEvents: 'none' }}>
                  <path d="M-8,12 C-8,3 -4,0 -4,0 C-7,-3 -6,-9 0,-9 C6,-9 7,-3 4,0 C4,0 8,3 8,12 Z" fill="#1e293b" stroke="#f5b942" strokeWidth="1.6" />
                </g>
              )}

              {/* Pirate pawn */}
              {hex.hasPirate && (
                <g transform={`translate(${x}, ${y})`} filter="url(#chipShadow)" style={{ pointerEvents: 'none' }}>
                  <path d="M-12,5 h24 l-4,7 h-16 Z" fill="#5c381f" stroke="#1e293b" strokeWidth="1.3" />
                  <line x1="0" y1="5" x2="0" y2="-11" stroke="#1e293b" strokeWidth="2" />
                  <polygon points="0,-10 11,-4 0,1" fill="#111827" stroke="#ef4444" strokeWidth="1" />
                </g>
              )}
            </g>
          );
        })}

        {/* 2. Port piers & badges */}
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
              <line x1={p1.x} y1={p1.y} x2={mx} y2={my} stroke="#8c5a30" strokeWidth="4" />
              <line x1={p2.x} y1={p2.y} x2={mx} y2={my} stroke="#8c5a30" strokeWidth="4" />
              <circle cx={mx} cy={my} r={14} fill={portBg[port.type] ?? '#f8fafc'} stroke="#f8f1e1" strokeWidth="2" />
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

        {/* 3. Roads, Ships & placement highlights */}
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

          return (
            <g
              key={edge.id}
              data-interactive={showCandidate ? 'true' : undefined}
              onClick={() => showCandidate && onEdgeClick(edge.id, wantShip)}
              style={{ cursor: showCandidate ? 'pointer' : 'inherit' }}
            >
              {edge.road ? (
                <>
                  <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#0f172a" strokeWidth={11} strokeLinecap="round" />
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={playerColorMap[edge.road.ownerId] ?? '#fff'}
                    strokeWidth={6.5}
                    strokeLinecap="round"
                    strokeDasharray={edge.road.type === 'ship' ? '6 5' : undefined}
                  />
                </>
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

        {/* 4. Settlements, Cities, Knights & placement rings */}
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
              filter="url(#chipShadow)"
              data-interactive={isInteractive ? 'true' : undefined}
              onClick={() => isInteractive && onVertexClick(v.id)}
              style={{ cursor: isInteractive ? 'pointer' : 'inherit' }}
            >
              {isInteractive && !v.building && (
                <circle r={10.5} fill="rgba(253, 224, 71, 0.45)" stroke="#fef08a" strokeWidth={2.8} className="hex-pulse" />
              )}

              {v.building?.type === 'settlement' && (
                <polygon
                  points="0,-12 11,-3 11,10 -11,10 -11,-3"
                  fill={playerColorMap[v.building.ownerId] ?? '#fff'}
                  stroke={canUpgradeCity ? '#fde047' : '#0f172a'}
                  strokeWidth={canUpgradeCity ? 3.5 : 2.4}
                  strokeLinejoin="round"
                />
              )}

              {v.building?.type === 'city' && (
                <g>
                  <polygon
                    points="-13,11 -13,-4 -5,-13 3,-4 13,-4 13,11"
                    fill={playerColorMap[v.building.ownerId] ?? '#fff'}
                    stroke={v.building.isMetropolis ? '#fde047' : '#0f172a'}
                    strokeWidth={v.building.isMetropolis ? 3.5 : 2.4}
                    strokeLinejoin="round"
                  />
                  {v.building.isMetropolis && (
                    <polygon points="-7,-14 -4,-19 0,-15 4,-19 7,-14" fill="#fbbf24" stroke="#78350f" strokeWidth="1" />
                  )}
                </g>
              )}

              {v.knight && (
                <g>
                  <circle
                    r={9.5}
                    fill={playerColorMap[v.knight.ownerId] ?? '#fff'}
                    stroke={v.knight.active ? '#fde047' : '#0f172a'}
                    strokeWidth={2.5}
                  />
                  <text x={0} y={3.5} textAnchor="middle" fontSize={10} fontWeight={900} fill="#0f172a">
                    {v.knight.level}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
