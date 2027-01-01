import {
  createSeededRng,
  edgeKey,
  generateHexRadius,
  hexCornersInt,
  hexKey,
  shuffle,
  vertexKey,
} from './hex.js';
import type {
  DevCardType,
  Edge,
  GameConfig,
  GameMode,
  HexTile,
  MapDefinition,
  Port,
  PortType,
  TileTerrain,
  Vertex,
} from './types.js';

export interface GeneratedBoard {
  hexes: Record<string, HexTile>;
  vertices: Record<string, Vertex>;
  edges: Record<string, Edge>;
  ports: Port[];
}

export const MAP_CATALOG: Record<GameMode, MapDefinition[]> = {
  base: [
    { id: 'base_classic', mode: 'base', nameHe: 'מגרש האימונים', nameEn: 'Practice Field', icon: '🤖', radius: 2, shape: 'classic' },
    { id: 'base_gold_rush', mode: 'base', nameHe: 'מרוץ הספונסרים', nameEn: 'Sponsor Rush', icon: '💰', radius: 2, shape: 'gold_rush', extraGold: 3 },
    { id: 'base_volcano', mode: 'base', nameHe: 'טבעת המנועים', nameEn: 'Motor Ring', icon: '⚙️', radius: 2, shape: 'volcano', extraGold: 1 },
    { id: 'base_lakes', mode: 'base', nameHe: 'בור ההילוכים', nameEn: 'Gearbox Core', icon: '🔩', radius: 2, shape: 'lake' },
    { id: 'base_diamond', mode: 'base', nameHe: 'שלדת היהלום', nameEn: 'Diamond Chassis', icon: '🛠️', radius: 3, shape: 'diamond', extraGold: 1 },
    { id: 'base_twin', mode: 'base', nameHe: 'שתי הבריתות', nameEn: 'Two Alliances', icon: '🔴', radius: 3, shape: 'twin' },
    { id: 'base_oasis', mode: 'base', nameHe: 'תחנת הטעינה', nameEn: 'Charging Station', icon: '🔋', radius: 2, shape: 'oasis', extraGold: 2 },
  ],
  expansion: [
    { id: 'exp_classic', mode: 'expansion', nameHe: 'אליפות מחוזית', nameEn: 'District Championship', icon: '🏆', radius: 3, shape: 'classic' },
    { id: 'exp_mega_gold', mode: 'expansion', nameHe: 'מחסן החלקים הענק', nameEn: 'Giant Parts Vault', icon: '📦', radius: 3, shape: 'gold_rush', extraGold: 4 },
    { id: 'exp_great_lake', mode: 'expansion', nameHe: 'זירת המרכז', nameEn: 'Center Arena', icon: '🎯', radius: 3, shape: 'lake' },
    { id: 'exp_twin_continents', mode: 'expansion', nameHe: 'שני פיטים', nameEn: 'Twin Pits', icon: '🧰', radius: 3, shape: 'twin' },
    { id: 'exp_ring', mode: 'expansion', nameHe: 'מסלול אוטונומי', nameEn: 'Autonomous Loop', icon: '🛰️', radius: 3, shape: 'ring' },
    { id: 'exp_crossroads', mode: 'expansion', nameHe: 'צומת התקשורת', nameEn: 'CAN Crossroads', icon: '🔌', radius: 3, shape: 'crossroads', extraGold: 2 },
    { id: 'exp_frontier', mode: 'expansion', nameHe: 'אב טיפוס', nameEn: 'Prototype Zone', icon: '🧪', radius: 3, shape: 'frontier', extraGold: 2 },
  ],
  seafarers: [
    { id: 'sf_four_islands', mode: 'seafarers', nameHe: 'ארבע עמדות', nameEn: 'Four Stations', icon: '🕹️', radius: 4, shape: 'four_islands', extraGold: 2 },
    { id: 'sf_archipelago', mode: 'seafarers', nameHe: 'רשת חיישנים', nameEn: 'Sensor Grid', icon: '📡', radius: 4, shape: 'archipelago', extraGold: 3 },
    { id: 'sf_fog_islands', mode: 'seafarers', nameHe: 'מצב אוטונומי', nameEn: 'Autonomous Mode', icon: '👁️', radius: 4, shape: 'fog_islands', fogCount: 10, extraGold: 3 },
    { id: 'sf_gold_reef', mode: 'seafarers', nameHe: 'שרשרת האספקה', nameEn: 'Supply Chain', icon: '⛓️', radius: 4, shape: 'gold_reef', extraGold: 6 },
    { id: 'sf_twin_shores', mode: 'seafarers', nameHe: 'שישה רובוטים', nameEn: 'Six Robots', icon: '🦾', radius: 4, shape: 'twin', extraGold: 3 },
    { id: 'sf_atoll', mode: 'seafarers', nameHe: 'טבעת הגלגלים', nameEn: 'Wheel Ring', icon: '🛞', radius: 4, shape: 'atoll', extraGold: 3 },
    { id: 'sf_pirate_cove', mode: 'seafarers', nameHe: 'פינת ההגנה', nameEn: 'Defense Corner', icon: '🛡️', radius: 4, shape: 'pirate_cove', extraGold: 4, fogCount: 5 },
  ],
  cities_knights: [
    { id: 'ck_classic', mode: 'cities_knights', nameHe: 'עונה קלאסית', nameEn: 'Classic Season', icon: '📅', radius: 2, shape: 'classic' },
    { id: 'ck_highlands', mode: 'cities_knights', nameHe: 'מגדלי האלומיניום', nameEn: 'Aluminum Towers', icon: '🏗️', radius: 2, shape: 'volcano', extraGold: 1 },
    { id: 'ck_silk_road', mode: 'cities_knights', nameHe: 'קו ההרכבה', nameEn: 'Assembly Line', icon: '🏭', radius: 3, shape: 'crossroads', extraGold: 2 },
    { id: 'ck_citadel', mode: 'cities_knights', nameHe: 'מעוז הסדנה', nameEn: 'Workshop Fortress', icon: '🔧', radius: 3, shape: 'ring' },
    { id: 'ck_northern_wall', mode: 'cities_knights', nameHe: 'קיר הפוליקרבונט', nameEn: 'Polycarbonate Wall', icon: '🧱', radius: 3, shape: 'frontier' },
    { id: 'ck_golden_valley', mode: 'cities_knights', nameHe: 'עמק ההשראה', nameEn: 'Inspiration Valley', icon: '💡', radius: 2, shape: 'gold_rush', extraGold: 3 },
    { id: 'ck_twin_realms', mode: 'cities_knights', nameHe: 'שתי קבוצות', nameEn: 'Two Teams', icon: '🤝', radius: 3, shape: 'twin' },
  ],
  custom: [
    { id: 'cu_balanced_mix', mode: 'custom', nameHe: 'כיול מושלם', nameEn: 'Perfect Calibration', icon: '📐', radius: 3, shape: 'classic', extraGold: 2 },
    { id: 'cu_treasure_hunt', mode: 'custom', nameHe: 'ציד החלקים', nameEn: 'Parts Hunt', icon: '🔍', radius: 3, shape: 'gold_reef', extraGold: 5, fogCount: 5 },
    { id: 'cu_fog_world', mode: 'custom', nameHe: 'קוד לא ידוע', nameEn: 'Unknown Code', icon: '💻', radius: 3, shape: 'fog_islands', fogCount: 10, extraGold: 2 },
    { id: 'cu_super_ring', mode: 'custom', nameHe: 'טבעת-על', nameEn: 'Super Sprocket', icon: '⚙️', radius: 3, shape: 'ring', extraGold: 2 },
    { id: 'cu_archipelago_xl', mode: 'custom', nameHe: 'להקת רובוטים XL', nameEn: 'Robot Swarm XL', icon: '🐝', radius: 4, shape: 'archipelago', extraGold: 4, fogCount: 6 },
    { id: 'cu_volcanic_seas', mode: 'custom', nameHe: 'קצר חשמלי', nameEn: 'Short Circuit', icon: '⚡', radius: 3, shape: 'pirate_cove', extraGold: 3 },
    { id: 'cu_chaos_arena', mode: 'custom', nameHe: 'מקצה הגמר', nameEn: 'Finals Match', icon: '🔥', radius: 3, shape: 'crossroads', extraGold: 4, fogCount: 4 },
  ],
};

