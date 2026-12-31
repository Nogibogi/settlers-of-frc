import { createSeededRng, shuffle } from './hex.js';
import {
  assignIslands,
  classifyEdges,
  createBalancedDiceBag,
  createDevDeck,
  generateBoard,
  getDefaultMapId,
  getMapsForMode,
  revealFogHex,
} from './maps.js';
import {
  ALL_COMMODITIES,
  ALL_RESOURCES,
  PLAYER_COLORS,
  type ActionResult,
  type Card,
  type CardBag,
  type Commodity,
  type Edge,
  type GameAction,
  type GameConfig,
  type GameState,
  type HandResources,
  type LogEntry,
  type PendingChoice,
  type PlayerState,
  type ProgressCardType,
  type ProgressParams,
  type ProgressTrack,
  type Resource,
  type SoundEvent,
  type Vertex,
} from './types.js';

export const COSTS = {
  road: { wood: 1, brick: 1 } as Partial<HandResources>,
  ship: { wood: 1, sheep: 1 } as Partial<HandResources>,
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 } as Partial<HandResources>,
  city: { wheat: 2, ore: 3 } as Partial<HandResources>,
  devCard: { sheep: 1, wheat: 1, ore: 1 } as Partial<HandResources>,
  knight: { sheep: 1, ore: 1 } as Partial<HandResources>,
  activateKnight: { wheat: 1 } as Partial<HandResources>,
  wall: { brick: 2 } as Partial<HandResources>,
  medicine: { wheat: 1, ore: 2 } as Partial<HandResources>,
};

export const ALL_CARDS: Card[] = [...ALL_RESOURCES, ...ALL_COMMODITIES];
export const ALL_TRACKS: ProgressTrack[] = ['trade', 'politics', 'science'];

export const TRACK_COMMODITY: Record<ProgressTrack, Commodity> = {
  trade: 'cloth',
  politics: 'coin',
  science: 'paper',
};

const TERRAIN_COMMODITY: Partial<Record<Resource, Commodity>> = {
  sheep: 'cloth',
  ore: 'coin',
  wood: 'paper',
};

const PROGRESS_DECKS: Record<ProgressTrack, Array<[ProgressCardType, number]>> = {
  science: [['alchemist', 2], ['crane', 2], ['engineer', 1], ['inventor', 2], ['irrigation', 2], ['medicine', 2], ['mining', 2], ['printer', 1], ['road_building_p', 2], ['smith', 2]],
  politics: [['bishop', 2], ['constitution', 1], ['deserter', 2], ['diplomat', 2], ['intrigue', 2], ['saboteur', 2], ['spy', 3], ['warlord', 2], ['wedding', 2]],
  trade: [['commercial_harbor', 2], ['master_merchant', 2], ['merchant', 6], ['merchant_fleet', 2], ['resource_monopoly', 4], ['trade_monopoly', 2]],
};

/* ------------------------------------------------------------------ helpers */

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

