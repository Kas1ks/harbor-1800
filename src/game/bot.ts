import { CARD_BY_ID, HIRE_COST, INDUSTRIES, INDUSTRY_BY_ID, SHIPYARDS } from "./data";
import { applyAction, canTakeMainAction, planPayment } from "./engine";
import type { GameAction, GameState, PlayerState, Tier } from "./types";

function me(state: GameState): PlayerState {
  return state.players[state.current];
}

function emptyLand(p: PlayerState): string | undefined {
  return p.cells.find((c) => c.kind !== "sea" && !c.tileUid)?.id;
}

function emptyCoast(p: PlayerState): string | undefined {
  return p.cells.find((c) => c.kind === "coast" && !c.tileUid)?.id;
}

function emptySea(p: PlayerState): string | undefined {
  return p.cells.find((c) => c.kind === "sea" && !c.tileUid)?.id;
}

function tryAct(state: GameState, action: GameAction): GameState | null {
  try {
    return applyAction(state, state.current, action);
  } catch {
    return null;
  }
}

function playable(state: GameState, p: PlayerState) {
  return p.hand
    .map((id) => CARD_BY_ID[id])
    .filter((card) => planPayment(state, p.seat, {
      goods: card.costGoods,
      cubes: card.costCubes,
      trade: card.costTrade ?? 0,
      explore: card.costExplore ?? 0,
      expedition: card.costExpedition ?? 0,
      gold: 0,
    }).ok)
    .sort((a, b) => b.points - a.points);
}

export function chooseBotAction(state: GameState): GameAction {
  const p = me(state);
  for (const card of p.played) {
    if (card.activated) continue;
    const def = CARD_BY_ID[card.defId];
    if (!def) continue;
    if (def.effect.type === "newWorld") {
      return { type: "activate", cardUid: card.uid, choice: { newWorldGood: def.effect.goods[0] } };
    }
    if (def.effect.type === "tuck") {
      return { type: "activate", cardUid: card.uid, choice: { tuck: p.hand.slice(0, 2) } };
    }
    if (def.effect.type === "cubes" && p.hand.length > 6) continue;
    if (def.effect.type === "upgrade") {
      const steps = (["farmer", "worker", "artisan"] as Tier[])
        .filter((tier) => def.effect.type === "upgrade" && def.effect.tiers.includes(tier) && p.home[tier] > 0)
        .slice(0, def.effect.count)
        .map((tier) => ({ tier, from: "home" as const }));
      return { type: "activate", cardUid: card.uid, choice: { upgrade: steps } };
    }
    return { type: "activate", cardUid: card.uid };
  }

  if (!canTakeMainAction(state)) return { type: "endTurn" };

  const cards = playable(state, p);
  if (cards[0]) return { type: "play", cardUid: cards[0].id, pay: {} };

  const needed = new Set(p.hand.flatMap((id) => CARD_BY_ID[id].costGoods));
  const land = emptyLand(p);
  const canProduce = p.tiles.some((tile) => tile.kind === "industry" && tile.workplaces.some((wp) => wp.cube === null && p.home[wp.need] > 0));
  if (!canProduce) return { type: "festival" };
  const busy = p.tiles.some((tile) => tile.workplaces.some((wp) => wp.cube) || (tile.kind === "ship" && (tile.tokens ?? 0) < (tile.strength ?? 0)));
  if (!land && busy) return { type: "festival" };
  if (land) {
    const missing = [...needed].filter((good) => !p.tiles.some((tile) => tile.kind === "industry" && INDUSTRY_BY_ID[tile.defId].output === good));
    const queue = [...missing];
    const seen = new Set<string>();
    while (queue.length) {
      const good = queue.shift()!;
      if (seen.has(good)) continue;
      seen.add(good);
      const industry = INDUSTRIES.find((item) => item.output === good && (state.supply.industries[item.id] ?? 0) > 0 && !p.tiles.some((tile) => tile.defId === item.id));
      if (!industry) continue;
      if (planPayment(state, p.seat, { goods: industry.cost, cubes: {}, trade: 0, explore: 0, gold: 0 }).ok) {
        return { type: "expandIndustry", industryId: industry.id, cellId: land, pay: {} };
      }
      queue.push(...industry.cost);
    }
  }

  const coast = emptyCoast(p);
  if (coast && (state.supply.shipyards.yard1 ?? 0) > 0 && p.tiles.filter((t) => t.kind === "shipyard").length === 0) {
    return { type: "expandShipyard", shipyardId: "yard1", cellId: coast, pay: {} };
  }

  const sea = emptySea(p);
  const yard = p.tiles.find((t) => t.kind === "shipyard");
  if (sea && yard && (state.supply.ships.trade1 ?? 0) > 0 && planPayment(state, p.seat, { goods: ["sails", "timber"], cubes: {}, trade: 0, explore: 0, gold: 0 }).ok) {
    return { type: "expandShips", ships: [{ shipId: "trade1", cellId: sea }], pay: {} };
  }

  const hire: Tier[] = p.home.worker < 2 ? ["worker"] : p.home.farmer < 2 ? ["farmer"] : [];
  if (hire.length && planPayment(state, p.seat, { goods: HIRE_COST[hire[0]], cubes: {}, trade: 0, explore: 0, gold: 0 }).ok) {
    return { type: "hire", tiers: hire, pay: {} };
  }

  if (p.home.farmer > 0 && state.supply.cubes.worker > 0 && planPayment(state, p.seat, { goods: ["bricks"], cubes: {}, trade: 0, explore: 0, gold: 0 }).ok) {
    return { type: "upgrade", steps: [{ tier: "farmer", from: "home" }], pay: {} };
  }

  const explore = p.tiles.filter((t) => t.shipKind === "explore").reduce((s, t) => s + (t.tokens ?? 0), 0) + p.bonusExplore;
  if (!emptyLand(p) && explore >= p.oldWorld.length + 1 && p.oldWorld.length < 4) return { type: "oldWorld", pay: {} };
  if (explore >= p.oldWorld.length + 1 && p.oldWorld.length < 4 && p.tiles.length > 8) return { type: "oldWorld", pay: {} };
  const wantsNewWorld = p.hand.some((id) => CARD_BY_ID[id].costGoods.some((good) => ["rum", "cigars", "chocolate", "coffee", "cottonCloth", "sugarcane", "tobacco", "cocoa", "coffeeBeans", "cotton", "rubber"].includes(good)));
  if (wantsNewWorld && p.newWorld.length < 4 && explore >= p.newWorld.length + 1) return { type: "newWorld" };
  if (explore >= p.newWorld.length + 1 && p.newWorld.length < 2) return { type: "newWorld" };
  if (explore >= 2) return { type: "expedition" };

  if (p.hand.length > 0 && state.decks[CARD_BY_ID[p.hand[0]].deck].length > 0) {
    return { type: "swap", cardUids: [p.hand[0]] };
  }

  void INDUSTRY_BY_ID;
  void SHIPYARDS;
  return { type: "festival" };
}

export function runBots(state: GameState, limit = 24): GameState {
  let next = state;
  let guard = 0;
  while (next.phase === "playing" && next.players[next.current]?.isBot && guard < limit) {
    guard += 1;
    const action = chooseBotAction(next);
    const applied = tryAct(next, action)
      ?? (canTakeMainAction(next) ? tryAct(next, { type: "swap", cardUids: next.players[next.current].hand.slice(0, 1) }) : null)
      ?? (canTakeMainAction(next) ? tryAct(next, { type: "festival" }) : null)
      ?? tryAct(next, { type: "endTurn" });
    if (!applied) break;
    next = applied;
  }
  return next;
}