export function getMapsForMode(mode: GameMode): MapDefinition[] {
  return MAP_CATALOG[mode] ?? MAP_CATALOG.base;
}

export function getDefaultMapId(mode: GameMode): string {
  return getMapsForMode(mode)[0].id;
}

export function getMapDefinition(mode: GameMode, mapId?: string): MapDefinition {
  const list = getMapsForMode(mode);
  return list.find((m) => m.id === mapId) ?? list[0];
}

const BASE_TERRAINS: TileTerrain[] = [
  'wood', 'wood', 'wood', 'wood',
  'sheep', 'sheep', 'sheep', 'sheep',
  'wheat', 'wheat', 'wheat', 'wheat',
  'brick', 'brick', 'brick',
  'ore', 'ore', 'ore',
  'desert',
];

const BASE_NUMBERS: number[] = [
  2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12,
];

const EXPANSION_TERRAINS: TileTerrain[] = [
  ...BASE_TERRAINS,
  'wood', 'wood',
  'sheep', 'sheep',
  'wheat', 'wheat',
  'brick', 'brick',
  'ore', 'ore',
  'desert',
];

const EXPANSION_NUMBERS: number[] = [
  2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6,
  8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12,
];

const BASE_PORTS: PortType[] = [
  'any', 'any', 'any', 'any',
  'wood', 'brick', 'sheep', 'wheat', 'ore',
];

