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

const TERRAIN_FILL: Record<TileTerrain, string> = {
  wood: '#2d5a42',
  brick: '#9c4a38',
  sheep: '#5d8c42',
  wheat: '#c99d3b',
  ore: '#586578',
  desert: '#b8a37e',
  gold: '#d4a62c',
  water: '#16314f',
  fog: '#29384d',
};

// Clear geometric/emoji glyphs for colorblind accessibility
const TERRAIN_GLYPH: Record<TileTerrain, string> = {
  wood: '🌲',
  brick: '🧱',
  sheep: '🐑',
  wheat: '🌾',
  ore: '⛰️',
  desert: '🏜️',
  gold: '🪙',
  water: '〰',
  fog: '☁️',
};

function pipDots(num: number): string {
  const count = 6 - Math.abs(7 - num);
  return '•'.repeat(Math.max(1, count));
}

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

  // Compute bounding box for automatic centering
  const viewBox = useMemo(() => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const h of hexList) {
      const { x, y } = axialToPixel(h.q, h.r, HEX_SIZE);
      minX = Math.min(minX, x - HEX_SIZE * 1.4);
      maxX = Math.max(maxX, x + HEX_SIZE * 1.4);
      minY = Math.min(minY, y - HEX_SIZE * 1.4);
      maxY = Math.max(maxY, y + HEX_SIZE * 1.4);
    }
    return {
      x: minX,
      y: minY,
      w: Math.max(400, maxX - minX),
      h: Math.max(400, maxY - minY),
    };
  }, [hexList]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setZoom((z) => Math.max(0.55, Math.min(2.2, z * factor)));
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
      style={{ position: 'relative', width: '100%', height: '100%', touchAction: 'none', cursor: dragRef.current.active ? 'grabbing' : 'grab' }}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Zoom controls */}
      <div style={{ position: 'absolute', bottom: 12, insetInlineStart: 12, zIndex: 12, display: 'flex', gap: 6 }}>
        <button className="pill-btn" onClick={() => setZoom((z) => Math.min(2.2, z + 0.15))}>+</button>
        <button className="pill-btn" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>⟲</button>
        <button className="pill-btn" onClick={() => setZoom((z) => Math.max(0.55, z - 0.15))}>−</button>
      </div>

      <svg
        width="100%"
        height="100%"
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
          transition: dragRef.current.active ? 'none' : 'transform 0.15s ease-out',
        }}
      >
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
                fill={TERRAIN_FILL[hex.terrain]}
                stroke={isRolledMatch ? '#F5B942' : isRobberTarget ? '#ef4444' : '#0f1623'}
                strokeWidth={isRolledMatch ? 4 : isRobberTarget ? 2.8 : 2.5}
                className={isRolledMatch ? 'hex-pulse' : undefined}
              />
              {/* Terrain symbol (colorblind accessibility) */}
              <text
                x={x}
                y={hex.number ? y - 16 : y + 5}
                textAnchor="middle"
                fontSize={hex.terrain === 'water' ? 14 : 18}
                opacity={hex.terrain === 'water' ? 0.35 : 0.92}
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {TERRAIN_GLYPH[hex.terrain]}
              </text>

              {/* Number token */}
              {hex.number && (
                <g style={{ pointerEvents: 'none' }}>
                  <circle
                    cx={x}
                    cy={y + 11}
                    r={16.5}
                    fill="#f3e9d2"
                    stroke={isHot ? '#b91c1c' : '#334155'}
                    strokeWidth={isHot ? 2.2 : 1.5}
                  />
                  <text
                    x={x}
                    y={y + 13}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={14}
                    fontWeight={800}
                    fill={isHot ? '#b91c1c' : '#1e293b'}
                    style={{ userSelect: 'none' }}
                  >
                    {hex.number}
                  </text>
                  <text
                    x={x}
                    y={y + 23}
                    textAnchor="middle"
                    fontSize={7.5}
                    fill={isHot ? '#b91c1c' : '#475569'}
                    style={{ userSelect: 'none' }}
                  >
                    {pipDots(hex.number)}
                  </text>
                </g>
              )}

              {/* Robber */}
              {hex.hasRobber && (
                <g transform={`translate(${x + 19}, ${y - 6})`} style={{ pointerEvents: 'none' }}>
                  <circle cx={0} cy={0} r={11} fill="#111827" stroke="#f5b942" strokeWidth={2} />
                  <text x={0} y={4} textAnchor="middle" fontSize={12}>🥷</text>
                </g>
              )}

              {/* Pirate (Seafarers) */}
              {hex.hasPirate && (
                <g transform={`translate(${x}, ${y})`} style={{ pointerEvents: 'none' }}>
                  <circle cx={0} cy={0} r={12} fill="#1e1b4b" stroke="#ef4444" strokeWidth={2} />
                  <text x={0} y={4} textAnchor="middle" fontSize={12}>🏴‍☠️</text>
                </g>
              )}
            </g>
          );
        })}

        {/* 2. Port badges */}
        {state.ports.map((port) => {
          const v1 = state.vertices[port.vertexIds[0]];
          const v2 = state.vertices[port.vertexIds[1]];
          if (!v1 || !v2) return null;
          const p1 = vertexIntToPixel(v1.vx, v1.vy, HEX_SIZE);
          const p2 = vertexIntToPixel(v2.vx, v2.vy, HEX_SIZE);
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2;
          return (
            <g key={port.id} style={{ pointerEvents: 'none' }}>
              <rect
                x={mx - 19}
                y={my - 10}
                width={38}
                height={20}
                rx={10}
                fill="#0f1623"
                stroke="#f5b942"
                strokeWidth={1.3}
              />
              <text
                x={mx}
                y={my + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={10}
                fontWeight={700}
                fill="#f8fafc"
              >
                {port.ratio}:1 {port.type === 'any' ? '?' : TERRAIN_GLYPH[port.type]}
              </text>
            </g>
          );
        })}

        {/* 3. Edges (roads, ships & placement previews) */}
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
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="#0f1623"
                    strokeWidth={10}
                    strokeLinecap="round"
                  />
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={playerColorMap[edge.road.ownerId] ?? '#fff'}
                    strokeWidth={6}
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
                  stroke={wantShip ? '#38bdf8' : '#f5b942'}
                  strokeWidth={8}
                  strokeLinecap="round"
                  opacity={0.75}
                  className="hex-pulse"
                />
              )}
            </g>
          );
        })}

        {/* 4. Vertices (settlements, cities, knights & placement previews) */}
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
                <circle
                  r={10}
                  fill="rgba(245, 185, 66, 0.35)"
                  stroke="#f5b942"
                  strokeWidth={2.5}
                  className="hex-pulse"
                />
              )}

              {v.building && v.building.type === 'settlement' && (
                <g>
                  <polygon
                    points="0,-11 10,-3 10,9 -10,9 -10,-3"
                    fill={playerColorMap[v.building.ownerId] ?? '#fff'}
                    stroke={canUpgradeCity ? '#f5b942' : '#0f1623'}
                    strokeWidth={canUpgradeCity ? 3.5 : 2}
                  />
                </g>
              )}

              {v.building && v.building.type === 'city' && (
                <g>
                  <polygon
                    points="-12,10 -12,-4 -4,-12 4,-4 12,-4 12,10"
                    fill={playerColorMap[v.building.ownerId] ?? '#fff'}
                    stroke={v.building.isMetropolis ? '#f5b942' : '#0f1623'}
                    strokeWidth={v.building.isMetropolis ? 3.2 : 2.2}
                  />
                  {v.building.isMetropolis && (
                    <text x={0} y={-14} textAnchor="middle" fontSize={11}>👑</text>
                  )}
                </g>
              )}

              {v.knight && (
                <g>
                  <circle
                    r={9}
                    fill={playerColorMap[v.knight.ownerId] ?? '#fff'}
                    stroke={v.knight.active ? '#f5b942' : '#0f1623'}
                    strokeWidth={2.5}
                  />
                  <text x={0} y={3.5} textAnchor="middle" fontSize={10} fontWeight={800} fill="#0f1623">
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
