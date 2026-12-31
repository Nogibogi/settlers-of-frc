export type Language = 'he' | 'en';

export type GameMode =
  | 'base'
  | 'expansion'
  | 'seafarers'
  | 'cities_knights'
  | 'custom';

export type Resource = 'wood' | 'brick' | 'sheep' | 'wheat' | 'ore';
export type Commodity = 'cloth' | 'coin' | 'paper';
export type Card = Resource | Commodity;
export type CardBag = Partial<Record<Card, number>>;

export type ProgressCardType =
  | 'alchemist' | 'crane' | 'engineer' | 'inventor' | 'irrigation' | 'medicine' | 'mining' | 'printer' | 'road_building_p' | 'smith'
  | 'bishop' | 'constitution' | 'deserter' | 'diplomat' | 'intrigue' | 'saboteur' | 'spy' | 'warlord' | 'wedding'
  | 'commercial_harbor' | 'master_merchant' | 'merchant' | 'merchant_fleet' | 'resource_monopoly' | 'trade_monopoly';

export interface ProgressCard {
  id: string;
  type: ProgressCardType | 'hidden';
  track: ProgressTrack;
}

export type PendingKind =
  | 'give_cards' | 'give_commodity' | 'discard_progress' | 'pillage_city' | 'relocate_knight'
  | 'remove_knight' | 'place_knight' | 'aqueduct' | 'defender_draw' | 'spy_pick' | 'master_pick';

export interface PendingChoice {
  playerId: string;
  kind: PendingKind;
  count: number;
  /** Who receives the cards, or whose cards are being picked. */
  otherId?: string;
  resource?: Resource;
  level?: 1 | 2 | 3;
  active?: boolean;
  fromVertexId?: string;
}
export type TileTerrain =
  | Resource
  | 'desert'
  | 'water'
  | 'gold'
  | 'fog';

export type DevCardType =
  | 'knight'
  | 'victory_point'
  | 'road_building'
  | 'year_of_plenty'
  | 'monopoly';

export type ProgressTrack = 'trade' | 'politics' | 'science';

export type PortType = Resource | 'any';

export type PlayerColor =
  | '#E74C3C' // Coral Red
  | '#3B82F6' // Sky Blue
  | '#F59E0B' // Amber Gold
  | '#10B981' // Emerald Green
  | '#A855F7' // Soft Violet
  | '#F97316'; // Warm Orange

export const PLAYER_COLORS: PlayerColor[] = [
  '#E74C3C',
  '#3B82F6',
  '#F59E0B',
  '#10B981',
  '#A855F7',
  '#F97316',
];

export const ALL_RESOURCES: Resource[] = ['wood', 'brick', 'sheep', 'wheat', 'ore'];
export const ALL_COMMODITIES: Commodity[] = ['cloth', 'coin', 'paper'];

export type DiceMode = 'classic' | 'balanced';
export type DraftMode = 'snake' | 'reverse';

export interface GameConfig {
  mode: GameMode;
  maxPlayers: number; // 2..6
  victoryPoints: number; // default 10 (12 seafarers, 13 C&K)
  turnTimerSeconds: number; // 0 = disabled, 30..180
  diceMode: DiceMode;
  draftMode: DraftMode;
  friendlyRobber: boolean;
  hideBankCards?: boolean;
  specialBuildPhase: boolean; // 5-6p expansion
  enableSeafarers: boolean;
  enableCitiesKnights: boolean;
  mapId?: string;
  mapSeed?: number;
}

export interface MapDefinition {
  id: string;
  mode: GameMode;
  nameHe: string;
  nameEn: string;
  icon: string;
  radius: 2 | 3 | 4;
  shape:
    | 'classic'
    | 'gold_rush'
    | 'volcano'
    | 'lake'
    | 'diamond'
    | 'twin'
    | 'oasis'
    | 'ring'
    | 'crossroads'
    | 'frontier'
    | 'four_islands'
    | 'archipelago'
    | 'fog_islands'
    | 'gold_reef'
    | 'atoll'
    | 'pirate_cove';
  extraGold?: number;
  fogCount?: number;
}

export interface HexTile {
  id: string;
  q: number;
  r: number;
  terrain: TileTerrain;
  number: number | null;
  hasRobber: boolean;
  hasPirate: boolean;
  isFog?: boolean;
  islandId?: number;
  vertexIds: string[];
  edgeIds: string[];
}