const EXPANSION_PORTS: PortType[] = [
  'any', 'any', 'any', 'any', 'any',
  'wood', 'brick', 'sheep', 'sheep', 'wheat', 'ore',
];

export const BASE_DEV_DECK: DevCardType[] = [
  ...Array<DevCardType>(14).fill('knight'),
  ...Array<DevCardType>(5).fill('victory_point'),
  ...Array<DevCardType>(2).fill('road_building'),
  ...Array<DevCardType>(2).fill('year_of_plenty'),
  ...Array<DevCardType>(2).fill('monopoly'),
];

export const EXPANSION_DEV_DECK: DevCardType[] = [
  ...BASE_DEV_DECK,
  ...Array<DevCardType>(6).fill('knight'),
  ...Array<DevCardType>(1).fill('road_building'),
  ...Array<DevCardType>(1).fill('year_of_plenty'),
  ...Array<DevCardType>(1).fill('monopoly'),
];

export function createBalancedDiceBag(rng: () => number): number[] {
  const bag: number[] = [];
  for (let d1 = 1; d1 <= 6; d1++) {
    for (let d2 = 1; d2 <= 6; d2++) {
      bag.push(d1 + d2);
    }
  }
  return shuffle(bag, rng);
}

export function createDevDeck(config: GameConfig, rng: () => number): DevCardType[] {
  const isLarge = config.mode === 'expansion' || config.maxPlayers >= 5;
  return shuffle(isLarge ? EXPANSION_DEV_DECK : BASE_DEV_DECK, rng);
}

