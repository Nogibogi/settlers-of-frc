import React, { useEffect, useMemo, useRef, useState } from 'react';
import { axialToPixel, vertexIntToPixel, type GameState, type Port } from '@settlers-frc/shared';
import { ResourceShape } from './ResourceIcon';

/** What the player may click right now. */
export interface Targets {
  vertices?: string[];
  edges?: string[];
  hexes?: string[];
  ship?: boolean;
}

interface HexBoardProps {
  state: GameState;
  targets: Targets;
  onVertex: (id: string) => void;
  onEdge: (id: string) => void;
  onHex: (id: string) => void;
}

const S = 54;
const pipCount = (n: number) => 6 - Math.abs(7 - n);
const TEXTURED = ['wood', 'brick', 'sheep', 'wheat', 'ore', 'desert', 'gold'];

export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.min(255, Math.max(0, v + amount));
  return `#${((1 << 24) + (c(n >> 16) << 16) + (c((n >> 8) & 255) << 8) + c(n & 255)).toString(16).slice(1)}`;
}

export const Settlement: React.FC<{ color: string }> = ({ color }) => (
  <g stroke="#2b1a0e" strokeWidth="1.6" strokeLinejoin="round">
    <ellipse cx="1" cy="11" rx="15" ry="5" fill="#0006" stroke="none" />
    <path d="M-10 -1 L-1 -10 L8 -1 V11 H-10 Z" fill={color} />
    <path d="M8 -1 L13 -5 V7 L8 11 Z" fill={shade(color, -55)} />
    <path d="M-1 -10 L4 -14 L13 -5 L8 -1 Z" fill={shade(color, -25)} />
    <path d="M-12 0 L-1 -11 L10 0" fill="none" stroke={shade(color, 65)} />
    <path d="M-4 11 V4 H2 V11" fill="#2b1a0e" />
  </g>
);

export const City: React.FC<{ color: string; metropolis?: string; wall?: boolean }> = ({ color, metropolis, wall }) => (
  <g stroke="#2b1a0e" strokeWidth="1.6" strokeLinejoin="round">
    <ellipse cx="1" cy="12" rx="20" ry="7" fill="#0006" stroke="none" />
    {wall && <ellipse cx="0" cy="9" rx="20" ry="9" fill="#b9a68a" />}
    <path d="M-15 -8 L-8 -17 L-1 -8 V11 H-15 Z" fill={color} />
    <path d="M-1 -1 H14 V11 H-1 Z" fill={color} />
    <path d="M-1 -1 L4 -6 H18 L14 -1 Z" fill={shade(color, 55)} />
    <path d="M14 -1 L18 -6 V7 L14 11 Z" fill={shade(color, -55)} />
    <path d="M-15 -8 L-8 -17 L-1 -8" fill={shade(color, -30)} />
    <path d="M-11 -4 v4 M-5 -4 v4 M3 3 v4 M9 3 v4" stroke="#fff6d8" strokeWidth="2.4" />
    {wall && <path d="M-20 9 a20 9 0 0 0 40 0 v5 a20 9 0 0 1 -40 0 Z" fill="#9c896d" />}
    {metropolis && (
      <path d="M-15 -19 L-13 -29 L-8 -23 L-4 -30 L0 -23 L5 -29 L4 -19 Z" fill="#ffd447" />
    )}
  </g>
);

export const Knight: React.FC<{ color: string; level: number; active: boolean }> = ({ color, level, active }) => (
  <g stroke="#2b1a0e" strokeWidth="1.6" strokeLinejoin="round" opacity={active ? 1 : 0.85}>
    <ellipse cx="0" cy="13" rx="12" ry="4.5" fill="#0006" stroke="none" />
    {active && <circle r="16" fill="none" stroke="#ffd447" strokeWidth="3" className="glow" />}
    <path d="M-11 -10 H11 V1 C11 8 5 12 0 14 C-5 12 -11 8 -11 1 Z" fill={active ? color : shade(color, -60)} />
    <path d="M-6 -10 C-6 -19 6 -19 6 -10 Z" fill="#cfd8e3" />
    {Array.from({ length: level }, (_, i) => (
      <circle key={i} cx={(i - (level - 1) / 2) * 6.4} cy="1" r="2.5" fill="#fff6d8" />
    ))}
  </g>
);