export interface Port {
  id: string;
  edgeId: string;
  vertexIds: [string, string];
  type: PortType;
  ratio: 2 | 3;
}

export interface Building {
  ownerId: string;
  type: 'settlement' | 'city';
  isMetropolis?: ProgressTrack;
  wall?: boolean;
}

export interface KnightPiece {
  id: string;
  ownerId: string;
  level: 1 | 2 | 3;
  active: boolean;
  activatedThisTurn: boolean;
  promotedThisTurn: boolean;
}

export interface Vertex {
  id: string;
  vx: number; // exact integer coord
  vy: number; // exact integer coord
  hexIds: string[];
  neighborVertexIds: string[];
  edgeIds: string[];
  building: Building | null;
  knight: KnightPiece | null;
  port: PortType | null;
}

export interface RoadPiece {
  ownerId: string;
  type: 'road' | 'ship';
  builtThisTurn?: boolean;
}

export interface Edge {
  id: string;
  v1: string;
  v2: string;
  hexIds: string[];
  isWaterEdge: boolean;
  isCoastEdge: boolean;
  road: RoadPiece | null;
}

export interface HandResources {
  wood: number;
  brick: number;
  sheep: number;
  wheat: number;
  ore: number;
}

export interface HandCommodities {
  cloth: number;
  coin: number;
  paper: number;
}

export interface CityImprovements {
  trade: number; // 0..5 (cloth)
  politics: number; // 0..5 (coin)
  science: number; // 0..5 (paper)
}

export interface DevCard {
  id: string;
  type: DevCardType;
  boughtTurn: number;
  played: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  color: PlayerColor;
  isBot: boolean;
  connected: boolean;
  isHost: boolean;
  avatar?: string;
  resources: HandResources;
  commodities: HandCommodities;
  devCards: DevCard[];
  improvements: CityImprovements;
  knightsPlayed: number;
  longestRoadLength: number;
  vpHidden: number;
  vpBonus: number; // Islands bonus, Defender of Catan, Metropolis
  settlementsLeft: number;
  citiesLeft: number;
  roadsLeft: number;
  shipsLeft: number;
  islandsVisited: number[];
  hasRolled: boolean;
  devCardPlayedThisTurn: boolean;
  progressCards: ProgressCard[];
  shipMovedThisTurn: boolean;
  merchantFleet: Card[];
  /** Set only in the per-player view, where other hands are hidden. */
  handCount?: number;
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string | null; // null = open to all
  offer: CardBag;
  request: CardBag;
  declinedBy: string[];
  status: 'open' | 'accepted' | 'declined' | 'cancelled';
  isCounter?: boolean;
  parentOfferId?: string;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  playerId?: string;
  key: string;
  params?: Record<string, string | number>;
}

export type GamePhase =
  | 'lobby'
  | 'setup_settlement_1'
  | 'setup_road_1'
  | 'setup_settlement_2'
  | 'setup_road_2'
  | 'roll'
  | 'discard'
  | 'move_robber'
  | 'main'
  | 'road_building'
  | 'gold_choice'
  | 'special_build'
  | 'pending'
  | 'finished';

export interface DiceState {
  d1: number;
  d2: number;
  total: number;
  eventDie?: 'barbarian' | 'trade' | 'politics' | 'science';
}

export interface GameState {
  roomId: string;
  roomCode: string;
  config: GameConfig;
  phase: GamePhase;
  turnNumber: number;
  currentPlayerIndex: number;
  setupOrder: string[];
  setupStep: number;
  dice: DiceState | null;
  diceBag: number[]; // used when diceMode === 'balanced'
  hexes: Record<string, HexTile>;
  vertices: Record<string, Vertex>;
  edges: Record<string, Edge>;
  ports: Port[];
  players: PlayerState[];
  devDeck: DevCardType[];
  longestRoadOwnerId: string | null;
  largestArmyOwnerId: string | null;
  metropolisOwners: Partial<Record<ProgressTrack, string>>;
  barbarianPosition: number; // 0..7 in Cities & Knights
  tradeOffers: TradeOffer[];
  pendingDiscards: Record<string, number>; // playerId -> count required
  pendingGoldChoices: Record<string, number>; // playerId -> count to pick
  freeRoadsLeft: number;
  lastBuildEdgeByPlayer: Record<string, string>;
  specialBuildQueue: string[];
  returnPhaseAfterSpecial?: GamePhase;
  turnEndsAt: number | null; // unix ms
  winnerId: string | null;
  logs: LogEntry[];
  /** Index of the player whose turn it is (differs from currentPlayerIndex during special building). */
  turnPlayerIndex: number;
  returnPhase: GamePhase;
  pending: PendingChoice[];
  rollContinuation: boolean;
  barbarianAttacks: number;
  progressDecks: Record<ProgressTrack, ProgressCardType[]>;
  merchant: { hexId: string; ownerId: string } | null;
  setupVertexId: string | null;
  /** Filled in the per-player view. */
  bank?: Record<Card, number>;
}