function classifyHexRole(
  shape: MapDefinition['shape'],
  q: number,
  r: number,
  radius: number
): 'land' | 'water' | 'gold' | 'fog' | 'desert' {
  const s = -q - r;
  const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));

  switch (shape) {
    case 'classic':
      return dist <= radius ? 'land' : 'water';
    case 'gold_rush':
      if (dist === 0) return 'gold';
      if (dist === 1 && (q === 0 || r === 0)) return 'gold';
      return 'land';
    case 'volcano':
      if (dist === 0) return 'desert';
      return 'land';
    case 'lake':
      if (dist === 0) return 'water';
      if (radius >= 3 && dist === 1 && (q === 0 || r === 0)) return 'water';
      return 'land';
    case 'diamond':
      if (Math.abs(q) + Math.abs(r) <= 3 && dist <= 3) return 'land';
      return 'water';
    case 'twin':
      if (q === 0) return 'water';
      if (Math.abs(q) >= 1 && dist <= radius) return 'land';
      return 'water';
    case 'oasis':
      if (dist === 1 && Math.abs(q) === 1 && r === 0) return 'gold';
      if (dist === 0) return 'desert';
      if (dist === 1 && q === 0) return 'desert';
      return 'land';
    case 'ring':
      if (dist <= 1) return 'water';
      return 'land';
    case 'crossroads':
      if (Math.abs(q) <= 1 || Math.abs(r) <= 1 || Math.abs(s) <= 1) {
        if (dist === 0) return 'gold';
        return 'land';
      }
      return 'water';
    case 'frontier':
      if (r <= -2) return 'gold';
      if (r === 2 && Math.abs(q) <= 1) return 'water';
      return 'land';
    case 'four_islands': {
      // 4 distinct corner islands + tiny center gold isle separated by wide sea channels
      if (dist === 0) return 'gold';
      if (dist === 1) return 'water';
      if (q === 0 || r === 0 || s === 0) return 'water';
      if (dist >= 2 && dist <= radius) return 'land';
      return 'water';
    }
    case 'archipelago': {
      // 6+ distinct outer island clusters around a central sea
      if (dist === 0) return 'gold';
      if (dist === 1) return 'water';
      if (dist === 2 && (q === 0 || r === 0 || s === 0)) return 'land';
      if (dist === 3 && Math.abs(q - r) % 2 === 1) return 'land';
      if (dist === 4 && (q % 2 === 0 && r % 2 === 0)) return 'gold';
      return 'water';
    }
    case 'fog_islands': {
      // Two home islands separated by a sea of mysterious fog hexes
      if ((q === -2 && r >= 0 && r <= 2) || (q === -3 && r >= 1 && r <= 2)) return 'land';
      if ((q === 2 && r >= -2 && r <= 0) || (q === 3 && r >= -2 && r <= -1)) return 'land';
      if (Math.abs(q) <= 1 && dist <= 3 && (q + r) % 2 === 0) return 'fog';
      if (dist === 4 && (Math.abs(q) === 2 || Math.abs(r) === 2)) return 'gold';
      return 'water';
    }
    case 'gold_reef': {
      // Outer ring of gold treasure islets surrounding 3 inner islands
      if (dist === 0) return 'gold';
      if (dist === 1) return 'water';
      if (dist === 2 && (Math.abs(q) === 2 || Math.abs(r) === 2 || Math.abs(s) === 2) && (q === 0 || r === 0 || s === 0)) return 'land';
      if (dist === 3 && (q === 0 || r === 0 || s === 0)) return 'gold';
      if (dist === 4 && (q === -2 || q === 2) && (r === -2 || r === 2 || r === 0)) return 'gold';
      return 'water';
    }
    case 'atoll': {
      // Lagoon ring broken into 3 curving coral islands + outer fog islets
      if (dist <= 1) return 'water';
      if (dist === 2 && (q === 0 && r === 2 || q === 2 && r === -2 || q === -2 && r === 0)) return 'water';
      if (dist === 2) return 'land';
      if (dist === 3 && (q === 0 || r === 0 || s === 0)) return 'land';
      if (dist === 4 && (q === 0 || r === 0 || s === 0)) return 'gold';
      return 'water';
    }
    case 'pirate_cove': {
      // Horseshoe mainland + scattered outer pirate & fog islands
      if (q === 0 && r >= -2 && r <= 1) return 'water';
      if (dist <= 2 && !(q === 0 && r <= 1)) return 'land';
      if (dist === 3 && Math.abs(q + r) === 3) return 'land';
      if (dist === 4 && (q === -4 || q === 4 || r === -4 || r === 4) && (q + r) % 2 === 0) return 'fog';
      if (dist === 3 && q === 0 && r === 3) return 'gold';
      return 'water';
    }
    default:
      return 'land';
  }
}

