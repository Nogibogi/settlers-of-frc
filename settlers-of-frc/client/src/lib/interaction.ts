import {
  canPromote,
  improvableVertices,
  isMovableShip,
  isValidRoadEdge,
  isValidSettlementVertex,
  knightDestinations,
  knightSpots,
  knightsOf,
  openRoads,
  robberHexes,
  shipDestinations,
  type GameState,
  type ProgressParams,
} from '@settlers-frc/shared';
import type { Targets } from '../components/HexBoard';

/** The action the player has picked and is now aiming on the board. */
export type Mode =
  | { kind: 'none' }
  | { kind: 'road' | 'ship' | 'settlement' | 'city' | 'knight' | 'wall' | 'moveShip' }
  | { kind: 'moveShipTo'; from: string }
  | { kind: 'moveKnight'; from: string }
  | { kind: 'progress'; cardId: string; card: string; params: ProgressParams };

export interface Aim {
  targets: Targets;
  hint?: string;
}

export function aim(state: GameState, me: string, mode: Mode, setupShip: boolean): Aim {
  const none: Aim = { targets: {} };
  const vertexIds = Object.keys(state.vertices);
  const edgeIds = Object.keys(state.edges);
  const roads = (ship: boolean, setup = false) => edgeIds.filter((e) => isValidRoadEdge(state, me, e, ship, setup));
  const mine = Object.values(state.vertices).filter((v) => v.building?.ownerId === me);
  const vertex = (ids: string[], hint = 'hint.vertex'): Aim => ({ targets: { vertices: ids }, hint });
  const isTurn = state.players[state.currentPlayerIndex]?.id === me;

  if (state.phase === 'pending') {
    const c = state.pending.find((x) => x.playerId === me);
    if (!c) return none;
    if (c.kind === 'pillage_city') return vertex(mine.filter((v) => v.building!.type === 'city' && !v.building!.isMetropolis).map((v) => v.id));
    if (c.kind === 'remove_knight') return vertex(knightsOf(state, me).map((v) => v.id));
    if (c.kind === 'place_knight') return vertex(knightSpots(state, me));
    if (c.kind === 'relocate_knight') return vertex(knightSpots(state, me));
    return none;
  }
  if (!isTurn) return none;

  if (state.phase === 'setup_settlement_1' || state.phase === 'setup_settlement_2') {
    const city = state.config.enableCitiesKnights && state.phase === 'setup_settlement_2';
    return vertex(vertexIds.filter((v) => isValidSettlementVertex(state, me, v, true)), city ? 'hint.city_setup' : 'hint.settlement');
  }
  if (state.phase === 'setup_road_1' || state.phase === 'setup_road_2') {
    const land = roads(false, true);
    const ship = setupShip || !land.length;
    return { targets: { edges: ship ? roads(true, true) : land, ship }, hint: 'hint.road' };
  }
  if (state.phase === 'road_building') {
    const ship = mode.kind === 'ship';
    return { targets: { edges: roads(ship), ship }, hint: 'hint.road' };
  }
  if (state.phase === 'move_robber') {
    return { targets: { hexes: [...robberHexes(state, me), ...robberHexes(state, me, true)] }, hint: 'hint.robber' };
  }

  switch (mode.kind) {
    case 'road':
    case 'ship':
      return { targets: { edges: roads(mode.kind === 'ship'), ship: mode.kind === 'ship' }, hint: 'hint.road' };
    case 'settlement':
      return vertex(vertexIds.filter((v) => isValidSettlementVertex(state, me, v, false)), 'hint.settlement');
    case 'city':
      return vertex(mine.filter((v) => v.building!.type === 'settlement').map((v) => v.id), 'hint.city');
    case 'wall':
      return vertex(improvableVertices(state, me));
    case 'knight':
      return vertex(knightSpots(state, me));
    case 'moveShip':
      return { targets: { edges: edgeIds.filter((e) => isMovableShip(state, me, e)), ship: true }, hint: 'hint.road' };
    case 'moveShipTo':
      return { targets: { edges: shipDestinations(state, me, mode.from), ship: true }, hint: 'hint.road' };
    case 'moveKnight':
      return vertex(knightDestinations(state, me, mode.from));
    case 'progress': {
      const { card, params } = mode;
      if (card === 'engineer') return vertex(improvableVertices(state, me));
      if (card === 'medicine') return vertex(mine.filter((v) => v.building!.type === 'settlement').map((v) => v.id));
      if (card === 'smith') return vertex(knightsOf(state, me).map((v) => v.id).filter((v) => v !== params.vertexId && canPromote(state, me, v)));
      if (card === 'intrigue') {
        const ids = Object.values(state.vertices)
          .filter((v) => v.knight && v.knight.ownerId !== me && v.edgeIds.some((e) => state.edges[e].road?.ownerId === me))
          .map((v) => v.id);
        return vertex(ids);
      }
      if (card === 'diplomat') return { targets: { edges: openRoads(state) }, hint: 'hint.road' };
      const hexes = Object.values(state.hexes);
      if (card === 'bishop') return { targets: { hexes: robberHexes(state, me) }, hint: 'hint.robber' };
      if (card === 'merchant') {
        const near = new Set(mine.flatMap((v) => v.hexIds));
        const ok = hexes.filter((h) => near.has(h.id) && !['water', 'desert', 'fog', 'gold'].includes(h.terrain));
        return { targets: { hexes: ok.map((h) => h.id) }, hint: 'hint.hex' };
      }
      if (card === 'inventor') {
        const ok = hexes.filter((h) => h.number && ![2, 6, 8, 12].includes(h.number) && h.id !== params.hexId);
        return { targets: { hexes: ok.map((h) => h.id) }, hint: 'hint.hex' };
      }
      return none;
    }
    default: {
      // Idle: your own knights are clickable during your turn.
      if (state.phase !== 'main' || !state.config.enableCitiesKnights) return none;
      return { targets: { vertices: knightsOf(state, me).map((v) => v.id) } };
    }
  }
}