export type GameAction =
  | { type: 'start_game' }
  | { type: 'update_config'; config: Partial<GameConfig> }
  | { type: 'add_bot' }
  | { type: 'remove_bot'; botId: string }
  | { type: 'roll_dice' }
  | { type: 'build_settlement'; vertexId: string }
  | { type: 'build_city'; vertexId: string }
  | { type: 'build_wall'; vertexId: string }
  | { type: 'build_road'; edgeId: string; isShip?: boolean }
  | { type: 'move_ship'; fromEdgeId: string; toEdgeId: string }
  | { type: 'buy_dev_card' }
  | { type: 'play_dev_card'; cardId: string; resource?: Resource; resource2?: Resource }
  | { type: 'play_progress'; cardId: string; params?: ProgressParams }
  | { type: 'resolve_pending'; params: ProgressParams }
  | { type: 'discard_progress'; cardId: string }
  | { type: 'upgrade_city_improvement'; track: ProgressTrack }
  | { type: 'build_knight'; vertexId: string }
  | { type: 'activate_knight'; vertexId: string }
  | { type: 'promote_knight'; vertexId: string }
  | { type: 'move_knight'; fromVertexId: string; toVertexId: string }
  | { type: 'chase_robber'; vertexId: string }
  | { type: 'discard_resources'; resources: CardBag }
  | { type: 'choose_gold_resource'; resources: Partial<HandResources> }
  | { type: 'move_robber'; hexId: string; targetPlayerId?: string; isPirate?: boolean }
  | { type: 'maritime_trade'; give: Card; receive: Card }
  | { type: 'create_trade'; offer: CardBag; request: CardBag; toPlayerId?: string | null; parentOfferId?: string }
  | { type: 'respond_trade'; offerId: string; decision: 'accept' | 'decline' | 'cancel' }
  | { type: 'end_turn' }
  | { type: 'pass_special_build' };

export interface ProgressParams {
  d1?: number;
  d2?: number;
  track?: ProgressTrack;
  vertexId?: string;
  vertexId2?: string;
  hexId?: string;
  hexId2?: string;
  edgeId?: string;
  targetId?: string;
  card?: Card;
  cards?: CardBag;
  progressId?: string;
}

export interface ClientRoomSummary {
  roomCode: string;
  playerName: string;
  playerId: string;
  reconnectToken: string;
}

export type ActionResult =
  | { ok: true; state: GameState; sound?: SoundEvent }
  | { ok: false; error: string };

export type SoundEvent =
  | 'dice'
  | 'resources'
  | 'build_road'
  | 'build_settlement'
  | 'build_city'
  | 'build_ship'
  | 'trade_offer'
  | 'trade_counter'
  | 'trade_accept'
  | 'dev_card'
  | 'robber'
  | 'knight'
  | 'your_turn'
  | 'victory'
  | 'fog_discover'
  | 'barbarian';

export interface ServerToClientEvents {
  room_state: (state: GameState) => void;
  sound_event: (event: SoundEvent) => void;
  error_toast: (message: string) => void;
  session_assigned: (payload: { playerId: string; reconnectToken: string; roomCode: string }) => void;
}

export interface ClientToServerEvents {
  create_room: (payload: { playerName: string; avatar?: string; config?: Partial<GameConfig>; solo?: boolean }, cb?: (res: { ok: boolean; roomCode?: string; error?: string }) => void) => void;
  join_room: (payload: { roomCode: string; playerName: string; avatar?: string; reconnectToken?: string }, cb?: (res: { ok: boolean; error?: string }) => void) => void;
  leave_room: () => void;
  game_action: (action: GameAction, cb?: (res: { ok: boolean; error?: string }) => void) => void;
}
