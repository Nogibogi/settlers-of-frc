import {
  ALL_RESOURCES,
  COSTS,
  canAfford,
  getPlayerTradeRatio,
  getPublicVictoryPoints,
  isValidRoadEdge,
  isValidSettlementVertex,
  type GameAction,
  type GameState,
  type HandResources,
  type Resource,
} from '@settlers-frc/shared';

function pipScore(num: number | null): number {
  if (!num) return 0;
  return 6 - Math.abs(7 - num);
}

function scoreVertex(state: GameState, vId: string): number {
  const v = state.vertices[vId];
  if (!v) return -1;
  let score = 0;
  const seenTerrains = new Set<string>();
  for (const hId of v.hexIds) {
    const h = state.hexes[hId];
    if (!h || h.terrain === 'water' || h.terrain === 'desert') continue;
    score += pipScore(h.number) * 2;
    if (h.terrain === 'gold') score += 4;
    if (!seenTerrains.has(h.terrain)) {
      seenTerrains.add(h.terrain);
      score += 3; // reward resource diversity
    }
  }
  if (v.port) score += v.port === 'any' ? 2 : 3;
  return score;
}

/**
 * Computes the next smart heuristic action for a bot player (or null if no action needed).
 */
export function decideBotAction(state: GameState, botId: string): GameAction | null {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  // Discard phase can apply to any player asynchronously
  if (state.phase === 'discard' && (state.pendingDiscards[botId] ?? 0) > 0) {
    let needed = state.pendingDiscards[botId];
    const discard: Partial<HandResources> = {};
    const sortedRes = [...ALL_RESOURCES].sort((a, b) => bot.resources[b] - bot.resources[a]);
    while (needed > 0) {
      let picked = false;
      for (const r of sortedRes) {
        if (bot.resources[r] - (discard[r] ?? 0) > 0) {
          discard[r] = (discard[r] ?? 0) + 1;
          needed--;
          picked = true;
          if (needed === 0) break;
        }
      }
      if (!picked) break;
    }
    return { type: 'discard_resources', resources: discard };
  }

  // Gold choice can apply to any player
  if (state.phase === 'gold_choice' && (state.pendingGoldChoices[botId] ?? 0) > 0) {
    let needed = state.pendingGoldChoices[botId];
    const pick: Partial<HandResources> = {};
    const sortedRes = [...ALL_RESOURCES].sort((a, b) => bot.resources[a] - bot.resources[b]);
    while (needed > 0) {
      for (const r of sortedRes) {
        pick[r] = (pick[r] ?? 0) + 1;
        needed--;
        if (needed === 0) break;
      }
    }
    return { type: 'choose_gold_resource', resources: pick };
  }

  const activePlayer = state.players[state.currentPlayerIndex];
  if (activePlayer?.id !== botId) return null;

  if (state.phase === 'setup_settlement_1' || state.phase === 'setup_settlement_2') {
    const candidates = Object.keys(state.vertices).filter((vId) =>
      isValidSettlementVertex(state, botId, vId, true)
    );
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => scoreVertex(state, b) - scoreVertex(state, a));
    return { type: 'build_settlement', vertexId: candidates[0] };
  }

  if (state.phase === 'setup_road_1' || state.phase === 'setup_road_2') {
    const roadCandidates = Object.keys(state.edges).filter((eId) =>
      isValidRoadEdge(state, botId, eId, false, true)
    );
    if (roadCandidates.length > 0) {
      roadCandidates.sort((a, b) => {
        const ea = state.edges[a];
        const eb = state.edges[b];
        const sa = Math.max(scoreVertex(state, ea.v1), scoreVertex(state, ea.v2));
        const sb = Math.max(scoreVertex(state, eb.v1), scoreVertex(state, eb.v2));
        return sb - sa;
      });
      return { type: 'build_road', edgeId: roadCandidates[0], isShip: false };
    }
    const shipCandidates = Object.keys(state.edges).filter((eId) =>
      isValidRoadEdge(state, botId, eId, true, true)
    );
    if (shipCandidates.length > 0) {
      return { type: 'build_road', edgeId: shipCandidates[0], isShip: true };
    }
    return null;
  }

  if (state.phase === 'roll') {
    return { type: 'roll_dice' };
  }

  if (state.phase === 'move_robber') {
    let bestHexId: string | null = null;
    let bestVictimId: string | undefined;
    let bestScore = -999;

    for (const h of Object.values(state.hexes)) {
      if (h.terrain === 'water' || h.hasRobber) continue;
      let s = pipScore(h.number);
      let victim: string | undefined;
      let touchesSelf = false;
      let blockedByFriendly = false;

      for (const vId of h.vertexIds) {
        const b = state.vertices[vId]?.building;
        if (!b) continue;
        if (b.ownerId === botId) touchesSelf = true;
        else {
          const vp = getPublicVictoryPoints(state, b.ownerId);
          if (state.config.friendlyRobber && vp <= 2) blockedByFriendly = true;
          s += vp * 2 + (b.type === 'city' ? 3 : 1);
          victim = b.ownerId;
        }
      }
      if (touchesSelf) s -= 20;
      if (blockedByFriendly) continue;
      if (s > bestScore) {
        bestScore = s;
        bestHexId = h.id;
        bestVictimId = victim;
      }
    }

    if (bestHexId) {
      return { type: 'move_robber', hexId: bestHexId, targetPlayerId: bestVictimId };
    }
    const fallback = Object.values(state.hexes).find((h) => h.terrain !== 'water' && !h.hasRobber);
    return fallback ? { type: 'move_robber', hexId: fallback.id } : null;
  }

  if (state.phase === 'road_building') {
    const edgeId = Object.keys(state.edges).find((eId) =>
      isValidRoadEdge(state, botId, eId, false, false)
    );
    if (edgeId) return { type: 'build_road', edgeId, isShip: false };
    return { type: 'end_turn' };
  }

  if (state.phase === 'special_build') {
    const buildAction = tryBuildBest(state, botId);
    return buildAction ?? { type: 'pass_special_build' };
  }

  if (state.phase === 'main') {
    // 1. Accept beneficial open trade offers targeting everyone
    const openTrade = state.tradeOffers.find((o) => o.status === 'open' && o.fromPlayerId !== botId);
    if (openTrade && canAfford(bot.resources, openTrade.request)) {
      const giveTotal = ALL_RESOURCES.reduce((a, r) => a + (openTrade.request[r] ?? 0), 0);
      const getTotal = ALL_RESOURCES.reduce((a, r) => a + (openTrade.offer[r] ?? 0), 0);
      if (getTotal >= giveTotal && Math.random() < 0.35) {
        return { type: 'respond_trade', offerId: openTrade.id, decision: 'accept' };
      }
    }

    // 2. Play unplayed knight card if available
    if (!bot.devCardPlayedThisTurn) {
      const knight = bot.devCards.find((c) => !c.played && c.type === 'knight' && c.boughtTurn < state.turnNumber);
      if (knight && Math.random() < 0.4) {
        return { type: 'play_dev_card', cardId: knight.id };
      }
    }

    // 3. Build city / settlement / road / ship / dev card / C&K upgrade
    const buildAction = tryBuildBest(state, botId);
    if (buildAction) return buildAction;

    // 4. Smart maritime trade when holding surplus of one resource
    for (const r of ALL_RESOURCES) {
      const ratio = getPlayerTradeRatio(state, botId, r);
      if (bot.resources[r] >= ratio + 1) {
        const needed: Resource = ALL_RESOURCES.reduce((minR, cur) =>
          bot.resources[cur] < bot.resources[minR] ? cur : minR
        );
        if (needed !== r) {
          return { type: 'maritime_trade', give: r, giveCount: ratio, receive: needed };
        }
      }
    }

    return { type: 'end_turn' };
  }

  return null;
}

