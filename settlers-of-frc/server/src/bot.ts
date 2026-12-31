import {
  ALL_CARDS,
  ALL_RESOURCES,
  ALL_TRACKS,
  COSTS,
  applyAction,
  TRACK_COMMODITY,
  bankCount,
  canAfford,
  canPromote,
  cardCount,
  getPlayerTradeRatio,
  getPublicVictoryPoints,
  handSize,
  improvableVertices,
  isValidRoadEdge,
  isValidSettlementVertex,
  knightSpots,
  knightsOf,
  robberHexes,
  robberVictims,
  type Card,
  type CardBag,
  type GameAction,
  type GameState,
  type PlayerState,
  type ProgressParams,
} from '@settlers-frc/shared';

const pips = (n: number | null) => (n ? 6 - Math.abs(7 - n) : 0);

function scoreVertex(state: GameState, vId: string): number {
  const v = state.vertices[vId];
  const seen = new Set<string>();
  let score = v.port ? 2 : 0;
  for (const hId of v.hexIds) {
    const h = state.hexes[hId];
    if (['water', 'desert', 'fog'].includes(h.terrain)) continue;
    score += pips(h.number) * 2 + (seen.has(h.terrain) ? 0 : 3);
    seen.add(h.terrain);
  }
  return score;
}

/** Picks `count` cards, taking from the most plentiful piles first. */
function pickCards(p: PlayerState, count: number): CardBag {
  const bag: CardBag = {};
  for (let i = 0; i < count; i++) {
    const best = ALL_CARDS.map((c) => [c, cardCount(p, c) - (bag[c] ?? 0)] as const).sort((a, b) => b[1] - a[1])[0];
    if (best[1] <= 0) break;
    bag[best[0]] = (bag[best[0]] ?? 0) + 1;
  }
  return bag;
}

const bestSpot = (state: GameState, ids: string[]) => [...ids].sort((a, b) => scoreVertex(state, b) - scoreVertex(state, a))[0];

function decidePending(state: GameState, bot: PlayerState): GameAction | null {
  const c = state.pending.find((x) => x.playerId === bot.id);
  if (!c) return null;
  const act = (params: Extract<GameAction, { type: 'resolve_pending' }>['params']): GameAction => ({ type: 'resolve_pending', params });
  const other = state.players.find((p) => p.id === c.otherId);
  const empty = knightSpots(state, bot.id);
  switch (c.kind) {
    case 'give_cards':
      return act({ cards: pickCards(bot, Math.min(c.count, handSize(bot))) });
    case 'master_pick':
      return act({ cards: pickCards(other!, c.count) });
    case 'give_commodity':
      return act({ card: (['cloth', 'coin', 'paper'] as const).find((x) => bot.commodities[x] > 0) });
    case 'discard_progress':
      return act({ progressId: bot.progressCards[0].id });
    case 'spy_pick':
      return act({ progressId: other!.progressCards[0].id });
    case 'pillage_city':
      return act({ vertexId: Object.values(state.vertices).find((v) => v.building?.ownerId === bot.id && v.building.type === 'city' && !v.building.isMetropolis)!.id });
    case 'remove_knight':
      return act({ vertexId: knightsOf(state, bot.id).sort((a, b) => a.knight!.level - b.knight!.level)[0].id });
    case 'place_knight':
      return act({ vertexId: empty[0] });
    case 'relocate_knight': {
      // Try the candidates; the engine only accepts spots this knight can actually reach.
      const seen = new Set([c.fromVertexId!]);
      const queue = [c.fromVertexId!];
      while (queue.length) {
        const v = state.vertices[queue.shift()!];
        if (v.id !== c.fromVertexId && !v.building && !v.knight) return act({ vertexId: v.id });
        if (v.id !== c.fromVertexId && ((v.building && v.building.ownerId !== bot.id) || (v.knight && v.knight.ownerId !== bot.id))) continue;
        for (const eId of v.edgeIds) {
          const e = state.edges[eId];
          const next = e.v1 === v.id ? e.v2 : e.v1;
          if (e.road?.ownerId === bot.id && !seen.has(next)) {
            seen.add(next);
            queue.push(next);
          }
        }
      }
      return null;
    }
    case 'aqueduct':
      return act({ card: [...ALL_RESOURCES].sort((a, b) => bot.resources[a] - bot.resources[b]).find((r) => bankCount(state, r) > 0) ?? 'wood' });
    case 'defender_draw':
      return act({ track: ALL_TRACKS[0] });
  }
}