const emptyHand = (): HandResources => ({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
const isCommodity = (c: Card): c is Commodity => (ALL_COMMODITIES as string[]).includes(c);

export function cardCount(p: PlayerState, card: Card): number {
  return isCommodity(card) ? p.commodities[card] : p.resources[card];
}

function changeCard(p: PlayerState, card: Card, delta: number): void {
  if (isCommodity(card)) p.commodities[card] += delta;
  else p.resources[card] += delta;
}

export function totalCards(hand: HandResources): number {
  return hand.wood + hand.brick + hand.sheep + hand.wheat + hand.ore;
}

/** Cards in hand, resources and commodities together. */
export function handSize(p: PlayerState): number {
  return p.handCount ?? ALL_CARDS.reduce((a, c) => a + cardCount(p, c), 0);
}

export function bagSize(bag: CardBag): number {
  return ALL_CARDS.reduce((a, c) => a + (bag[c] ?? 0), 0);
}

function isCleanBag(bag: unknown): bag is CardBag {
  if (!bag || typeof bag !== 'object') return false;
  return Object.entries(bag as Record<string, unknown>).every(
    ([k, n]) => (ALL_CARDS as string[]).includes(k) && Number.isInteger(n) && (n as number) >= 0
  );
}

function holds(p: PlayerState, bag: CardBag): boolean {
  return ALL_CARDS.every((c) => cardCount(p, c) >= (bag[c] ?? 0));
}

function transfer(from: PlayerState | null, to: PlayerState | null, bag: CardBag): void {
  for (const c of ALL_CARDS) {
    const n = bag[c] ?? 0;
    if (!n) continue;
    if (from) changeCard(from, c, -n);
    if (to) changeCard(to, c, n);
  }
}

export function canAfford(hand: HandResources, cost: Partial<HandResources>): boolean {
  return ALL_RESOURCES.every((r) => (hand[r] ?? 0) >= (cost[r] ?? 0));
}

function payCost(p: PlayerState, cost: Partial<HandResources>): void {
  transfer(p, null, cost);
}

export const isLargeGame = (state: GameState): boolean =>
  state.config.mode === 'expansion' || state.players.length >= 5;

export function bankCount(state: GameState, card: Card): number {
  if (state.bank) return state.bank[card];
  const supply = isCommodity(card) ? (isLargeGame(state) ? 18 : 12) : isLargeGame(state) ? 24 : 19;
  return supply - state.players.reduce((a, p) => a + cardCount(p, card), 0);
}

function gain(state: GameState, p: PlayerState, card: Card, n: number): number {
  const got = Math.max(0, Math.min(n, bankCount(state, card)));
  changeCard(p, card, got);
  return got;
}

const isLand = (state: GameState, hexId: string): boolean => {
  const t = state.hexes[hexId]?.terrain;
  return Boolean(t) && t !== 'water' && t !== 'fog';
};

const byId = (state: GameState, id: string): PlayerState | undefined => state.players.find((p) => p.id === id);
const buildingsOf = (state: GameState, id: string): Vertex[] =>
  Object.values(state.vertices).filter((v) => v.building?.ownerId === id);
export const knightsOf = (state: GameState, id: string): Vertex[] =>
  Object.values(state.vertices).filter((v) => v.knight?.ownerId === id);

/* ------------------------------------------------------------------- config */

export function defaultConfig(mode: GameConfig['mode'] = 'base'): GameConfig {
  const base: GameConfig = {
    mode,
    mapId: getDefaultMapId(mode),
    maxPlayers: 4,
    victoryPoints: 10,
    turnTimerSeconds: 90,
    diceMode: 'classic',
    draftMode: 'snake',
    friendlyRobber: false,
    specialBuildPhase: false,
    enableSeafarers: false,
    enableCitiesKnights: false,
  };
  if (mode === 'expansion') return { ...base, maxPlayers: 6, specialBuildPhase: true };
  if (mode === 'seafarers') return { ...base, victoryPoints: 12, enableSeafarers: true };
  if (mode === 'cities_knights') return { ...base, victoryPoints: 13, turnTimerSeconds: 120, enableCitiesKnights: true };
  if (mode === 'custom') {
    return { ...base, maxPlayers: 6, victoryPoints: 12, friendlyRobber: true, specialBuildPhase: true, enableSeafarers: true, enableCitiesKnights: true };
  }
  return base;
}

export function createPlayer(
  id: string,
  name: string,
  colorIndex: number,
  options: { isBot?: boolean; isHost?: boolean; avatar?: string } = {}
): PlayerState {
  return {
    id,
    name,
    color: PLAYER_COLORS[colorIndex % PLAYER_COLORS.length],
    isBot: options.isBot ?? false,
    connected: true,
    isHost: options.isHost ?? false,
    avatar: options.avatar,
    resources: emptyHand(),
    commodities: { cloth: 0, coin: 0, paper: 0 },
    devCards: [],
    improvements: { trade: 0, politics: 0, science: 0 },
    knightsPlayed: 0,
    longestRoadLength: 0,
    vpHidden: 0,
    vpBonus: 0,
    settlementsLeft: 5,
    citiesLeft: 4,
    roadsLeft: 15,
    shipsLeft: 15,
    islandsVisited: [],
    hasRolled: false,
    devCardPlayedThisTurn: false,
    progressCards: [],
    shipMovedThisTurn: false,
    merchantFleet: [],
  };
}

export function createInitialGameState(
  roomId: string,
  roomCode: string,
  host: PlayerState,
  configOverride?: Partial<GameConfig>
): GameState {
  const config: GameConfig = { ...defaultConfig(configOverride?.mode ?? 'base'), ...configOverride };
  config.mapSeed ??= Math.floor(Math.random() * 1_000_000_000);
  const board = generateBoard(config);
  const rng = createSeededRng(Date.now() ^ Math.floor(Math.random() * 1e9));
  const deck = (track: ProgressTrack) =>
    shuffle(PROGRESS_DECKS[track].flatMap(([type, n]) => Array<ProgressCardType>(n).fill(type)), rng);

  return {
    roomId,
    roomCode,
    config,
    phase: 'lobby',
    turnNumber: 0,
    currentPlayerIndex: 0,
    setupOrder: [],
    setupStep: 0,
    dice: null,
    diceBag: createBalancedDiceBag(rng),
    hexes: board.hexes,
    vertices: board.vertices,
    edges: board.edges,
    ports: board.ports,
    players: [host],
    devDeck: createDevDeck(config, rng),
    longestRoadOwnerId: null,
    largestArmyOwnerId: null,
    metropolisOwners: {},
    barbarianPosition: 0,
    tradeOffers: [],
    pendingDiscards: {},
    pendingGoldChoices: {},
    freeRoadsLeft: 0,
    lastBuildEdgeByPlayer: {},
    specialBuildQueue: [],
    turnEndsAt: null,
    winnerId: null,
    logs: [],
    turnPlayerIndex: 0,
    returnPhase: 'main',
    pending: [],
    rollContinuation: false,
    barbarianAttacks: 0,
    progressDecks: { trade: deck('trade'), politics: deck('politics'), science: deck('science') },
    merchant: null,
    setupVertexId: null,
  };
}

function addLog(state: GameState, key: string, playerId?: string, params?: Record<string, string | number>): void {
  const entry: LogEntry = { id: makeId('log'), timestamp: Date.now(), playerId, key, params };
  state.logs.push(entry);
  if (state.logs.length > 120) state.logs.splice(0, state.logs.length - 120);
}

/* ------------------------------------------------------------------ scoring */

export function getPublicVictoryPoints(state: GameState, playerId: string): number {
  let vp = 0;
  for (const v of buildingsOf(state, playerId)) {
    vp += v.building!.type === 'city' ? 2 : 1;
    if (v.building!.isMetropolis) vp += 2;
  }
  if (state.longestRoadOwnerId === playerId) vp += 2;
  if (state.largestArmyOwnerId === playerId) vp += 2;
  if (state.merchant?.ownerId === playerId) vp += 1;
  return vp + (byId(state, playerId)?.vpBonus ?? 0);
}

export function getTotalVictoryPoints(state: GameState, playerId: string): number {
  return getPublicVictoryPoints(state, playerId) + (byId(state, playerId)?.vpHidden ?? 0);
}

export function getPlayerTradeRatio(state: GameState, playerId: string, card: Card): 2 | 3 | 4 {
  const p = byId(state, playerId);
  if (!p) return 4;
  if (p.merchantFleet.includes(card)) return 2;
  if (isCommodity(card)) {
    if (p.improvements.trade >= 3) return 2;
  } else if (state.merchant?.ownerId === playerId && state.hexes[state.merchant.hexId]?.terrain === card) {
    return 2;
  }
  let best: 3 | 4 = 4;
  for (const v of buildingsOf(state, playerId)) {
    if (v.port === card) return 2;
    if (v.port === 'any') best = 3;
  }
  return best;
}

/** Longest continuous route. Roads and ships only join at your own building. */
export function computeLongestRoad(state: GameState, playerId: string): number {
  const used = new Set<string>();
  let best = 0;
  const dfs = (vId: string, prev: Edge | null, length: number) => {
    best = Math.max(best, length);
    const v = state.vertices[vId];
    const blocked = (v.building && v.building.ownerId !== playerId) || (v.knight && v.knight.ownerId !== playerId);
    if (prev && blocked) return;
    for (const eId of v.edgeIds) {
      const e = state.edges[eId];
      if (used.has(eId) || e.road?.ownerId !== playerId) continue;
      if (prev && prev.road!.type !== e.road.type && v.building?.ownerId !== playerId) continue;
      used.add(eId);
      dfs(e.v1 === vId ? e.v2 : e.v1, e, length + 1);
      used.delete(eId);
    }
  };
  for (const e of Object.values(state.edges)) {
    if (e.road?.ownerId !== playerId) continue;
    dfs(e.v1, null, 0);
    dfs(e.v2, null, 0);
  }
  return best;
}

export function updateAwards(state: GameState): void {
  for (const p of state.players) p.longestRoadLength = computeLongestRoad(state, p.id);
  const top = Math.max(0, ...state.players.map((p) => p.longestRoadLength));
  const leaders = state.players.filter((p) => p.longestRoadLength === top);
  let owner = state.longestRoadOwnerId;
  if (top < 5) owner = null;
  else if (!leaders.some((p) => p.id === owner)) owner = leaders.length === 1 ? leaders[0].id : null;
  if (owner !== state.longestRoadOwnerId) {
    state.longestRoadOwnerId = owner;
    if (owner) addLog(state, 'log.longest_road', owner);
  }

  if (state.config.enableCitiesKnights) return; // Largest Army does not exist in Cities & Knights
  let army = byId(state, state.largestArmyOwnerId ?? '')?.knightsPlayed ?? 2;
  for (const p of state.players) {
    if (p.knightsPlayed > army) {
      army = p.knightsPlayed;
      state.largestArmyOwnerId = p.id;
      addLog(state, 'log.largest_army', p.id);
    }
  }
}

/** A player can only win during their own turn. */
export function checkVictory(state: GameState): string | null {
  if (['lobby', 'finished', 'special_build'].includes(state.phase) || state.phase.startsWith('setup')) return null;
  const p = state.players[state.turnPlayerIndex];
  if (!p || getTotalVictoryPoints(state, p.id) < state.config.victoryPoints) return null;
  state.phase = 'finished';
  state.winnerId = p.id;
  state.turnEndsAt = null;
  state.pending = [];
  addLog(state, 'log.victory', p.id);
  return p.id;
}

/* ----------------------------------------------------------------- placement */

export function isValidSettlementVertex(state: GameState, playerId: string, vertexId: string, isSetup: boolean): boolean {
  const v = state.vertices[vertexId];
  if (!v || v.building || v.knight) return false;
  if (!v.hexIds.some((h) => isLand(state, h))) return false;
  if (v.neighborVertexIds.some((n) => state.vertices[n]?.building)) return false;
  return isSetup || v.edgeIds.some((e) => state.edges[e]?.road?.ownerId === playerId);
}

export function isValidRoadEdge(state: GameState, playerId: string, edgeId: string, isShip: boolean, isSetup: boolean): boolean {
  const e = state.edges[edgeId];
  if (!e || e.road) return false;
  if (isShip) {
    if (!state.config.enableSeafarers || (!e.isWaterEdge && !e.isCoastEdge)) return false;
    if (e.hexIds.some((h) => state.hexes[h]?.hasPirate)) return false;
  } else if (!e.hexIds.some((h) => isLand(state, h))) {
    return false;
  }
  if (isSetup) return e.v1 === state.setupVertexId || e.v2 === state.setupVertexId;

  const type = isShip ? 'ship' : 'road';
  return [e.v1, e.v2].some((vId) => {
    const v = state.vertices[vId];
    if (v.building) return v.building.ownerId === playerId;
    if (v.knight && v.knight.ownerId !== playerId) return false;
    return v.edgeIds.some((id) => id !== edgeId && state.edges[id]?.road?.ownerId === playerId && state.edges[id].road!.type === type);
  });
}

/** A ship may move only from the open end of a shipping route, and not on the turn it was built. */
export function isMovableShip(state: GameState, playerId: string, edgeId: string): boolean {
  const e = state.edges[edgeId];
  if (e?.road?.ownerId !== playerId || e.road.type !== 'ship' || e.road.builtThisTurn) return false;
  if (e.hexIds.some((h) => state.hexes[h]?.hasPirate)) return false;
  return [e.v1, e.v2].some((vId) => {
    const v = state.vertices[vId];
    if (v.building?.ownerId === playerId) return false;
    return !v.edgeIds.some((id) => id !== edgeId && state.edges[id].road?.ownerId === playerId && state.edges[id].road!.type === 'ship');
  });
}

export function shipDestinations(state: GameState, playerId: string, fromEdgeId: string): string[] {
  const from = state.edges[fromEdgeId];
  const piece = from.road;
  from.road = null;
  const out = Object.keys(state.edges).filter((id) => id !== fromEdgeId && isValidRoadEdge(state, playerId, id, true, false));
  from.road = piece;
  return out;
}

/** Intersections a knight can reach along its owner's routes. */
function knightReach(state: GameState, playerId: string, from: string): string[] {
  const seen = new Set([from]);
  const queue = [from];
  while (queue.length) {
    const vId = queue.shift()!;
    const v = state.vertices[vId];
    const enemy = (v.building && v.building.ownerId !== playerId) || (v.knight && v.knight.ownerId !== playerId);
    if (vId !== from && enemy) continue;
    for (const eId of v.edgeIds) {
      const e = state.edges[eId];
      if (e.road?.ownerId !== playerId) continue;
      const next = e.v1 === vId ? e.v2 : e.v1;
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  seen.delete(from);
  return [...seen];
}

export function knightDestinations(state: GameState, playerId: string, from: string, canDisplace = true): string[] {
  const knight = state.vertices[from]?.knight;
  const level = knight?.level ?? 1;
  return knightReach(state, playerId, from).filter((id) => {
    const v = state.vertices[id];
    if (v.building) return false;
    if (!v.knight) return true;
    return canDisplace && v.knight.ownerId !== playerId && v.knight.level < level;
  });
}

export function knightSpots(state: GameState, playerId: string): string[] {
  return Object.values(state.vertices)
    .filter((v) => !v.building && !v.knight && v.edgeIds.some((e) => state.edges[e]?.road?.ownerId === playerId))
    .map((v) => v.id);
}

const knightsAtLevel = (state: GameState, playerId: string, level: number) =>
  knightsOf(state, playerId).filter((v) => v.knight!.level === level).length;

export function canPromote(state: GameState, playerId: string, vertexId: string): boolean {
  const k = state.vertices[vertexId]?.knight;
  const p = byId(state, playerId);
  if (!k || !p || k.ownerId !== playerId || k.level >= 3 || k.promotedThisTurn) return false;
  if (k.level === 2 && p.improvements.politics < 3) return false; // Fortress
  return knightsAtLevel(state, playerId, k.level + 1) < 2;
}

export function robberVictims(state: GameState, hexId: string, thiefId: string, pirate = false): string[] {
  const hex = state.hexes[hexId];
  if (!hex) return [];
  const ids = pirate
    ? hex.edgeIds.map((e) => state.edges[e]?.road).filter((r) => r?.type === 'ship').map((r) => r!.ownerId)
    : hex.vertexIds.map((v) => state.vertices[v]?.building?.ownerId);
  return [...new Set(ids)].filter((id): id is string => Boolean(id) && id !== thiefId && handSize(byId(state, id!)!) > 0);
}

export function robberHexes(state: GameState, playerId: string, pirate = false): string[] {
  const all = Object.values(state.hexes).filter((h) =>
    pirate
      ? state.config.enableSeafarers && h.terrain === 'water' && !h.hasPirate
      : h.terrain !== 'water' && h.terrain !== 'fog' && !h.hasRobber
  );
  if (pirate || !state.config.friendlyRobber) return all.map((h) => h.id);
  const friendly = all.filter((h) =>
    !h.vertexIds.some((v) => {
      const owner = state.vertices[v]?.building?.ownerId;
      return owner && owner !== playerId && getPublicVictoryPoints(state, owner) <= 2;
    })
  );
  return (friendly.length ? friendly : all).map((h) => h.id);
}

/* --------------------------------------------------------------- turn engine */

function setTurnTimer(state: GameState): void {
  const active = state.config.turnTimerSeconds > 0 && state.phase !== 'lobby' && state.phase !== 'finished';
  state.turnEndsAt = active ? Date.now() + state.config.turnTimerSeconds * 1000 : null;
}

function advanceSetup(state: GameState): void {
  const n = state.players.length;
  state.setupStep++;
  state.setupVertexId = null;
  if (state.setupStep >= n * 4) {
    state.phase = 'roll';
    state.currentPlayerIndex = 0;
    state.turnPlayerIndex = 0;
    state.turnNumber = 1;
    setTurnTimer(state);
    addLog(state, 'log.game_started');
    return;
  }
  const playerId = state.setupOrder[Math.floor(state.setupStep / 2)];
  state.currentPlayerIndex = state.players.findIndex((p) => p.id === playerId);
  state.turnPlayerIndex = state.currentPlayerIndex;
  const round = state.setupStep < n * 2 ? 1 : 2;
  state.phase = state.setupStep % 2 === 0 ? `setup_settlement_${round}` : `setup_road_${round}`;
  setTurnTimer(state);
}

function moveToNextPlayerTurn(state: GameState): void {
  state.turnPlayerIndex = (state.turnPlayerIndex + 1) % state.players.length;
  state.currentPlayerIndex = state.turnPlayerIndex;
  state.turnNumber += 1;
  state.phase = 'roll';
  state.dice = null;
  setTurnTimer(state);
}

function advanceSpecialBuild(state: GameState): void {
  const nextId = state.specialBuildQueue.shift();
  if (!nextId) return moveToNextPlayerTurn(state);
  state.currentPlayerIndex = state.players.findIndex((p) => p.id === nextId);
  state.phase = 'special_build';
  setTurnTimer(state);
}

/** Queues a decision that another (or the same) player has to make before play continues. */
function ask(state: GameState, choice: PendingChoice): void {
  if (state.phase !== 'pending') {
    state.returnPhase = state.phase;
    state.phase = 'pending';
  }
  state.pending.push(choice);
}

function drawProgress(state: GameState, p: PlayerState, track: ProgressTrack): void {
  const type = state.progressDecks[track].shift();
  if (!type) return;
  if (type === 'printer' || type === 'constitution') {
    p.vpBonus += 1; // victory point cards are revealed immediately
    addLog(state, 'log.progress_vp', p.id);
    return;
  }
  p.progressCards.push({ id: makeId('pc'), type, track });
  addLog(state, 'log.drew_progress', p.id);
  const isTurnPlayer = state.players[state.turnPlayerIndex]?.id === p.id;
  if (p.progressCards.length > 4 && !isTurnPlayer) {
    ask(state, { playerId: p.id, kind: 'discard_progress', count: p.progressCards.length - 4 });
  }
}

function pillage(state: GameState, vertexId: string): void {
  const v = state.vertices[vertexId];
  const p = byId(state, v.building!.ownerId)!;
  v.building = { ownerId: p.id, type: 'settlement' };
  p.citiesLeft += 1;
  p.settlementsLeft -= 1;
  addLog(state, 'log.barbarian_pillaged', p.id);
}

function resolveBarbarianAttack(state: GameState): void {
  state.barbarianAttacks += 1;
  const cities = Object.values(state.vertices).filter((v) => v.building?.type === 'city').length;
  const strength = new Map(state.players.map((p) => [p.id, 0]));
  for (const v of Object.values(state.vertices)) {
    if (v.knight?.active) {
      strength.set(v.knight.ownerId, strength.get(v.knight.ownerId)! + v.knight.level);
      v.knight.active = false;
    }
  }
  const defence = [...strength.values()].reduce((a, b) => a + b, 0);

  if (defence >= cities) {
    const max = Math.max(...strength.values());
    if (max === 0) return;
    const best = state.players.filter((p) => strength.get(p.id) === max);
    if (best.length === 1) {
      best[0].vpBonus += 1;
      addLog(state, 'log.barbarian_defended', best[0].id);
    } else {
      for (const p of best) ask(state, { playerId: p.id, kind: 'defender_draw', count: 1 });
    }
    return;
  }

  const exposed = state.players
    .map((p) => ({ p, cities: buildingsOf(state, p.id).filter((v) => v.building!.type === 'city' && !v.building!.isMetropolis) }))
    .filter((x) => x.cities.length > 0);
  if (!exposed.length) return;
  const lowest = Math.min(...exposed.map((x) => strength.get(x.p.id)!));
  for (const x of exposed.filter((e) => strength.get(e.p.id) === lowest)) {
    // Walled cities are not protected from barbarians, but the owner chooses which city falls.
    if (x.cities.length === 1) pillage(state, x.cities[0].id);
    else ask(state, { playerId: x.p.id, kind: 'pillage_city', count: 1 });
  }
}

/** Hands out resources for the number rolled, respecting the limited bank. */
function produce(state: GameState): boolean {
  const total = state.dice!.total;
  const claims = new Map<Card, Map<string, number>>();
  const gold: Record<string, number> = {};
  const claim = (card: Card, id: string, n: number) => {
    const m = claims.get(card) ?? new Map<string, number>();
    m.set(id, (m.get(id) ?? 0) + n);
    claims.set(card, m);
  };

  for (const hex of Object.values(state.hexes)) {
    if (hex.number !== total || hex.hasRobber) continue;
    for (const vId of hex.vertexIds) {
      const b = state.vertices[vId]?.building;
      if (!b) continue;
      const n = b.type === 'city' ? 2 : 1;
      if (hex.terrain === 'gold') {
        gold[b.ownerId] = (gold[b.ownerId] ?? 0) + n;
      } else if ((ALL_RESOURCES as string[]).includes(hex.terrain)) {
        const res = hex.terrain as Resource;
        const commodity = state.config.enableCitiesKnights && b.type === 'city' ? TERRAIN_COMMODITY[res] : undefined;
        if (commodity) {
          claim(res, b.ownerId, 1);
          claim(commodity, b.ownerId, 1);
        } else claim(res, b.ownerId, n);
      }
    }
  }

  const received = new Set<string>(Object.keys(gold));
  for (const [card, owners] of claims) {
    const needed = [...owners.values()].reduce((a, b) => a + b, 0);
    // Bank shortage: nobody receives that card, unless only one player is owed it.
    if (needed > bankCount(state, card) && owners.size > 1) {
      addLog(state, 'log.bank_short');
      continue;
    }
    for (const [id, n] of owners) {
      if (gain(state, byId(state, id)!, card, n) > 0) received.add(id);
    }
  }

  if (state.config.enableCitiesKnights) {
    for (const p of state.players) {
      if (p.improvements.science >= 3 && !received.has(p.id)) ask(state, { playerId: p.id, kind: 'aqueduct', count: 1 });
    }
  }

  if (Object.keys(gold).length) {
    state.pendingGoldChoices = gold;
    if (state.phase === 'pending') state.returnPhase = 'gold_choice';
    else state.phase = 'gold_choice';
  }
  return received.size > 0;
}

/** Second half of a dice roll: the robber on a 7, otherwise production. */
function continueRoll(state: GameState): boolean {
  state.rollContinuation = false;
  state.phase = 'main';
  if (state.dice!.total !== 7) return produce(state);

  const discards: Record<string, number> = {};
  for (const p of state.players) {
    const walls = buildingsOf(state, p.id).filter((v) => v.building!.wall).length;
    if (handSize(p) > 7 + walls * 2) discards[p.id] = Math.floor(handSize(p) / 2);
  }
  state.pendingDiscards = discards;
  if (Object.keys(discards).length) state.phase = 'discard';
  else startRobber(state);
  return false;
}

function startRobber(state: GameState): void {
  // Cities & Knights: the robber stays put until the barbarians have attacked once.
  if (state.config.enableCitiesKnights && state.barbarianAttacks === 0 && !state.config.enableSeafarers) {
    state.phase = 'main';
    return;
  }
  state.returnPhase = 'main';
  state.phase = 'move_robber';
}

function roll(state: GameState, player: PlayerState, forced?: [number, number]): SoundEvent {
  let d1: number;
  let d2: number;
  if (forced) {
    [d1, d2] = forced;
  } else if (state.config.diceMode === 'balanced') {
    if (!state.diceBag.length) state.diceBag = createBalancedDiceBag(createSeededRng(Date.now()));
    const total = state.diceBag.pop()!;
    const low = Math.max(1, total - 6);
    d1 = low + Math.floor(Math.random() * (Math.min(6, total - 1) - low + 1));
    d2 = total - d1;
  } else {
    d1 = 1 + Math.floor(Math.random() * 6);
    d2 = 1 + Math.floor(Math.random() * 6);
  }
  const eventDie = state.config.enableCitiesKnights
    ? (['barbarian', 'barbarian', 'barbarian', 'trade', 'politics', 'science'] as const)[Math.floor(Math.random() * 6)]
    : undefined;
  state.dice = { d1, d2, total: d1 + d2, eventDie };
  player.hasRolled = true;
  addLog(state, 'log.rolled_dice', player.id, { d1, d2, total: d1 + d2 });
  state.phase = 'main';

  let sound: SoundEvent = 'dice';
  if (eventDie === 'barbarian') {
    state.barbarianPosition += 1;
    if (state.barbarianPosition >= 7) {
      state.barbarianPosition = 0;
      resolveBarbarianAttack(state);
      sound = 'barbarian';
    }
  } else if (eventDie) {
    const n = state.players.length;
    for (let i = 0; i < n; i++) {
      const p = state.players[(state.turnPlayerIndex + i) % n];
      const level = p.improvements[eventDie];
      if (level > 0 && d1 <= level + 1) drawProgress(state, p, eventDie);
    }
  }

  // Decisions raised by the event die are settled before anything is produced.
  if (state.pending.length) {
    state.rollContinuation = true;
    return sound;
  }
  const got = continueRoll(state);
  if (sound !== 'dice') return sound;
  return d1 + d2 === 7 ? 'robber' : got ? 'resources' : 'dice';
}

function improve(state: GameState, player: PlayerState, track: ProgressTrack, discount = 0): string | null {
  const level = player.improvements[track];
  if (level >= 5) return 'Track maxed';
  const commodity = TRACK_COMMODITY[track];
  const cost = Math.max(0, level + 1 - discount);
  if (player.commodities[commodity] < cost) return 'Insufficient commodities';
  const cities = buildingsOf(state, player.id).filter((v) => v.building!.type === 'city');
  if (!cities.length) return 'Need a city to improve';
  const owner = state.metropolisOwners[track];
  const canHost = cities.some((v) => !v.building!.isMetropolis) || owner === player.id;
  // Levels 4 and 5 need a city free to carry the metropolis.
  if (level + 1 >= 4 && !owner && !canHost) return 'Need a city without a metropolis';

  player.commodities[commodity] -= cost;
  player.improvements[track] = level + 1;
  addLog(state, 'log.city_improved', player.id);

  const ownerLevel = owner ? byId(state, owner)!.improvements[track] : 3;
  if (level + 1 >= 4 && owner !== player.id && level + 1 > ownerLevel) {
    const target = cities.find((v) => !v.building!.isMetropolis);
    if (target) {
      for (const v of Object.values(state.vertices)) {
        if (v.building?.isMetropolis === track) delete v.building.isMetropolis;
      }
      target.building!.isMetropolis = track;
      state.metropolisOwners[track] = player.id;
      addLog(state, 'log.metropolis', player.id);
    }
  }
  return null;
}

/** Reveals fog next to a newly built road or ship and rewards the explorer. */
function explore(state: GameState, player: PlayerState, edge: Edge): boolean {
  const ids = new Set([...state.vertices[edge.v1].hexIds, ...state.vertices[edge.v2].hexIds]);
  let found = false;
  for (const id of ids) {
    const h = state.hexes[id];
    if (h.terrain !== 'fog') continue;
    revealFogHex(h, createSeededRng(Math.floor(Math.random() * 1e9)));
    found = true;
    addLog(state, 'log.fog_revealed', player.id);
    if ((ALL_RESOURCES as string[]).includes(h.terrain)) gain(state, player, h.terrain as Resource, 1);
    else if ((h.terrain as string) === 'gold') {
      state.pendingGoldChoices[player.id] = (state.pendingGoldChoices[player.id] ?? 0) + 1;
    }
  }
  if (found) {
    assignIslands(state.hexes);
    classifyEdges(state.hexes, state.edges);
  }
  return found;
}

function placeKnight(state: GameState, playerId: string, vertexId: string, level: 1 | 2 | 3, active: boolean): void {
  state.vertices[vertexId].knight = {
    id: makeId('kn'),
    ownerId: playerId,
    level,
    active,
    activatedThisTurn: false,
    promotedThisTurn: false,
  };
}

/** Removes a knight and, when possible, lets its owner relocate it. */
function displace(state: GameState, vertexId: string): void {
  const k = state.vertices[vertexId].knight!;
  if (knightReach(state, k.ownerId, vertexId).some((id) => !state.vertices[id].building && !state.vertices[id].knight)) {
    ask(state, { playerId: k.ownerId, kind: 'relocate_knight', count: 1, level: k.level, active: k.active, fromVertexId: vertexId });
  }
  state.vertices[vertexId].knight = null;
}

function steal(state: GameState, thief: PlayerState, victim: PlayerState): void {
  const pool = ALL_CARDS.flatMap((c) => Array<Card>(Math.max(0, cardCount(victim, c))).fill(c));
  if (!pool.length) return;
  transfer(victim, thief, { [pool[Math.floor(Math.random() * pool.length)]]: 1 });
  addLog(state, 'log.stole_card', thief.id, { victim: victim.name });
}

export function improvableVertices(state: GameState, playerId: string): string[] {
  return buildingsOf(state, playerId)
    .filter((v) => v.building!.type === 'city' && !v.building!.wall)
    .map((v) => v.id);
}

/** Roads that the Diplomat may remove: a road with a free end. */
export function openRoads(state: GameState): string[] {
  return Object.values(state.edges)
    .filter((e) => {
      const owner = e.road?.ownerId;
      if (!owner || e.road!.type !== 'road') return false;
      return [e.v1, e.v2].some((vId) => {
        const v = state.vertices[vId];
        if (v.building?.ownerId === owner || v.knight?.ownerId === owner) return false;
        return !v.edgeIds.some((id) => id !== e.id && state.edges[id].road?.ownerId === owner);
      });
    })
    .map((e) => e.id);
}

function playProgress(state: GameState, me: PlayerState, type: ProgressCardType, a: ProgressParams): string | null {
  const others = state.players.filter((p) => p.id !== me.id);
  const target = others.find((p) => p.id === a.targetId);
  const myVp = getPublicVictoryPoints(state, me.id);
  const vertex = a.vertexId ? state.vertices[a.vertexId] : undefined;

  switch (type) {
    case 'alchemist': {
      const ok = (n?: number) => Number.isInteger(n) && n! >= 1 && n! <= 6;
      if (state.phase !== 'roll' || !ok(a.d1) || !ok(a.d2)) return 'Play the Alchemist before rolling';
      roll(state, me, [a.d1!, a.d2!]);
      return null;
    }
    case 'crane':
      return a.track ? improve(state, me, a.track, 1) : 'Choose a track';
    case 'engineer':
      if (!a.vertexId || !improvableVertices(state, me.id).includes(a.vertexId)) return 'Choose one of your cities';
      if (buildingsOf(state, me.id).filter((v) => v.building!.wall).length >= 3) return 'No walls left';
      vertex!.building!.wall = true;
      return null;
    case 'inventor': {
      const h1 = state.hexes[a.hexId ?? ''];
      const h2 = state.hexes[a.hexId2 ?? ''];
      const ok = (n: number | null | undefined) => Boolean(n) && ![2, 6, 8, 12].includes(n!);
      if (!h1 || !h2 || h1 === h2 || !ok(h1.number) || !ok(h2.number)) return 'Choose two numbers other than 2, 6, 8, 12';
      [h1.number, h2.number] = [h2.number, h1.number];
      return null;
    }
    case 'irrigation':
    case 'mining': {
      const terrain = type === 'irrigation' ? 'wheat' : 'ore';
      const hexes = Object.values(state.hexes).filter(
        (h) => h.terrain === terrain && h.vertexIds.some((v) => state.vertices[v].building?.ownerId === me.id)
      );
      gain(state, me, terrain, hexes.length * 2);
      return null;
    }
    case 'medicine':
      if (vertex?.building?.ownerId !== me.id || vertex.building.type !== 'settlement') return 'Choose your settlement';
      if (me.citiesLeft <= 0) return 'No cities left';
      if (!canAfford(me.resources, COSTS.medicine)) return 'Insufficient resources';
      payCost(me, COSTS.medicine);
      vertex.building = { ownerId: me.id, type: 'city' };
      me.citiesLeft -= 1;
      me.settlementsLeft += 1;
      return null;
    case 'road_building_p':
      state.returnPhase = state.phase;
      state.phase = 'road_building';
      state.freeRoadsLeft = 2;
      return null;
    case 'smith': {
      const ids = [a.vertexId, a.vertexId2].filter((v, i, arr): v is string => Boolean(v) && arr.indexOf(v) === i);
      if (!ids.length || !ids.every((id) => canPromote(state, me.id, id))) return 'Choose knights that can be promoted';
      for (const id of ids) {
        if (!canPromote(state, me.id, id)) return 'Choose knights that can be promoted';
        const k = state.vertices[id].knight!;
        k.level = (k.level + 1) as 2 | 3;
        k.promotedThisTurn = true;
      }
      return null;
    }
    case 'bishop': {
      if (state.barbarianAttacks === 0) return 'The robber cannot move before the first barbarian attack';
      if (!a.hexId || !robberHexes(state, me.id).includes(a.hexId)) return 'Choose a tile for the robber';
      for (const h of Object.values(state.hexes)) h.hasRobber = h.id === a.hexId;
      for (const id of robberVictims(state, a.hexId, me.id)) steal(state, me, byId(state, id)!);
      return null;
    }
    case 'deserter':
      if (!target || !knightsOf(state, target.id).length) return 'Choose a player with a knight';
      ask(state, { playerId: target.id, kind: 'remove_knight', count: 1, otherId: me.id });
      return null;
    case 'diplomat': {
      if (!a.edgeId || !openRoads(state).includes(a.edgeId)) return 'Choose an open road';
      const owner = byId(state, state.edges[a.edgeId].road!.ownerId)!;
      state.edges[a.edgeId].road = null;
      owner.roadsLeft += 1;
      if (owner.id === me.id) {
        state.returnPhase = state.phase;
        state.phase = 'road_building';
        state.freeRoadsLeft = 1;
      }
      return null;
    }
    case 'intrigue': {
      const k = vertex?.knight;
      if (!k || k.ownerId === me.id || !vertex!.edgeIds.some((e) => state.edges[e].road?.ownerId === me.id)) {
        return 'Choose an enemy knight on your road';
      }
      displace(state, vertex!.id);
      return null;
    }
    case 'saboteur':
      for (const p of others) {
        const n = Math.floor(handSize(p) / 2);
        if (n > 0 && getPublicVictoryPoints(state, p.id) >= myVp) ask(state, { playerId: p.id, kind: 'give_cards', count: n });
      }
      return null;
    case 'wedding':
      for (const p of others) {
        const n = Math.min(2, handSize(p));
        if (n > 0 && getPublicVictoryPoints(state, p.id) > myVp) ask(state, { playerId: p.id, kind: 'give_cards', count: n, otherId: me.id });
      }
      return null;
    case 'spy':
      if (!target || !target.progressCards.length) return 'Choose a player with progress cards';
      ask(state, { playerId: me.id, kind: 'spy_pick', count: 1, otherId: target.id });
      return null;
    case 'warlord':
      for (const v of knightsOf(state, me.id)) {
        if (!v.knight!.active) {
          v.knight!.active = true;
          v.knight!.activatedThisTurn = true;
        }
      }
      return null;
    case 'commercial_harbor': {
      const res = a.card;
      if (!res || isCommodity(res)) return 'Choose a resource to offer';
      let left = me.resources[res];
      for (const p of others) {
        if (left > 0 && ALL_COMMODITIES.some((c) => p.commodities[c] > 0)) {
          ask(state, { playerId: p.id, kind: 'give_commodity', count: 1, otherId: me.id, resource: res });
          left--;
        }
      }
      return null;
    }
    case 'master_merchant':
      if (!target || getPublicVictoryPoints(state, target.id) <= myVp || !handSize(target)) {
        return 'Choose a player with more points and cards';
      }
      ask(state, { playerId: me.id, kind: 'master_pick', count: Math.min(2, handSize(target)), otherId: target.id });
      return null;
    case 'merchant': {
      const h = state.hexes[a.hexId ?? ''];
      if (!h || !(ALL_RESOURCES as string[]).includes(h.terrain) || !h.vertexIds.some((v) => state.vertices[v].building?.ownerId === me.id)) {
        return 'Choose a resource tile next to your building';
      }
      state.merchant = { hexId: h.id, ownerId: me.id };
      return null;
    }
    case 'merchant_fleet':
      if (!a.card) return 'Choose a card type';
      me.merchantFleet.push(a.card);
      return null;
    case 'resource_monopoly':
    case 'trade_monopoly': {
      const card = a.card;
      if (!card || isCommodity(card) !== (type === 'trade_monopoly')) return 'Choose a card type';
      for (const p of others) {
        transfer(p, me, { [card]: Math.min(cardCount(p, card), type === 'trade_monopoly' ? 1 : 2) });
      }
      return null;
    }
    default:
      return 'Card cannot be played';
  }
}

function resolvePending(state: GameState, player: PlayerState, a: ProgressParams): string | null {
  const index = state.pending.findIndex((c) => c.playerId === player.id);
  const choice = state.pending[index];
  if (!choice) return 'Nothing to decide';
  const other = choice.otherId ? byId(state, choice.otherId)! : null;
  const vertex = a.vertexId ? state.vertices[a.vertexId] : undefined;
  const followUps: PendingChoice[] = [];

  switch (choice.kind) {
    case 'give_cards':
    case 'master_pick': {
      const from = choice.kind === 'give_cards' ? player : other!;
      const to = choice.kind === 'give_cards' ? other : player;
      const count = Math.min(choice.count, handSize(from));
      if (!isCleanBag(a.cards) || bagSize(a.cards) !== count || !holds(from, a.cards)) return `Must pick exactly ${count}`;
      transfer(from, to, a.cards);
      break;
    }
    case 'give_commodity':
      if (!a.card || !isCommodity(a.card) || player.commodities[a.card] < 1) return 'Choose a commodity';
      if (other!.resources[choice.resource!] > 0) {
        transfer(player, other, { [a.card]: 1 });
        transfer(other, player, { [choice.resource!]: 1 });
      }
      break;
    case 'discard_progress': {
      const i = player.progressCards.findIndex((c) => c.id === a.progressId);
      if (i < 0) return 'Choose a card';
      const [card] = player.progressCards.splice(i, 1);
      state.progressDecks[card.track].push(card.type as ProgressCardType);
      if (player.progressCards.length > 4) return null;
      break;
    }
    case 'spy_pick': {
      const i = other!.progressCards.findIndex((c) => c.id === a.progressId);
      if (i < 0) return 'Choose a card';
      player.progressCards.push(...other!.progressCards.splice(i, 1));
      break;
    }
    case 'pillage_city':
      if (vertex?.building?.ownerId !== player.id || vertex.building.type !== 'city' || vertex.building.isMetropolis) {
        return 'Choose one of your cities';
      }
      pillage(state, vertex.id);
      break;
    case 'relocate_knight':
      if (!vertex || vertex.building || vertex.knight || !knightReach(state, player.id, choice.fromVertexId!).includes(vertex.id)) {
        return 'Choose an empty spot along your road';
      }
      placeKnight(state, player.id, vertex.id, choice.level!, choice.active!);
      break;
    case 'remove_knight': {
      const k = vertex?.knight;
      if (!k || k.ownerId !== player.id) return 'Choose one of your knights';
      vertex!.knight = null;
      const canHave = knightsAtLevel(state, other!.id, k.level) < 2 && (k.level < 3 || other!.improvements.politics >= 3);
      if (canHave && knightSpots(state, other!.id).length) {
        followUps.push({ playerId: other!.id, kind: 'place_knight', count: 1, level: k.level, active: k.active });
      }
      break;
    }
    case 'place_knight':
      if (!a.vertexId || !knightSpots(state, player.id).includes(a.vertexId)) return 'Choose an empty spot along your road';
      placeKnight(state, player.id, a.vertexId, choice.level!, choice.active!);
      break;
    case 'aqueduct':
      if (!a.card || isCommodity(a.card)) return 'Choose a resource';
      gain(state, player, a.card, 1);
      break;
    case 'defender_draw':
      if (!a.track || !ALL_TRACKS.includes(a.track)) return 'Choose a deck';
      drawProgress(state, player, a.track);
      break;
  }

  state.pending.splice(state.pending.indexOf(choice), 1);
  state.pending.push(...followUps);
  if (!state.pending.length) {
    state.phase = state.returnPhase;
    if (state.rollContinuation) continueRoll(state);
  }
  updateAwards(state);
  return null;
}

/* ------------------------------------------------------------------ actions */

const fail = (error: string): ActionResult => ({ ok: false, error });

export function applyAction(currentState: GameState, playerId: string, action: GameAction): ActionResult {
  const state = JSON.parse(JSON.stringify(currentState)) as GameState;
  const player = byId(state, playerId);
  if (!player) return fail('Player not in room');
  if (state.phase === 'finished') return fail('The game is over');

  const isMyTurn = state.players[state.currentPlayerIndex]?.id === playerId;
  const setup = state.phase.startsWith('setup');
  const building = isMyTurn && (state.phase === 'main' || state.phase === 'special_build');
  const mainTurn = isMyTurn && state.phase === 'main';
  const ck = state.config.enableCitiesKnights;
  let sound: SoundEvent | undefined;
  const done = (): ActionResult => {
    if (checkVictory(state)) sound = 'victory';
    return { ok: true, state, sound };
  };

  switch (action.type) {
    case 'update_config': {
      if (state.phase !== 'lobby') return fail('Game already started');
      if (!player.isHost) return fail('Only host can update settings');
      const mode = action.config.mode ?? state.config.mode;
      const preset = action.config.mode && action.config.mode !== state.config.mode ? defaultConfig(mode) : state.config;
      const merged = { ...preset, ...action.config };
      if (state.players.length > merged.maxPlayers) return fail('Too many players for this mode');
      if (!getMapsForMode(mode).some((m) => m.id === merged.mapId)) merged.mapId = getDefaultMapId(mode);
      merged.mapSeed ??= state.config.mapSeed ?? Math.floor(Math.random() * 1e9);
      state.config = merged;
      Object.assign(state, generateBoard(merged));
      state.devDeck = createDevDeck(merged, createSeededRng(Math.floor(Math.random() * 1e9)));
      return { ok: true, state };
    }

    case 'add_bot': {
      if (state.phase !== 'lobby') return fail('Game already started');
      if (!player.isHost) return fail('Only host can add bots');
      if (state.players.length >= state.config.maxPlayers) return fail('Room is full');
      let n = 1;
      while (state.players.some((p) => p.name === `Bot ${n}`)) n++;
      const free = PLAYER_COLORS.findIndex((c) => !state.players.some((p) => p.color === c));
      const bot = createPlayer(makeId('bot'), `Bot ${n}`, free, { isBot: true });
      state.players.push(bot);
      addLog(state, 'log.player_joined', bot.id);
      return { ok: true, state };
    }

    case 'remove_bot':
      if (state.phase !== 'lobby') return fail('Game already started');
      if (!player.isHost) return fail('Only host can remove bots');
      state.players = state.players.filter((p) => !(p.id === action.botId && p.isBot));
      return { ok: true, state };

    case 'start_game': {
      if (state.phase !== 'lobby') return fail('Game already started');
      if (!player.isHost) return fail('Only host can start');
      if (state.players.length < 2) return fail('Need at least 2 players');
      const forward = state.players.map((p) => p.id);
      const back = state.config.draftMode === 'snake' ? [...forward].reverse() : forward;
      state.setupOrder = [...forward, ...back];
      state.setupStep = 0;
      state.currentPlayerIndex = 0;
      state.turnPlayerIndex = 0;
      state.phase = 'setup_settlement_1';
      state.turnNumber = 0;
      state.devDeck = createDevDeck(state.config, createSeededRng(Math.floor(Math.random() * 1e9)));
      setTurnTimer(state);
      addLog(state, 'log.setup_started');
      return { ok: true, state, sound: 'your_turn' };
    }

    case 'build_settlement': {
      const isSetup = state.phase === 'setup_settlement_1' || state.phase === 'setup_settlement_2';
      if (!isSetup && !building) return fail('Cannot build settlement now');
      if (!isMyTurn) return fail('Not your turn');
      // Cities & Knights: the second starting piece is a city.
      const asCity = ck && state.phase === 'setup_settlement_2';
      if (!asCity && player.settlementsLeft <= 0) return fail('No settlements left');
      if (!isValidSettlementVertex(state, playerId, action.vertexId, isSetup)) return fail('Invalid settlement location');
      if (!isSetup && !canAfford(player.resources, COSTS.settlement)) return fail('Insufficient resources');
      if (!isSetup) payCost(player, COSTS.settlement);

      const v = state.vertices[action.vertexId];
      v.building = { ownerId: playerId, type: asCity ? 'city' : 'settlement' };
      if (asCity) player.citiesLeft -= 1;
      else player.settlementsLeft -= 1;

      if (state.config.enableSeafarers) {
        for (const hId of v.hexIds) {
          const island = isLand(state, hId) ? state.hexes[hId].islandId : undefined;
          if (!island || player.islandsVisited.includes(island)) continue;
          player.islandsVisited.push(island);
          if (!isSetup) {
            player.vpBonus += 2;
            addLog(state, 'log.island_bonus', playerId);
          }
        }
      }
      if (state.phase === 'setup_settlement_2') {
        for (const hId of v.hexIds) {
          const terrain = state.hexes[hId].terrain;
          if ((ALL_RESOURCES as string[]).includes(terrain)) gain(state, player, terrain as Resource, 1);
        }
      }
      addLog(state, asCity ? 'log.built_city' : 'log.built_settlement', playerId);
      updateAwards(state);
      sound = asCity ? 'build_city' : 'build_settlement';
      if (isSetup) {
        state.setupVertexId = action.vertexId;
        state.setupStep++;
        state.phase = state.phase === 'setup_settlement_1' ? 'setup_road_1' : 'setup_road_2';
        return { ok: true, state, sound };
      }
      return done();
    }

    case 'build_city': {
      if (!building) return fail('Cannot build city now');
      const v = state.vertices[action.vertexId];
      if (v?.building?.ownerId !== playerId || v.building.type !== 'settlement') return fail('Must upgrade your own settlement');
      if (player.citiesLeft <= 0) return fail('No cities left');
      if (!canAfford(player.resources, COSTS.city)) return fail('Insufficient resources');
      payCost(player, COSTS.city);
      v.building = { ownerId: playerId, type: 'city' };
      player.citiesLeft -= 1;
      player.settlementsLeft += 1;
      addLog(state, 'log.built_city', playerId);
      sound = 'build_city';
      return done();
    }

    case 'build_wall': {
      if (!ck || !building) return fail('Cannot build a wall now');
      if (!improvableVertices(state, playerId).includes(action.vertexId)) return fail('Choose one of your cities');
      if (buildingsOf(state, playerId).filter((v) => v.building!.wall).length >= 3) return fail('No walls left');
      if (!canAfford(player.resources, COSTS.wall)) return fail('Insufficient resources');
      payCost(player, COSTS.wall);
      state.vertices[action.vertexId].building!.wall = true;
      addLog(state, 'log.built_wall', playerId);
      sound = 'build_city';
      return done();
    }

    case 'build_road': {
      const isSetup = state.phase === 'setup_road_1' || state.phase === 'setup_road_2';
      const isFree = state.phase === 'road_building' && state.freeRoadsLeft > 0;
      if (!isMyTurn) return fail('Not your turn');
      if (!isSetup && !isFree && !building) return fail('Cannot build road now');
      const isShip = Boolean(action.isShip);
      if (!isValidRoadEdge(state, playerId, action.edgeId, isShip, isSetup)) return fail('Invalid road/ship placement');
      if (isShip ? player.shipsLeft <= 0 : player.roadsLeft <= 0) return fail(isShip ? 'No ships left' : 'No roads left');
      const cost = isShip ? COSTS.ship : COSTS.road;
      if (!isSetup && !isFree) {
        if (!canAfford(player.resources, cost)) return fail('Insufficient resources');
        payCost(player, cost);
      }
      const edge = state.edges[action.edgeId];
      edge.road = { ownerId: playerId, type: isShip ? 'ship' : 'road', builtThisTurn: true };
      if (isShip) player.shipsLeft -= 1;
      else player.roadsLeft -= 1;
      state.lastBuildEdgeByPlayer[playerId] = action.edgeId;
      addLog(state, isShip ? 'log.built_ship' : 'log.built_road', playerId);
      sound = isShip ? 'build_ship' : 'build_road';
      if (state.config.enableSeafarers && explore(state, player, edge)) sound = 'fog_discover';
      updateAwards(state);

      if (isSetup) {
        for (const [id, n] of Object.entries(state.pendingGoldChoices)) {
          const p = byId(state, id)!;
          for (const r of ALL_RESOURCES) if (gain(state, p, r, n)) break;
        }
        state.pendingGoldChoices = {};
        advanceSetup(state);
        return { ok: true, state, sound };
      }
      if (isFree) {
        state.freeRoadsLeft -= 1;
        if (state.freeRoadsLeft <= 0) state.phase = state.returnPhase;
      }
      if (Object.keys(state.pendingGoldChoices).length) {
        if (state.phase !== 'road_building') {
          state.returnPhase = state.phase;
          state.phase = 'gold_choice';
        }
      }
      return done();
    }

    case 'move_ship': {
      if (!mainTurn || !state.config.enableSeafarers) return fail('Cannot move ship now');
      if (player.shipMovedThisTurn) return fail('Only one ship may move per turn');
      if (!isMovableShip(state, playerId, action.fromEdgeId)) return fail('That ship cannot move');
      if (!shipDestinations(state, playerId, action.fromEdgeId).includes(action.toEdgeId)) return fail('Invalid destination');
      state.edges[action.fromEdgeId].road = null;
      const edge = state.edges[action.toEdgeId];
      edge.road = { ownerId: playerId, type: 'ship', builtThisTurn: true };
      player.shipMovedThisTurn = true;
      addLog(state, 'log.moved_ship', playerId);
      sound = explore(state, player, edge) ? 'fog_discover' : 'build_ship';
      updateAwards(state);
      if (Object.keys(state.pendingGoldChoices).length) {
        state.returnPhase = 'main';
        state.phase = 'gold_choice';
      }
      return done();
    }

    case 'roll_dice':
      if (state.phase !== 'roll' || !isMyTurn) return fail('Cannot roll now');
      sound = roll(state, player);
      return done();

    case 'discard_resources': {
      const needed = state.pendingDiscards[playerId] ?? 0;
      if (state.phase !== 'discard' || needed <= 0) return fail('No discard required');
      const bag = action.resources;
      if (!isCleanBag(bag) || bagSize(bag) !== needed) return fail(`Must discard exactly ${needed}`);
      if (!holds(player, bag)) return fail('Invalid discard amount');
      transfer(player, null, bag);
      delete state.pendingDiscards[playerId];
      addLog(state, 'log.discarded', playerId);
      if (!Object.keys(state.pendingDiscards).length) startRobber(state);
      return done();
    }

    case 'choose_gold_resource': {
      const needed = state.pendingGoldChoices[playerId] ?? 0;
      if (state.phase !== 'gold_choice' || needed <= 0) return fail('No gold choice pending');
      const bag = action.resources;
      const available = ALL_RESOURCES.reduce((a, r) => a + Math.max(0, bankCount(state, r)), 0);
      const count = Math.min(needed, available);
      if (!isCleanBag(bag) || bagSize(bag) !== count || ALL_COMMODITIES.some((c) => (bag as CardBag)[c])) return fail(`Must pick exactly ${count}`);
      if (!ALL_RESOURCES.every((r) => (bag[r] ?? 0) <= bankCount(state, r))) return fail('The bank does not have those cards');
      for (const r of ALL_RESOURCES) gain(state, player, r, bag[r] ?? 0);
      delete state.pendingGoldChoices[playerId];
      addLog(state, 'log.gold_picked', playerId);
      if (!Object.keys(state.pendingGoldChoices).length) state.phase = state.returnPhase === 'gold_choice' ? 'main' : state.returnPhase;
      sound = 'resources';
      return done();
    }

    case 'move_robber': {
      if (state.phase !== 'move_robber' || !isMyTurn) return fail('Cannot move robber now');
      const pirate = Boolean(action.isPirate);
      if (!robberHexes(state, playerId, pirate).includes(action.hexId)) return fail('The robber must move to a different, legal tile');
      const victims = robberVictims(state, action.hexId, playerId, pirate);
      const target = action.targetPlayerId ?? (victims.length === 1 ? victims[0] : undefined);
      if (victims.length && (!target || !victims.includes(target))) return fail('Choose a player to steal from');
      for (const h of Object.values(state.hexes)) {
        if (pirate) h.hasPirate = h.id === action.hexId;
        else h.hasRobber = h.id === action.hexId;
      }
      if (victims.length) steal(state, player, byId(state, target!)!);
      addLog(state, pirate ? 'log.moved_pirate' : 'log.moved_robber', playerId);
      state.phase = state.returnPhase;
      sound = 'robber';
      return done();
    }

    case 'buy_dev_card': {
      if (ck) return fail('Cities & Knights uses progress cards instead');
      if (!building) return fail('Cannot buy card now');
      if (!state.devDeck.length) return fail('Dev deck is empty');
      if (!canAfford(player.resources, COSTS.devCard)) return fail('Insufficient resources');
      payCost(player, COSTS.devCard);
      const type = state.devDeck.pop()!;
      player.devCards.push({ id: makeId('dev'), type, boughtTurn: state.turnNumber, played: false });
      if (type === 'victory_point') player.vpHidden += 1;
      addLog(state, 'log.bought_dev_card', playerId);
      sound = 'dev_card';
      return done();
    }

    case 'play_dev_card': {
      if (!isMyTurn || (state.phase !== 'main' && state.phase !== 'roll')) return fail('Cannot play card now');
      const card = player.devCards.find((c) => c.id === action.cardId);
      if (!card || card.played) return fail('Card unavailable');
      if (card.type === 'victory_point') return fail('Victory point cards count automatically');
      if (card.boughtTurn === state.turnNumber) return fail('Cannot play card bought this turn');
      if (player.devCardPlayedThisTurn) return fail('Already played a dev card this turn');
      const bankOk = (r?: Resource): r is Resource => Boolean(r) && ALL_RESOURCES.includes(r!);
      if (card.type === 'year_of_plenty') {
        if (!bankOk(action.resource) || !bankOk(action.resource2)) return fail('Choose two resources');
        const need = action.resource === action.resource2 ? 2 : 1;
        if (bankCount(state, action.resource) < need || bankCount(state, action.resource2) < 1) return fail('The bank does not have those cards');
      }
      if (card.type === 'monopoly' && !bankOk(action.resource)) return fail('Choose a resource');
      card.played = true;
      player.devCardPlayedThisTurn = true;
      sound = 'dev_card';

      if (card.type === 'knight') {
        player.knightsPlayed += 1;
        state.returnPhase = state.phase; // a knight played before rolling still requires the roll
        state.phase = 'move_robber';
        addLog(state, 'log.played_knight', playerId);
        updateAwards(state);
        sound = 'knight';
      } else if (card.type === 'road_building') {
        if (player.roadsLeft + (state.config.enableSeafarers ? player.shipsLeft : 0) > 0) {
          state.returnPhase = state.phase;
          state.phase = 'road_building';
          state.freeRoadsLeft = 2;
        }
        addLog(state, 'log.played_road_building', playerId);
      } else if (card.type === 'year_of_plenty') {
        gain(state, player, action.resource!, 1);
        gain(state, player, action.resource2!, 1);
        addLog(state, 'log.played_yop', playerId);
        sound = 'resources';
      } else {
        for (const other of state.players) {
          if (other.id !== playerId) transfer(other, player, { [action.resource!]: other.resources[action.resource!] });
        }
        addLog(state, 'log.played_monopoly', playerId);
        sound = 'resources';
      }
      return done();
    }

    case 'play_progress': {
      if (!ck || !isMyTurn || (state.phase !== 'main' && state.phase !== 'roll')) return fail('Cannot play card now');
      const i = player.progressCards.findIndex((c) => c.id === action.cardId);
      const card = player.progressCards[i];
      if (!card || card.type === 'hidden') return fail('Card unavailable');
      if (state.phase === 'roll' && card.type !== 'alchemist') return fail('Roll the dice first');
      player.progressCards.splice(i, 1);
      const error = playProgress(state, player, card.type, action.params ?? {});
      if (error) return fail(error);
      state.progressDecks[card.track].push(card.type);
      addLog(state, 'log.played_progress', playerId);
      updateAwards(state);
      sound = 'dev_card';
      return done();
    }

    case 'discard_progress': {
      // A fifth progress card must be played or put back before the turn ends.
      const i = player.progressCards.findIndex((c) => c.id === action.cardId);
      const card = player.progressCards[i];
      if (!mainTurn || player.progressCards.length <= 4 || !card || card.type === 'hidden') return fail('Cannot discard that card');
      player.progressCards.splice(i, 1);
      state.progressDecks[card.track].push(card.type);
      return done();
    }

    case 'resolve_pending': {
      if (state.phase !== 'pending') return fail('Nothing to decide');
      const error = resolvePending(state, player, action.params ?? {});
      if (error) return fail(error);
      return done();
    }

    case 'upgrade_city_improvement': {
      if (!ck || !mainTurn) return fail('Not your turn');
      const error = improve(state, player, action.track);
      if (error) return fail(error);
      sound = 'build_city';
      return done();
    }

    case 'build_knight': {
      if (!ck || !building) return fail('Cannot build a knight now');
      if (!knightSpots(state, playerId).includes(action.vertexId)) return fail('Must connect to your road');
      if (knightsAtLevel(state, playerId, 1) >= 2) return fail('No basic knights left');
      if (!canAfford(player.resources, COSTS.knight)) return fail('Insufficient resources');
      payCost(player, COSTS.knight);
      placeKnight(state, playerId, action.vertexId, 1, false);
      addLog(state, 'log.built_knight', playerId);
      updateAwards(state);
      sound = 'knight';
      return done();
    }

    case 'activate_knight': {
      if (!ck || !building) return fail('Cannot activate knight');
      const k = state.vertices[action.vertexId]?.knight;
      if (!k || k.ownerId !== playerId || k.active) return fail('Invalid knight');
      if (!canAfford(player.resources, COSTS.activateKnight)) return fail('Need 1 wheat');
      payCost(player, COSTS.activateKnight);
      k.active = true;
      k.activatedThisTurn = true;
      addLog(state, 'log.activated_knight', playerId);
      sound = 'knight';
      return done();
    }

    case 'promote_knight': {
      if (!ck || !building) return fail('Cannot promote knight');
      if (!canPromote(state, playerId, action.vertexId)) return fail('That knight cannot be promoted');
      if (!canAfford(player.resources, COSTS.knight)) return fail('Need sheep + ore');
      payCost(player, COSTS.knight);
      const k = state.vertices[action.vertexId].knight!;
      k.level = (k.level + 1) as 2 | 3;
      k.promotedThisTurn = true;
      addLog(state, 'log.promoted_knight', playerId);
      sound = 'knight';
      return done();
    }

    case 'move_knight': {
      if (!ck || !mainTurn) return fail('Cannot move a knight now');
      const k = state.vertices[action.fromVertexId]?.knight;
      if (!k || k.ownerId !== playerId || !k.active || k.activatedThisTurn) return fail('That knight cannot act yet');
      if (!knightDestinations(state, playerId, action.fromVertexId).includes(action.toVertexId)) return fail('Invalid destination');
      const moved = { ...k, active: false };
      state.vertices[action.fromVertexId].knight = null;
      if (state.vertices[action.toVertexId].knight) displace(state, action.toVertexId);
      state.vertices[action.toVertexId].knight = moved;
      addLog(state, 'log.moved_knight', playerId);
      updateAwards(state);
      sound = 'knight';
      return done();
    }

    case 'chase_robber': {
      if (!ck || !mainTurn) return fail('Cannot chase the robber now');
      const v = state.vertices[action.vertexId];
      const k = v?.knight;
      if (!k || k.ownerId !== playerId || !k.active || k.activatedThisTurn) return fail('That knight cannot act yet');
      if (!v.hexIds.some((h) => state.hexes[h].hasRobber || state.hexes[h].hasPirate)) return fail('The robber is not next to this knight');
      if (state.barbarianAttacks === 0) return fail('The robber cannot move before the first barbarian attack');
      k.active = false;
      state.returnPhase = 'main';
      state.phase = 'move_robber';
      sound = 'knight';
      return done();
    }

    case 'maritime_trade': {
      if (!mainTurn) return fail('Cannot trade now');
      const { give, receive } = action;
      if (!ALL_CARDS.includes(give) || !ALL_CARDS.includes(receive) || give === receive) return fail('Invalid trade');
      const ratio = getPlayerTradeRatio(state, playerId, give);
      if (cardCount(player, give) < ratio) return fail('Insufficient resources');
      if (bankCount(state, receive) < 1) return fail('The bank does not have those cards');
      transfer(player, null, { [give]: ratio });
      changeCard(player, receive, 1);
      addLog(state, 'log.bank_trade', playerId);
      sound = 'trade_accept';
      return done();
    }

    case 'create_trade': {
      if (state.phase !== 'main') return fail('Cannot trade now');
      const { offer, request } = action;
      if (!isCleanBag(offer) || !isCleanBag(request) || !bagSize(offer) || !bagSize(request)) {
        return fail('Both sides of a trade need cards');
      }
      if (ALL_CARDS.some((c) => offer[c] && request[c])) return fail('Cannot trade a card for itself');
      if (!holds(player, offer)) return fail('Insufficient resources to offer');
      // Every domestic trade has to involve the player whose turn it is.
      const to = isMyTurn ? action.toPlayerId ?? null : state.players[state.turnPlayerIndex].id;
      state.tradeOffers = state.tradeOffers.filter((o) => !(o.fromPlayerId === playerId && o.status === 'open'));
      state.tradeOffers.push({
        id: makeId('tr'),
        fromPlayerId: playerId,
        toPlayerId: to,
        offer,
        request,
        declinedBy: [],
        status: 'open',
        isCounter: !isMyTurn,
        parentOfferId: action.parentOfferId,
      });
      if (state.tradeOffers.length > 10) state.tradeOffers.shift();
      addLog(state, isMyTurn ? 'log.trade_offer' : 'log.trade_counter', playerId);
      sound = isMyTurn ? 'trade_offer' : 'trade_counter';
      return done();
    }

    case 'respond_trade': {
      const offer = state.tradeOffers.find((o) => o.id === action.offerId && o.status === 'open');
      if (!offer) return fail('Trade offer not found');
      if (action.decision === 'cancel') {
        if (offer.fromPlayerId !== playerId) return fail('Only sender can cancel');
        offer.status = 'cancelled';
        return { ok: true, state };
      }
      if (offer.fromPlayerId === playerId || (offer.toPlayerId && offer.toPlayerId !== playerId)) return fail('This offer is not for you');
      if (action.decision === 'decline') {
        if (!offer.declinedBy.includes(playerId)) offer.declinedBy.push(playerId);
        const eligible = offer.toPlayerId ? 1 : state.players.length - 1;
        if (offer.declinedBy.length >= eligible) offer.status = 'declined';
        return { ok: true, state };
      }
      if (state.phase !== 'main') return fail('Cannot trade now');
      const sender = byId(state, offer.fromPlayerId)!;
      const turnId = state.players[state.turnPlayerIndex].id;
      if (turnId !== playerId && turnId !== sender.id) return fail('Cannot trade now');
      if (!holds(sender, offer.offer)) return fail('Sender lacks resources');
      if (!holds(player, offer.request)) return fail('You lack requested resources');
      transfer(sender, player, offer.offer);
      transfer(player, sender, offer.request);
      offer.status = 'accepted';
      for (const o of state.tradeOffers) if (o.status === 'open') o.status = 'cancelled';
      addLog(state, 'log.trade_accepted', playerId, { from: sender.name });
      sound = 'trade_accept';
      return done();
    }

    case 'pass_special_build':
      if (state.phase !== 'special_build' || !isMyTurn) return fail('Not in special build phase');
      advanceSpecialBuild(state);
      return done();

    case 'end_turn': {
      // Road building can be abandoned when nothing more can be placed.
      if (isMyTurn && state.phase === 'road_building') {
        state.phase = state.returnPhase;
        state.freeRoadsLeft = 0;
        return done();
      }
      if (!mainTurn) return fail('Complete current phase before ending turn');
      if (player.progressCards.length > 4) return fail('Play progress cards down to 4 first');
      player.hasRolled = false;
      player.devCardPlayedThisTurn = false;
      player.shipMovedThisTurn = false;
      player.merchantFleet = [];
      for (const e of Object.values(state.edges)) if (e.road) e.road.builtThisTurn = false;
      for (const v of Object.values(state.vertices)) {
        if (v.knight) v.knight.activatedThisTurn = v.knight.promotedThisTurn = false;
      }
      state.tradeOffers = [];
      sound = 'your_turn';
      if (state.config.specialBuildPhase && state.players.length >= 5) {
        const n = state.players.length;
        state.specialBuildQueue = Array.from({ length: n - 1 }, (_, i) => state.players[(state.turnPlayerIndex + i + 1) % n].id);
        advanceSpecialBuild(state);
      } else {
        moveToNextPlayerTurn(state);
      }
      return done(); // the next player may already hold the winning points
    }

    default:
      return fail('Unknown action');
  }
}

/* --------------------------------------------------------------------- view */

/** The state as one player is allowed to see it: other hands and the decks stay secret. */
export function viewFor(state: GameState, viewerId: string): GameState {
  const view = JSON.parse(JSON.stringify(state)) as GameState;
  view.bank = Object.fromEntries(ALL_CARDS.map((c) => [c, bankCount(state, c)])) as Record<Card, number>;
  const peek = state.pending.find((c) => c.playerId === viewerId && (c.kind === 'spy_pick' || c.kind === 'master_pick'));
  for (const p of view.players) {
    p.handCount = handSize(p);
    if (p.id === viewerId || state.phase === 'finished') continue;
    const revealed = peek?.otherId === p.id;
    if (!(revealed && peek.kind === 'master_pick')) {
      p.resources = emptyHand();
      p.commodities = { cloth: 0, coin: 0, paper: 0 };
    }
    if (!(revealed && peek.kind === 'spy_pick')) {
      p.progressCards = p.progressCards.map((c) => ({ ...c, type: 'hidden' as const }));
    }
    p.devCards = p.devCards.map((c) => (c.played ? c : { ...c, type: 'knight' as const }));
    p.vpHidden = 0;
  }
  view.devDeck = view.devDeck.map(() => 'knight' as const);
  view.diceBag = [];
  view.progressDecks = { trade: [], politics: [], science: [] };
  return view;
}