function tryBuildBest(state: GameState, botId: string): GameAction | null {
  const bot = state.players.find((p) => p.id === botId)!;

  // Upgrade to City
  if (bot.citiesLeft > 0 && canAfford(bot.resources, COSTS.city)) {
    const citySpot = Object.values(state.vertices).find(
      (v) => v.building?.ownerId === botId && v.building.type === 'settlement'
    );
    if (citySpot) return { type: 'build_city', vertexId: citySpot.id };
  }

  // Build Settlement
  if (bot.settlementsLeft > 0 && canAfford(bot.resources, COSTS.settlement)) {
    const spots = Object.keys(state.vertices).filter((vId) =>
      isValidSettlementVertex(state, botId, vId, false)
    );
    if (spots.length > 0) {
      spots.sort((a, b) => scoreVertex(state, b) - scoreVertex(state, a));
      return { type: 'build_settlement', vertexId: spots[0] };
    }
  }

  // C&K City Improvement
  if (state.config.enableCitiesKnights) {
    const hasCity = Object.values(state.vertices).some(
      (v) => v.building?.ownerId === botId && v.building.type === 'city'
    );
    if (hasCity) {
      const checks: Array<{ track: 'trade' | 'politics' | 'science'; com: 'cloth' | 'coin' | 'paper' }> = [
        { track: 'trade', com: 'cloth' },
        { track: 'politics', com: 'coin' },
        { track: 'science', com: 'paper' },
      ];
      for (const { track, com } of checks) {
        const lvl = bot.improvements[track];
        if (lvl < 5 && bot.commodities[com] >= lvl + 1) {
          return { type: 'upgrade_city_improvement', track };
        }
      }
    }
  }

  // Buy Dev Card
  if (state.devDeck.length > 0 && canAfford(bot.resources, COSTS.devCard)) {
    return { type: 'buy_dev_card' };
  }

  // Build Road
  if (bot.roadsLeft > 0 && canAfford(bot.resources, COSTS.road)) {
    const roadEdge = Object.keys(state.edges).find((eId) =>
      isValidRoadEdge(state, botId, eId, false, false)
    );
    if (roadEdge) return { type: 'build_road', edgeId: roadEdge, isShip: false };
  }

  // Build Ship (Seafarers)
  if (state.config.enableSeafarers && bot.shipsLeft > 0 && canAfford(bot.resources, COSTS.ship)) {
    const shipEdge = Object.keys(state.edges).find((eId) =>
      isValidRoadEdge(state, botId, eId, true, false)
    );
    if (shipEdge) return { type: 'build_road', edgeId: shipEdge, isShip: true };
  }

  return null;
}