/** Forced decisions only: what is applied when a human's timer runs out. */
export function decideForcedAction(state: GameState, playerId: string): GameAction | null {
  const me = state.players.find((p) => p.id === playerId);
  if (!me) return null;
  const isTurn = state.players[state.currentPlayerIndex]?.id === playerId;

  if (state.phase === 'discard') {
    const n = state.pendingDiscards[playerId] ?? 0;
    return n ? { type: 'discard_resources', resources: pickCards(me, n) } : null;
  }
  if (state.phase === 'pending') return decidePending(state, me);
  if (state.phase === 'gold_choice') {
    let n = state.pendingGoldChoices[playerId] ?? 0;
    if (!n) return null;
    const pick: CardBag = {};
    for (const r of [...ALL_RESOURCES].sort((a, b) => me.resources[a] - me.resources[b])) {
      const take = Math.min(n, Math.max(0, bankCount(state, r)));
      if (take) pick[r] = take;
      n -= take;
    }
    return { type: 'choose_gold_resource', resources: pick };
  }
  if (!isTurn) return null;

  if (state.phase === 'setup_settlement_1' || state.phase === 'setup_settlement_2') {
    const spots = Object.keys(state.vertices).filter((v) => isValidSettlementVertex(state, playerId, v, true));
    return { type: 'build_settlement', vertexId: bestSpot(state, spots) };
  }
  if (state.phase === 'setup_road_1' || state.phase === 'setup_road_2') {
    for (const isShip of [false, true]) {
      const edge = Object.keys(state.edges).find((e) => isValidRoadEdge(state, playerId, e, isShip, true));
      if (edge) return { type: 'build_road', edgeId: edge, isShip };
    }
    return null;
  }
  if (state.phase === 'roll') return { type: 'roll_dice' };
  if (state.phase === 'move_robber') {
    let best: GameAction | null = null;
    let bestScore = -Infinity;
    for (const id of robberHexes(state, playerId)) {
      const h = state.hexes[id];
      let score = 0;
      for (const vId of h.vertexIds) {
        const b = state.vertices[vId].building;
        if (!b) continue;
        score += (b.ownerId === playerId ? -20 : getPublicVictoryPoints(state, b.ownerId) + 2) * (pips(h.number) + 1);
      }
      if (score > bestScore) {
        bestScore = score;
        best = { type: 'move_robber', hexId: id, targetPlayerId: robberVictims(state, id, playerId)[0] };
      }
    }
    return best;
  }
  if (state.phase === 'special_build') return { type: 'pass_special_build' };
  if (state.phase === 'main' && me.progressCards.length > 4) {
    return { type: 'discard_progress', cardId: me.progressCards[0].id };
  }
  return state.phase === 'main' || state.phase === 'road_building' ? { type: 'end_turn' } : null;
}

export function decideBotAction(state: GameState, botId: string): GameAction | null {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot || state.phase === 'lobby' || state.phase === 'finished') return null;
  const isTurn = state.players[state.currentPlayerIndex]?.id === botId;

  // Answer trade offers, including offers made on someone else's turn.
  const offer = state.tradeOffers.find(
    (o) => o.status === 'open' && o.fromPlayerId !== botId && (!o.toPlayerId || o.toPlayerId === botId) && !o.declinedBy.includes(botId)
  );
  if (offer && state.phase === 'main') {
    const give = ALL_CARDS.reduce((a, c) => a + (offer.request[c] ?? 0), 0);
    const get = ALL_CARDS.reduce((a, c) => a + (offer.offer[c] ?? 0), 0);
    const spare = ALL_CARDS.every((c) => !offer.request[c] || cardCount(bot, c) - offer.request[c]! >= 1);
    return { type: 'respond_trade', offerId: offer.id, decision: spare && get >= give ? 'accept' : 'decline' };
  }

  if (state.phase === 'road_building' && isTurn) {
    const edge = Object.keys(state.edges).find((e) => isValidRoadEdge(state, botId, e, false, false));
    return edge && bot.roadsLeft > 0 ? { type: 'build_road', edgeId: edge } : { type: 'end_turn' };
  }
  if (!isTurn || (state.phase !== 'main' && state.phase !== 'special_build')) return decideForcedAction(state, botId);

  if (state.phase === 'main') {
    const card = bot.devCards.find((c) => !c.played && c.type === 'knight' && c.boughtTurn < state.turnNumber);
    if (card && !bot.devCardPlayedThisTurn) return { type: 'play_dev_card', cardId: card.id };
    // Play any progress card that the rules accept right now.
    for (const c of bot.progressCards) {
      for (const params of botCardParams(state, bot, c.type)) {
        const action: GameAction = { type: 'play_progress', cardId: c.id, params };
        if (applyAction(state, botId, action).ok) return action;
      }
    }
    if (bot.progressCards.length > 4) return { type: 'discard_progress', cardId: bot.progressCards[0].id };
  }
  return build(state, bot) ?? (state.phase === 'special_build' ? { type: 'pass_special_build' } : bankTrade(state, bot) ?? { type: 'end_turn' });
}

