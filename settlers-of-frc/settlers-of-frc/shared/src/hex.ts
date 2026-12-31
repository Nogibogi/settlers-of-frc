/**
 * Exact integer axial & corner geometry for pointy-top hex grids.
 * Using doubled-grid integer coordinates guarantees zero floating-point
 * collisions when merging shared vertices and edges across neighbor hexes.
 */

export interface AxialCoord {
  q: number;
  r: number;
}

export const HEX_DIRS: AxialCoord[] = [
  { q: 1, r: 0 },   // E
  { q: 1, r: -1 },  // NE
  { q: 0, r: -1 },  // NW
  { q: -1, r: 0 },  // W
  { q: -1, r: 1 },  // SW
  { q: 0, r: 1 },   // SE
];

// Pointy-top hex corners relative to center (cx = 2q + r, cy = 3r)
// Angles: 30, 90, 150, 210, 270, 330 degrees
export const CORNER_OFFSETS: ReadonlyArray<[number, number]> = [
  [1, 1],
  [0, 2],
  [-1, 1],
  [-1, -1],
  [0, -2],
  [1, -1],
];

export function hexKey(q: number, r: number): string {
  return `${q},${r}`;
}

export function vertexKey(vx: number, vy: number): string {
  return `v:${vx},${vy}`;
}

export function edgeKey(v1: string, v2: string): string {
  return v1 < v2 ? `e:${v1}|${v2}` : `e:${v2}|${v1}`;
}

export function hexCornersInt(q: number, r: number): Array<[number, number]> {
  const cx = 2 * q + r;
  const cy = 3 * r;
  return CORNER_OFFSETS.map(([dx, dy]) => [cx + dx, cy + dy]);
}

export function axialToPixel(q: number, r: number, size: number): { x: number; y: number } {
  const x = size * Math.sqrt(3) * (q + r / 2);
  const y = size * (3 / 2) * r;
  return { x, y };
}

export function vertexIntToPixel(vx: number, vy: number, size: number): { x: number; y: number } {
  return {
    x: vx * (Math.sqrt(3) / 2) * size,
    y: vy * 0.5 * size,
  };
}

export function generateHexRadius(radius: number): AxialCoord[] {
  const coords: AxialCoord[] = [];
  for (let q = -radius; q <= radius; q++) {
    const r1 = Math.max(-radius, -q - radius);
    const r2 = Math.min(radius, -q + radius);
    for (let r = r1; r <= r2; r++) {
      coords.push({ q, r });
    }
  }
  return coords;
}

export function hexDistance(a: AxialCoord, b: AxialCoord): number {
  return (
    Math.abs(a.q - b.q) +
    Math.abs(a.q + a.r - b.q - b.r) +
    Math.abs(a.r - b.r)
  ) / 2;
}

export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