const Harbor: React.FC<{ state: GameState; port: Port }> = ({ state, port }) => {
  const [a, b] = port.vertexIds.map((id) => vertexIntToPixel(state.vertices[id].vx, state.vertices[id].vy, S));
  const edge = state.edges[port.edgeId];
  const landId = edge.hexIds.find((h) => !['water', 'fog'].includes(state.hexes[h].terrain)) ?? edge.hexIds[0];
  const c = axialToPixel(state.hexes[landId].q, state.hexes[landId].r, S);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const d = Math.hypot(mx - c.x, my - c.y) || 1;
  const x = mx + ((mx - c.x) / d) * 27;
  const y = my + ((my - c.y) / d) * 27;
  return (
    <g style={{ pointerEvents: 'none' }}>
      {[a, b].map((p, i) => (
        <g key={i}>
          <line x1={p.x} y1={p.y} x2={x} y2={y} stroke="#4a2c14" strokeWidth="7" strokeLinecap="round" />
          <line x1={p.x} y1={p.y} x2={x} y2={y} stroke="#c08a4e" strokeWidth="4" strokeDasharray="3 2.5" />
        </g>
      ))}
      <g transform={`translate(${x} ${y})`}>
        <circle r="18" cy="2.5" fill="#0005" />
        <circle r="18" fill="#fbf0d3" stroke="#6b4321" strokeWidth="2.6" />
        {port.type === 'any' ? (
          <text y="-1" textAnchor="middle" fontSize="15" fontWeight="900" fill="#6b4321">?</text>
        ) : (
          <g transform="translate(-10 -15) scale(.84)">
            <ResourceShape type={port.type} />
          </g>
        )}
        <text y="13" textAnchor="middle" fontSize="10" fontWeight="900" fill="#3a2410">{port.ratio}:1</text>
      </g>
    </g>
  );
};