export function generateBoard(config: GameConfig): GeneratedBoard {
  const seed = config.mapSeed ?? Math.floor(Math.random() * 1_000_000_000);
  const rng = createSeededRng(seed);

  const mapDef = getMapDefinition(config.mode, config.mapId);
  const isExpansion = config.mode === 'expansion' || config.maxPlayers >= 5;
  const effectiveRadius =
    mapDef.shape === 'classic' && isExpansion
      ? 3
      : mapDef.radius;

  const hexes: Record<string, HexTile> = {};
  const vertices: Record<string, Vertex> = {};
  const edges: Record<string, Edge> = {};

  const allCoords = generateHexRadius(effectiveRadius);

  const baseTerrainsPool: TileTerrain[] = isExpansion
    ? [...EXPANSION_TERRAINS]
    : [...BASE_TERRAINS];
  for (let i = 0; i < (mapDef.extraGold ?? 0); i++) {
    baseTerrainsPool.push('gold');
  }
  const terrainsPool = shuffle(baseTerrainsPool, rng);
  // Official number discs; larger maps draw from additional complete sets.
  const discSet = isExpansion ? EXPANSION_NUMBERS : BASE_NUMBERS;
  const numbersPool = [0, 1, 2, 3].flatMap(() => shuffle(discSet, rng));
  let tIdx = 0;
  let nIdx = 0;
  let robberPlaced = false;
  let piratePlaced = false;
  let fogBudget = mapDef.fogCount ?? 0;

  for (const { q, r } of allCoords) {
    // Classic 5-6p keeps the balanced 30-hex silhouette
    if (mapDef.shape === 'classic' && isExpansion) {
      // Official 5-6 player frame: rows of 3-4-5-6-5-4-3 hexes
      if (q === Math.min(3, 3 - r)) continue;
    }

    const role = classifyHexRole(mapDef.shape, q, r, effectiveRadius);
    let terrain: TileTerrain;
    let isFog = false;

    if (role === 'water') {
      terrain = 'water';
    } else if (role === 'gold') {
      terrain = 'gold';
    } else if (role === 'desert') {
      terrain = 'desert';
    } else if (role === 'fog' || (fogBudget > 0 && role === 'land' && Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) >= 2 && rng() < 0.25)) {
      terrain = 'fog';
      isFog = true;
      if (fogBudget > 0) fogBudget--;
    } else {
      terrain = terrainsPool[tIdx++ % terrainsPool.length];
    }

    // Island IDs for Seafarers discovery bonuses
    let islandId: number | undefined;
    if (terrain !== 'water') {
      if (mapDef.shape === 'four_islands') {
        islandId = q > 0 ? (r > 0 ? 1 : 2) : (r > 0 ? 3 : 4);
      } else if (mapDef.shape === 'twin') {
        islandId = q > 0 ? 1 : 2;
      } else {
        const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
        islandId = d <= 1 ? 1 : q >= 0 ? 2 : 3;
      }
    }

    let number: number | null = null;
    let hasRobber = false;
    let hasPirate = false;

    if (terrain !== 'water' && terrain !== 'desert' && terrain !== 'fog') {
      number = numbersPool[nIdx++ % numbersPool.length];
    }
    if (terrain === 'desert' && !robberPlaced) {
      hasRobber = true;
      robberPlaced = true;
    }
    if (terrain === 'water' && !piratePlaced && (config.enableSeafarers || config.mode === 'seafarers')) {
      hasPirate = true;
      piratePlaced = true;
    }

    const hId = hexKey(q, r);
    hexes[hId] = {
      id: hId,
      q,
      r,
      terrain,
      number,
      hasRobber,
      hasPirate,
      isFog,
      islandId,
      vertexIds: [],
      edgeIds: [],
    };
  }

  // Ensure a robber exists on a land/desert hex
  if (!robberPlaced) {
    const land = Object.values(hexes).find((h) => h.terrain === 'desert') ??
      Object.values(hexes).find((h) => h.terrain !== 'water' && h.terrain !== 'fog');
    if (land) land.hasRobber = true;
  }

  separateRedNumbers(hexes, rng);
  assignIslands(hexes);

  // Build vertices and edges with exact integer coordinates
  for (const hex of Object.values(hexes)) {
    const corners = hexCornersInt(hex.q, hex.r);
    const vIds = corners.map(([vx, vy]) => {
      const vId = vertexKey(vx, vy);
      if (!vertices[vId]) {
        vertices[vId] = {
          id: vId,
          vx,
          vy,
          hexIds: [],
          neighborVertexIds: [],
          edgeIds: [],
          building: null,
          knight: null,
          port: null,
        };
      }
      if (!vertices[vId].hexIds.includes(hex.id)) {
        vertices[vId].hexIds.push(hex.id);
      }
      return vId;
    });

    hex.vertexIds = vIds;

    for (let i = 0; i < 6; i++) {
      const v1 = vIds[i];
      const v2 = vIds[(i + 1) % 6];
      const eId = edgeKey(v1, v2);
      if (!edges[eId]) {
        edges[eId] = {
          id: eId,
          v1: v1 < v2 ? v1 : v2,
          v2: v1 < v2 ? v2 : v1,
          hexIds: [],
          isWaterEdge: false,
          isCoastEdge: false,
          road: null,
        };
      }
      if (!edges[eId].hexIds.includes(hex.id)) edges[eId].hexIds.push(hex.id);
      if (!hex.edgeIds.includes(eId)) hex.edgeIds.push(eId);

      if (!vertices[v1].edgeIds.includes(eId)) vertices[v1].edgeIds.push(eId);
      if (!vertices[v2].edgeIds.includes(eId)) vertices[v2].edgeIds.push(eId);
      if (!vertices[v1].neighborVertexIds.includes(v2)) vertices[v1].neighborVertexIds.push(v2);
      if (!vertices[v2].neighborVertexIds.includes(v1)) vertices[v2].neighborVertexIds.push(v1);
    }
  }

  classifyEdges(hexes, edges);

  // Place ports evenly along coastal edges
  const angle = (e: Edge) =>
    Math.atan2(vertices[e.v1].vy + vertices[e.v2].vy, (vertices[e.v1].vx + vertices[e.v2].vx) * Math.sqrt(3));
  const coastalEdges = Object.values(edges)
    .filter((e) => e.isCoastEdge && e.hexIds.some((h) => !['water', 'fog'].includes(hexes[h].terrain)))
    .sort((a, b) => angle(a) - angle(b));
  const portTypes = shuffle(isExpansion ? EXPANSION_PORTS : BASE_PORTS, rng);
  const ports: Port[] = [];
  const step = Math.max(1, coastalEdges.length / portTypes.length);
  const usedVertices = new Set<string>();

  // First pass spaces harbours evenly around the coast; the second fills any gaps left over.
  const candidates = [
    ...portTypes.map((_, i) => coastalEdges[Math.floor(i * step)]),
    ...coastalEdges,
  ];
  let pIdx = 0;
  for (const e of candidates) {
    if (pIdx >= portTypes.length) break;
    if (!e || usedVertices.has(e.v1) || usedVertices.has(e.v2)) continue;
    const type = portTypes[pIdx];
    ports.push({ id: `port:${pIdx}`, edgeId: e.id, vertexIds: [e.v1, e.v2], type, ratio: type === 'any' ? 3 : 2 });
    vertices[e.v1].port = type;
    vertices[e.v2].port = type;
    usedVertices.add(e.v1);
    usedVertices.add(e.v2);
    pIdx++;
  }

  return { hexes, vertices, edges, ports };
}