function botCardParams(state: GameState, bot: PlayerState, type: string): ProgressParams[] {
  const others = state.players.filter((p) => p.id !== bot.id);
  const mine = Object.values(state.vertices).filter((v) => v.building?.ownerId === bot.id);
  switch (type) {
    case 'irrigation':
    case 'mining':
    case 'warlord':
    case 'saboteur':
    case 'wedding':
    case 'road_building_p':
      return [{}];
    case 'crane':
      return ALL_TRACKS.map((track) => ({ track }));
    case 'medicine':
      return mine.map((v) => ({ vertexId: v.id }));
    case 'engineer':
      return improvableVertices(state, bot.id).map((vertexId) => ({ vertexId }));
    case 'smith':
      return knightsOf(state, bot.id).map((v) => ({ vertexId: v.id }));
    case 'merchant':
      return mine.flatMap((v) => v.hexIds).filter((h) => h !== state.merchant?.hexId).map((hexId) => ({ hexId })).slice(0, state.merchant?.ownerId === bot.id ? 0 : 6);
    case 'bishop':
      return robberHexes(state, bot.id).filter((h) => robberVictims(state, h, bot.id).length).map((hexId) => ({ hexId }));
    case 'deserter':
    case 'master_merchant':
    case 'spy':
      return others.map((p) => ({ targetId: p.id }));
    case 'resource_monopoly':
      return [{ card: 'ore' }];
    case 'trade_monopoly':
      return [{ card: 'cloth' }];
    case 'commercial_harbor':
      return [{ card: [...ALL_RESOURCES].sort((a, b) => bot.resources[b] - bot.resources[a])[0] }];
    default:
      return [];
  }
}

function bankTrade(state: GameState, bot: PlayerState): GameAction | null {
  for (const give of ALL_CARDS) {
    const ratio = getPlayerTradeRatio(state, bot.id, give);
    if (cardCount(bot, give) < ratio + 1) continue;
    const want = [...ALL_RESOURCES].sort((a, b) => bot.resources[a] - bot.resources[b])[0];
    if (want !== give && cardCount(bot, want) < 2 && bankCount(state, want) > 0) return { type: 'maritime_trade', give, receive: want };
  }
  return null;
}

function build(state: GameState, bot: PlayerState): GameAction | null {
  const ck = state.config.enableCitiesKnights;
  const mine = Object.values(state.vertices).filter((v) => v.building?.ownerId === bot.id);
  const settlement = mine.find((v) => v.building!.type === 'settlement');
  if (settlement && bot.citiesLeft > 0 && canAfford(bot.resources, COSTS.city)) return { type: 'build_city', vertexId: settlement.id };

  const spots = Object.keys(state.vertices).filter((v) => isValidSettlementVertex(state, bot.id, v, false));
  if (spots.length && bot.settlementsLeft > 0 && canAfford(bot.resources, COSTS.settlement)) {
    return { type: 'build_settlement', vertexId: bestSpot(state, spots) };
  }

  if (ck) {
    if (state.phase === 'main' && mine.some((v) => v.building!.type === 'city')) {
      const track = ALL_TRACKS.find(
        (t) => bot.improvements[t] < 5 && bot.commodities[TRACK_COMMODITY[t]] >= bot.improvements[t] + 1 &&
          (bot.improvements[t] < 3 || mine.some((v) => v.building!.type === 'city' && !v.building!.isMetropolis) || state.metropolisOwners[t])
      );
      if (track) return { type: 'upgrade_city_improvement', track };
    }
    const knights = knightsOf(state, bot.id);
    const sleeping = knights.find((v) => !v.knight!.active);
    if (sleeping && canAfford(bot.resources, COSTS.activateKnight)) return { type: 'activate_knight', vertexId: sleeping.id };
    if (canAfford(bot.resources, COSTS.knight)) {
      if (knights.filter((v) => v.knight!.level === 1).length < 2) {
        const spot = knightSpots(state, bot.id)[0];
        if (spot) return { type: 'build_knight', vertexId: spot };
      }
      const up = knights.find((v) => canPromote(state, bot.id, v.id));
      if (up) return { type: 'promote_knight', vertexId: up.id };
    }
  } else if (state.devDeck.length > 0 && canAfford(bot.resources, COSTS.devCard)) {
    return { type: 'buy_dev_card' };
  }

  if (bot.settlementsLeft > 0 && !spots.length) {
    if (bot.roadsLeft > 0 && canAfford(bot.resources, COSTS.road)) {
      const edge = Object.keys(state.edges).find((e) => isValidRoadEdge(state, bot.id, e, false, false));
      if (edge) return { type: 'build_road', edgeId: edge };
    }
    if (state.config.enableSeafarers && bot.shipsLeft > 0 && canAfford(bot.resources, COSTS.ship)) {
      const edge = Object.keys(state.edges).find((e) => isValidRoadEdge(state, bot.id, e, true, false));
      if (edge) return { type: 'build_road', edgeId: edge, isShip: true };
    }
  }
  return null;
}