export const HexBoard: React.FC<HexBoardProps> = ({ state, targets, onVertex, onEdge, onHex }) => {
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const hexes = Object.values(state.hexes);
  const colors = Object.fromEntries(state.players.map((p) => [p.id, p.color]));
  const vPos = (id: string) => vertexIntToPixel(state.vertices[id].vx, state.vertices[id].vy, S);
  const outline = (ids: string[]) => ids.map((id) => { const p = vPos(id); return `${p.x},${p.y}`; }).join(' ');

  const box = useMemo(() => {
    const pts = hexes.filter((h) => h.terrain !== 'water').map((h) => axialToPixel(h.q, h.r, S));
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const pad = S * 2.1;
    const x = Math.min(...xs) - pad;
    const y = Math.min(...ys) - pad;
    return `${x} ${y} ${Math.max(...xs) + pad - x} ${Math.max(...ys) + pad - y}`;
  }, [state.ports]);

  // Flash the producing tiles for a moment after each roll.
  const [rolled, setRolled] = useState<number | null>(null);
  const rollKey = state.dice ? `${state.turnNumber}-${state.dice.d1}-${state.dice.d2}` : '';
  useEffect(() => {
    if (!state.dice) return;
    setRolled(state.dice.total);
    const id = setTimeout(() => setRolled(null), 2600);
    return () => clearTimeout(id);
  }, [rollKey]);

  const zoomBy = (f: number) => setView((v) => ({ ...v, zoom: Math.max(0.6, Math.min(2.6, v.zoom * f)) }));
  const robber = hexes.find((h) => h.hasRobber);
  const pirate = hexes.find((h) => h.hasPirate);
  const rp = robber && axialToPixel(robber.q, robber.r, S);
  const pp = pirate && axialToPixel(pirate.q, pirate.r, S);

  return (
    <div
      className="board-pan"
      onWheel={(e) => zoomBy(e.deltaY < 0 ? 1.1 : 0.91)}
      onPointerDown={(e) => {
        if (!(e.target as Element).closest('.target, button')) drag.current = { x: e.clientX, y: e.clientY, px: view.x, py: view.y };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d) setView((v) => ({ ...v, x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y }));
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerLeave={() => (drag.current = null)}
    >
      <div className="zoom-buttons">
        <button aria-label="Zoom in" onClick={() => zoomBy(1.2)}>+</button>
        <button aria-label="Reset view" onClick={() => setView({ zoom: 1, x: 0, y: 0 })}>⟲</button>
        <button aria-label="Zoom out" onClick={() => zoomBy(0.83)}>−</button>
      </div>

      <svg className="board-svg" viewBox={box} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
        <defs>
          {TEXTURED.map((t) => (
            <pattern key={t} id={`tex-${t}`} width="1" height="1" patternContentUnits="objectBoundingBox">
              <image href={`/assets/tile-${t}.jpg`} width="1" height="1" preserveAspectRatio="xMidYMid slice" />
            </pattern>
          ))}
          <radialGradient id="bevel" r="60%">
            <stop offset="62%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity=".34" />
          </radialGradient>
        </defs>

        {/* shallows, then beach, under all the land */}
        {[
          { key: 'shallow', color: '#63d3dd', width: 44, opacity: 0.45 },
          { key: 'surf', color: '#e9fbff', width: 24, opacity: 0.75 },
          { key: 'sand', color: '#efd9a0', width: 15, opacity: 1 },
        ].map((ring) => (
          <g key={ring.key} opacity={ring.opacity} fill={ring.color} stroke={ring.color} strokeWidth={ring.width} strokeLinejoin="round">
            {hexes.filter((h) => h.terrain !== 'water').map((h) => (
              <polygon key={h.id} points={outline(h.vertexIds)} />
            ))}
          </g>
        ))}

        {hexes.map((h) => {
          const { x, y } = axialToPixel(h.q, h.r, S);
          const water = h.terrain === 'water';
          const target = targets.hexes?.includes(h.id);
          const hot = h.number === 6 || h.number === 8;
          const lit = rolled !== null && h.number === rolled && !h.hasRobber;
          return (
            <g key={h.id} className={target ? 'target' : undefined} onClick={() => target && onHex(h.id)}>
              <polygon
                points={outline(h.vertexIds)}
                fill={water ? 'transparent' : h.terrain === 'fog' ? '#8fa3b8' : `url(#tex-${h.terrain})`}
                stroke={water ? '#ffffff22' : '#f3e2b3'}
                strokeWidth={water ? 1 : 3}
                strokeLinejoin="round"
              />
              {!water && <polygon points={outline(h.vertexIds)} fill="url(#bevel)" />}
              {h.terrain === 'fog' && <text x={x} y={y + 14} textAnchor="middle" fontSize="40" fontWeight="900" fill="#fff">?</text>}
              {lit && <polygon points={outline(h.vertexIds)} className="rolled" />}
              {h.number !== null && (
                <g transform={`translate(${x} ${y + 6})`}>
                  <g className={lit ? 'token-bounce' : undefined}>
                    <circle r="19" cy="3" fill="#0006" />
                    <circle r="19" fill="#c9a870" />
                    <circle r="17" cy="-1" fill="#fff6dc" />
                    <text y="3" textAnchor="middle" fontSize={hot ? 21 : 18} fontWeight="900" fill={hot ? '#cc2b1d' : '#3a2410'}>
                      {h.number}
                    </text>
                    {Array.from({ length: pipCount(h.number) }, (_, i) => (
                      <circle key={i} cx={(i - (pipCount(h.number!) - 1) / 2) * 4.4} cy="10" r="1.7" fill={hot ? '#cc2b1d' : '#3a2410'} />
                    ))}
                  </g>
                </g>
              )}
              {target && <polygon points={outline(h.vertexIds)} className="hex-target" />}
            </g>
          );
        })}

        {state.ports.map((port) => (
          <Harbor key={port.id} state={state} port={port} />
        ))}

        {Object.values(state.edges).map((e) => {
          const a = vPos(e.v1);
          const b = vPos(e.v2);
          const target = targets.edges?.includes(e.id);
          if (!e.road && !target) return null;
          const line = { x1: a.x + (b.x - a.x) * 0.14, y1: a.y + (b.y - a.y) * 0.14, x2: a.x + (b.x - a.x) * 0.86, y2: a.y + (b.y - a.y) * 0.86 };
          const color = e.road ? colors[e.road.ownerId] : '#fff';
          return (
            <g key={e.id} className={target ? 'target' : undefined} onClick={() => target && onEdge(e.id)}>
              {e.road?.type === 'road' && (
                <g className="grow" strokeLinecap="round">
                  <line {...line} stroke="#2b1a0e" strokeWidth="11.5" />
                  <line {...line} stroke={color} strokeWidth="7.5" />
                  <line {...line} stroke="#ffffff66" strokeWidth="2" />
                </g>
              )}
              {e.road?.type === 'ship' && (
                <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2})`}>
                  <g className="ship-bob" stroke="#2b1a0e" strokeWidth="1.6" strokeLinejoin="round">
                    <path d="M-17 2 H17 L10 12 H-10 Z" fill={color} />
                    <path d="M0 2 V-19" />
                    <path d="M2 -18 C14 -12 14 -6 2 -2 Z" fill="#fff6dc" />
                    <path d="M-2 -15 L-11 -3 H-2 Z" fill={shade(color, 60)} />
                  </g>
                </g>
              )}
              {target && !e.road && (
                <>
                  <line {...line} stroke="transparent" strokeWidth="24" />
                  <line {...line} className={`edge-target ${targets.ship ? 'sea' : ''}`} />
                </>
              )}
              {target && e.road && <line {...line} className="edge-target sea" />}
            </g>
          );
        })}

        {Object.values(state.vertices).map((v) => {
          const target = targets.vertices?.includes(v.id);
          if (!v.building && !v.knight && !target) return null;
          const p = vPos(v.id);
          return (
            <g key={v.id} transform={`translate(${p.x} ${p.y})`} className={target ? 'target' : undefined} onClick={() => target && onVertex(v.id)}>
              {target && <circle r="17" className="spot-target" />}
              {v.building && (
                <g className="drop" key={v.building.type}>
                  {v.building.type === 'city' ? (
                    <City color={colors[v.building.ownerId]} metropolis={v.building.isMetropolis} wall={v.building.wall} />
                  ) : (
                    <Settlement color={colors[v.building.ownerId]} />
                  )}
                </g>
              )}
              {v.knight && (
                <g className="drop">
                  <Knight color={colors[v.knight.ownerId]} level={v.knight.level} active={v.knight.active} />
                </g>
              )}
            </g>
          );
        })}

        {state.merchant && (() => {
          const h = state.hexes[state.merchant.hexId];
          const m = axialToPixel(h.q, h.r, S);
          return (
            <g className="drop" transform={`translate(${m.x - 25} ${m.y - 6})`} style={{ pointerEvents: 'none' }}>
              <ellipse cy="14" rx="11" ry="4" fill="#0007" />
              <path d="M-9 14 L-5 -3 H5 L9 14 Z" fill={colors[state.merchant.ownerId]} stroke="#2b1a0e" strokeWidth="1.8" />
              <circle cy="-9" r="7" fill="#ffd447" stroke="#2b1a0e" strokeWidth="1.8" />
              <text y="-5.5" textAnchor="middle" fontSize="10" fontWeight="900" fill="#2b1a0e">2:1</text>
            </g>
          );
        })()}

        {rp && (
          <g className="pawn-glide" style={{ transform: `translate(${rp.x + 24}px, ${rp.y - 8}px)`, pointerEvents: 'none' }}>
            <g className="pawn-hop" key={robber!.id}>
              <ellipse cy="15" rx="13" ry="5" fill="#0007" />
              <path d="M-11 15 C-11 3 -6 1 -5 -2 C-11 -6 -9 -18 0 -18 C9 -18 11 -6 5 -2 C6 1 11 3 11 15 Z" fill="#2d2a32" stroke="#f3c65a" strokeWidth="2" />
              <path d="M-5 -12 q2 -3 5 -3" stroke="#fff8" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            </g>
          </g>
        )}
        {pp && (
          <g className="pawn-glide" style={{ transform: `translate(${pp.x}px, ${pp.y}px)`, pointerEvents: 'none' }}>
            <g className="ship-bob" stroke="#140d08" strokeWidth="2" strokeLinejoin="round">
              <path d="M-22 4 H22 L13 17 H-13 Z" fill="#4a2c14" />
              <path d="M0 4 V-26" />
              <path d="M2 -24 C20 -18 20 -6 2 -2 Z" fill="#1d1b22" />
              <circle cx="9" cy="-13" r="3.4" fill="#fff" stroke="none" />
            </g>
          </g>
        )}
      </svg>
    </div>
  );
};