export function revealFogHex(hex: HexTile, rng: () => number): TileTerrain {
  const pool: TileTerrain[] = ['wood', 'brick', 'sheep', 'wheat', 'ore', 'gold', 'water'];
  const weights = [2, 2, 2, 2, 2, 2, 1];
  const total = weights.reduce((a, b) => a + b, 0);
  let pick = rng() * total;
  let chosen: TileTerrain = 'gold';
  for (let i = 0; i < pool.length; i++) {
    pick -= weights[i];
    if (pick <= 0) {
      chosen = pool[i];
      break;
    }
  }
  hex.terrain = chosen;
  hex.isFog = false;
  if (chosen !== 'water') {
    const nums = [3, 4, 5, 6, 8, 9, 10, 11];
    hex.number = nums[Math.floor(rng() * nums.length)];
  } else {
    hex.number = null;
  }
  return chosen;
}

export function classifyEdges(hexes: Record<string, HexTile>, edges: Record<string, Edge>): void {
  for (const edge of Object.values(edges)) {
    const terrains = edge.hexIds.map((hId) => hexes[hId].terrain);
    const hasWater = terrains.includes('water');
    const hasLand = terrains.some((t) => t !== 'water');
    edge.isWaterEdge = !hasLand;
    edge.isCoastEdge = hasLand && (hasWater || edge.hexIds.length === 1);
  }
}

function neighbours(hexes: Record<string, HexTile>, h: HexTile): HexTile[] {
  return [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
    .map(([dq, dr]) => hexes[hexKey(h.q + dq, h.r + dr)])
    .filter(Boolean);
}

/** Islands are connected groups of revealed land. */
export function assignIslands(hexes: Record<string, HexTile>): void {
  const isLand = (h: HexTile) => h.terrain !== 'water' && h.terrain !== 'fog';
  const seen = new Set<string>();
  let next = 1;
  for (const start of Object.values(hexes)) {
    if (!isLand(start) || seen.has(start.id)) continue;
    const queue = [start];
    seen.add(start.id);
    while (queue.length) {
      const h = queue.pop()!;
      h.islandId = next;
      for (const n of neighbours(hexes, h)) {
        if (isLand(n) && !seen.has(n.id)) {
          seen.add(n.id);
          queue.push(n);
        }
      }
    }
    next++;
  }
}

/** Official setup rule: the red 6 and 8 discs are never adjacent. */
function separateRedNumbers(hexes: Record<string, HexTile>, rng: () => number): void {
  const isRed = (n: number | null) => n === 6 || n === 8;
  const clash = (h: HexTile) => isRed(h.number) && neighbours(hexes, h).some((n) => isRed(n.number));
  const numbered = Object.values(hexes).filter((h) => h.number !== null);
  for (let attempt = 0; attempt < 600; attempt++) {
    const bad = numbered.find(clash);
    if (!bad) return;
    const other = numbered[Math.floor(rng() * numbered.length)];
    [bad.number, other.number] = [other.number, bad.number];
  }
}
