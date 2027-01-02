import {
  CARD_BY_ID,
  HIRE_COST,
  hireCostCubes,
  hireCostGoods,
  INDUSTRIES,
  INDUSTRY_BY_ID,
  NEW_WORLD_BY_ID,
  NEW_WORLD_GOODS,
  OBJECTIVE_BY_ID,
  SHIP_BY_ID,
  SHIPS,
  SHIPYARDS,
  UPGRADE_COST,
  UPGRADE_CUBE_COST,
} from "./data";
import { applyAction, bestExpeditionPicks, buildScores, canTakeMainAction, cubeTotal, expeditionFillNeed, goodBuyOffers, islandProduces, planPayment, tradePower, viewFor } from "./engine";
import type { CardDef, GameAction, GameState, ObjectiveKind, PlayerState, PlacedTile, Tier } from "./types";
import { TIERS } from "./types";

const NEXT: Record<Tier, Tier | null> = {
  farmer: "worker",
  worker: "artisan",
  artisan: "engineer",
  engineer: "investor",
  investor: null,
};

const TIER_RANK: Record<Tier, number> = {
  farmer: 0,
  worker: 1,
  artisan: 2,
  engineer: 3,
  investor: 4,
};

function me(state: GameState): PlayerState {
  return state.players[state.current];
}

function placedTiles(p: PlayerState): PlacedTile[] {
  const uids = new Set(p.cells.map((cell) => cell.tileUid).filter((uid): uid is string => !!uid));
  return p.tiles.filter((tile) => uids.has(tile.uid));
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

function canPay(state: GameState, seat: number, goods: string[], cubes: Partial<Record<Tier, number>> = {}, trade = 0, explore = 0): boolean {
  return planPayment(state, seat, { goods, cubes, trade, explore, gold: 0 }).ok;
}

function exploreHave(p: PlayerState): number {
  let n = p.bonusExplore;
  for (const card of p.played) n += card.exploreTokens;
  for (const tile of placedTiles(p)) {
    if (tile.shipKind === "explore") n += tile.tokens ?? 0;
  }
  return n;
}

function tradeHave(p: PlayerState): number {
  let n = p.bonusTrade;
  for (const card of p.played) n += card.tradeTokens;
  for (const tile of placedTiles(p)) {
    if (tile.shipKind === "trade") n += tile.tokens ?? 0;
  }
  return n;
}

function exploreCapacity(p: PlayerState): number {
  return placedTiles(p).filter((tile) => tile.shipKind === "explore").reduce((sum, tile) => sum + (tile.strength ?? 0), 0);
}

function tradeCapacity(p: PlayerState): number {
  return placedTiles(p).filter((tile) => tile.shipKind === "trade").reduce((sum, tile) => sum + (tile.strength ?? 0), 0);
}

function yardStrength(p: PlayerState): number {
  return placedTiles(p).filter((tile) => tile.kind === "shipyard").reduce((best, tile) => Math.max(best, tile.strength ?? 0), 0);
}

function yardCount(p: PlayerState): number {
  return placedTiles(p).filter((tile) => tile.kind === "shipyard").length;
}

function produces(p: PlayerState, good: string): boolean {
  return placedTiles(p).some((tile) => tile.kind === "industry" && INDUSTRY_BY_ID[tile.defId]?.output === good);
}

function handGoods(p: PlayerState): Set<string> {
  return new Set(p.hand.flatMap((id) => CARD_BY_ID[id]?.costGoods ?? []));
}

function objectiveKinds(state: GameState): ObjectiveKind[] {
  return state.objectives.map((id) => OBJECTIVE_BY_ID[id]?.kind).filter((kind): kind is ObjectiveKind => !!kind);
}

function hasObjective(state: GameState, type: ObjectiveKind["type"] | "people" | "engineers" | "investors" | "fleet" | "voyage"): boolean {
  return objectiveKinds(state).some((kind) => {
    if (kind.type === type) return true;
    if (kind.type !== "majority") return false;
    if (type === "people") return kind.metric === "cubes";
    if (type === "engineers") return kind.metric === "engineers";
    if (type === "investors") return kind.metric === "investors";
    if (type === "fleet") return kind.metric === "tradeTokens";
    if (type === "voyage") return kind.metric === "expeditions";
    return false;
  });
}

function wantsNewWorld(state: GameState, p: PlayerState): boolean {
  if (hasObjective(state, "newWorldPoints")) return true;
  return p.hand.some((id) => (CARD_BY_ID[id]?.costGoods ?? []).some((good) => NEW_WORLD_GOODS.has(good) || ["rum", "cigars", "chocolate", "coffee", "cottonCloth", "furCoat"].includes(good)));
}

function endgame(state: GameState, p: PlayerState): boolean {
  if (state.endTriggeredBy !== null || state.finalRound) return true;
  if (p.played.length >= 16 && p.hand.length <= 4) return true;
  return state.players.some((other) => other.seat !== p.seat && other.played.length >= 14 && other.hand.length <= 3);
}

function rivalBest(state: GameState, p: PlayerState, value: (other: PlayerState) => number): number {
  return Math.max(0, ...state.players.filter((other) => other.seat !== p.seat).map(value));
}

function majorityBehind(state: GameState, p: PlayerState, metric: "cubes" | "engineers" | "investors" | "tradeTokens" | "expeditions"): boolean {
  const mine = metric === "cubes" ? cubeTotal(p)
    : metric === "engineers" ? cubeTotal(p, "engineer")
    : metric === "investors" ? cubeTotal(p, "investor")
    : metric === "tradeTokens" ? tradeCapacity(p)
    : p.expeditions.length;
  const best = rivalBest(state, p, (other) => metric === "cubes" ? cubeTotal(other)
    : metric === "engineers" ? cubeTotal(other, "engineer")
    : metric === "investors" ? cubeTotal(other, "investor")
    : metric === "tradeTokens" ? tradeCapacity(other)
    : other.expeditions.length);
  return mine <= best;
}

function highTierSpare(p: PlayerState): number {
  const need = expeditionFillNeed(p.expeditions);
  return (["artisan", "engineer", "investor"] as Tier[]).reduce((sum, tier) => sum + Math.max(0, cubeTotal(p, tier) - (need[tier] ?? 0)), 0);
}

function expeditionReady(p: PlayerState): boolean {
  return highTierSpare(p) >= 3;
}

function canOpenNewWorld(state: GameState, p: PlayerState): boolean {
  if (p.newWorld.length >= 4 || exploreHave(p) < p.newWorld.length + 1) return false;
  if (endgame(state, p)) {
    if (hasObjective(state, "newWorldPoints") && p.hand.length > 0) return true;
    return wantsNewWorld(state, p);
  }
  if (hasObjective(state, "newWorldPoints") || wantsNewWorld(state, p) || p.newWorld.length < 2) return true;
  return rivalBest(state, p, (other) => other.newWorld.length) > p.newWorld.length;
}

function investorNeededNow(state: GameState, p: PlayerState): boolean {
  if (investorGoodsNeeded(p)) return true;
  if (hasObjective(state, "investors") && majorityBehind(state, p, "investors")) return true;
  return INDUSTRIES.some((industry) => (industry.costCubes?.investor ?? 0) > 0 && (neededGoodsLite(state, p).has(industry.output) || objectiveIndustryIds(state).includes(industry.id)) && !produces(p, industry.output));
}

function islandsLeft(p: PlayerState): boolean {
  return p.oldWorld.length < 4 || p.newWorld.length < 4;
}

function handExploreNeed(p: PlayerState): number {
  return p.hand.reduce((best, id) => {
    const card = CARD_BY_ID[id];
    return Math.max(best, (card?.costExplore ?? 0) + (card?.costExpedition ?? 0));
  }, 0);
}

function exploreTarget(p: PlayerState): number {
  const cardNeed = Math.min(handExploreNeed(p), emptySea(p) ? 6 : 3);
  return Math.max(islandsLeft(p) ? 3 : 0, cardNeed, 2);
}

function nextIslandCost(p: PlayerState): number {
  const costs: number[] = [];
  if (p.oldWorld.length < 4) costs.push(p.oldWorld.length + 1);
  if (p.newWorld.length < 4) costs.push(p.newWorld.length + 1);
  return costs.length ? Math.min(...costs) : 2;
}

function exploreReserve(state: GameState, p: PlayerState): number {
  if (endgame(state, p) || p.played.length >= 16) return 0;
  let reserve = islandsLeft(p) ? Math.min(nextIslandCost(p), 2) : 2;
  if (p.newWorld.length < 3 && (hasObjective(state, "newWorldPoints") || wantsNewWorld(state, p) || p.newWorld.length < 2)) {
    reserve = Math.max(reserve, Math.min(p.newWorld.length + 1, 3));
  }
  return reserve;
}

function homeReady(p: PlayerState): boolean {
  return TIERS.some((tier) => p.home[tier] > 0);
}

function shipsReady(p: PlayerState): boolean {
  return placedTiles(p).some((tile) => tile.kind === "ship" && (tile.tokens ?? 0) > 0) || p.bonusTrade > 0 || p.bonusExplore > 0
    || p.played.some((card) => card.tradeTokens > 0 || card.exploreTokens > 0);
}

function tradeReady(p: PlayerState): boolean {
  return tradeHave(p) > 0;
}

function productionStuck(p: PlayerState): boolean {
  return p.home.farmer + p.home.worker + p.home.artisan === 0 || (p.home.farmer === 0 && p.home.worker === 0);
}

function needsOutsideGoods(p: PlayerState): boolean {
  return [...handGoods(p)].some((good) => !NEW_WORLD_GOODS.has(good) && !produces(p, good));
}

function spaceTight(p: PlayerState): boolean {
  const emptyBuild = p.cells.filter((cell) => cell.kind !== "sea" && !cell.tileUid).length;
  return emptyBuild <= 1 || !emptySea(p);
}

function cardExploreNet(card: CardDef): number {
  const cost = (card.costExplore ?? 0) + (card.costExpedition ?? 0);
  const gain = card.effect.type === "tokens" ? (card.effect.explore ?? 0) : 0;
  return cost - gain;
}

function playable(state: GameState, p: PlayerState): CardDef[] {
  return p.hand
    .map((id) => CARD_BY_ID[id])
    .filter((card): card is CardDef => !!card && canPay(
      state,
      p.seat,
      card.costGoods,
      card.costCubes,
      card.costTrade ?? 0,
      (card.costExplore ?? 0) + (card.costExpedition ?? 0),
    ));
}

function keepsExplore(state: GameState, p: PlayerState, card: CardDef, playableCount: number): boolean {
  const net = cardExploreNet(card);
  if (net <= 0) return true;
  if (endgame(state, p) || p.played.length >= 16) return true;
  if (islandsLeft(p) && exploreHave(p) - net < nextIslandCost(p) && p.played.length < 12) return false;
  if (playableCount <= 1 || p.hand.length <= 3) return true;
  return exploreHave(p) - net >= exploreReserve(state, p);
}

function cardKeep(state: GameState, p: PlayerState, id: string, payable = playable(state, p)): number {
  const card = CARD_BY_ID[id];
  if (!card) return 0;
  let score = card.points * 10;
  if (payable.some((item) => item.id === id)) score += 24;
  const missing = card.costGoods.filter((good) => !produces(p, good) && !NEW_WORLD_GOODS.has(good)).length;
  score -= missing * 3;
  const exploreCost = (card.costExplore ?? 0) + (card.costExpedition ?? 0);
  if (exploreCost > exploreCapacity(p) && exploreCost >= 6) score -= 18;
  if (card.effect.type === "extraAction") score += 8;
  if (card.effect.type === "cubes") {
    score += 6;
    if ((card.effect.cubes.engineer ?? 0) > 0 || (card.effect.cubes.investor ?? 0) > 0) score += 8;
  }
  if (card.effect.type === "upgrade") score += 5;
  if (card.effect.type === "tokens") score += 4;
  if (card.effect.type === "expedition" || card.effect.type === "newWorld") score += 4;
  if (card.effect.type === "gold" || card.effect.type === "goldTrade") score += 3;
  if (!keepsExplore(state, p, card, payable.length)) score -= 6;
  return score;
}

function weakestCards(state: GameState, p: PlayerState, count: number, hand = p.hand): string[] {
  const payable = playable(state, p);
  return [...hand]
    .sort((a, b) => cardKeep(state, p, a, payable) - cardKeep(state, p, b, payable) || a.localeCompare(b))
    .slice(0, count);
}

function tuckOnPlay(state: GameState, p: PlayerState, card: CardDef): string[] {
  if (card.effect.type !== "tuck") return [];
  const remaining = p.hand.filter((id) => id !== card.id);
  const keep = Math.max(0, remaining.length - 1);
  return weakestCards(state, p, Math.min(card.effect.count, keep), remaining);
}

function objectiveIndustryIds(state: GameState): string[] {
  return objectiveKinds(state).flatMap((kind) => kind.type === "industryPoints" ? kind.industryIds : []);
}

function investorGoodsNeeded(p: PlayerState): boolean {
  return [...handGoods(p)].some((good) => ["bulbs", "motor", "carriage", "pennyFarthing", "gramophone", "advancedWeapons"].includes(good));
}

function neededGoods(state: GameState, p: PlayerState): Set<string> {
  const needed = handGoods(p);
  for (const id of objectiveIndustryIds(state)) {
    const industry = INDUSTRY_BY_ID[id];
    if (industry) needed.add(industry.output);
  }
  if (exploreCapacity(p) < exploreTarget(p)) {
    needed.add("sails");
    needed.add("timber");
    if (cubeTotal(p, "engineer") > 0) needed.add("weapons");
  } else if (emptySea(p)) {
    needed.add("sails");
    needed.add("timber");
  }
  if (investorGoodsNeeded(p) || cubeTotal(p, "investor") <= 0 && (hasObjective(state, "investors") || hasObjective(state, "investorGold"))) {
    needed.add("furCoat");
  }
  for (const tier of hireTiers(state, p)) for (const good of HIRE_COST[tier]) needed.add(good);
  for (const step of upgradePlan(state, p)) {
    const next = NEXT[step.tier];
    if (next) for (const good of UPGRADE_COST[`${step.tier}>${next}`] ?? []) needed.add(good);
  }
  return needed;
}

function workplaceCount(p: PlayerState, tier: Tier): number {
  return placedTiles(p).reduce((sum, tile) => sum + tile.workplaces.filter((wp) => wp.need === tier).length, 0);
}

function cubeNeed(state: GameState, p: PlayerState): Partial<Record<Tier, number>> {
  const need: Partial<Record<Tier, number>> = {};
  for (const tier of TIERS) {
    if (workplaceCount(p, tier) > 0 && cubeTotal(p, tier) < 3) need[tier] = 3 - cubeTotal(p, tier);
  }
  for (const tile of placedTiles(p)) {
    if (tile.kind !== "industry") continue;
    for (const wp of tile.workplaces) {
      if (wp.cube === null && p.home[wp.need] <= 0 && cubeTotal(p, wp.need) < 4) {
        need[wp.need] = Math.max(need[wp.need] ?? 0, 1);
      }
    }
  }
  for (const id of p.hand) {
    const card = CARD_BY_ID[id];
    if (!card) continue;
    for (const tier of TIERS) {
      const cost = card.costCubes[tier] ?? 0;
      if (cost > cubeTotal(p, tier)) need[tier] = Math.max(need[tier] ?? 0, cost - cubeTotal(p, tier));
    }
  }
  for (const industry of INDUSTRIES) {
    if ((state.supply.industries[industry.id] ?? 0) <= 0) continue;
    if (p.tiles.some((tile) => tile.defId === industry.id)) continue;
    if (![...neededGoodsLite(state, p)].includes(industry.output) && !handGoods(p).has(industry.output)) continue;
    for (const tier of TIERS) {
      const cost = industry.costCubes?.[tier] ?? 0;
      if (cost > cubeTotal(p, tier)) need[tier] = Math.max(need[tier] ?? 0, cost - cubeTotal(p, tier));
    }
  }
  if (hasObjective(state, "engineers") && (cubeTotal(p, "engineer") < 3 || majorityBehind(state, p, "engineers"))) {
    need.engineer = Math.max(need.engineer ?? 0, 1);
  }
  if ((hasObjective(state, "investors") || hasObjective(state, "investorGold") || investorGoodsNeeded(p)) && (cubeTotal(p, "investor") < 1 || majorityBehind(state, p, "investors"))) {
    need.investor = Math.max(need.investor ?? 0, 1);
  }
  if (hasObjective(state, "people") && (cubeTotal(p) < 14 || majorityBehind(state, p, "cubes"))) need.worker = Math.max(need.worker ?? 0, 1);
  if (p.expeditions.length > 0 && !expeditionReady(p)) {
    need.artisan = Math.max(need.artisan ?? 0, 1);
    need.engineer = Math.max(need.engineer ?? 0, 1);
  }
  return need;
}

function neededGoodsLite(state: GameState, p: PlayerState): Set<string> {
  const needed = handGoods(p);
  for (const id of objectiveIndustryIds(state)) {
    const industry = INDUSTRY_BY_ID[id];
    if (industry) needed.add(industry.output);
  }
  if (exploreCapacity(p) < exploreTarget(p) && cubeTotal(p, "engineer") > 0) needed.add("weapons");
  if (investorGoodsNeeded(p)) needed.add("furCoat");
  return needed;
}

function hireTiers(state: GameState, p: PlayerState): Tier[] {
  const need = cubeNeed(state, p);
  const order: Tier[] = ["artisan", "worker", "engineer", "farmer", "investor"];
  const hired: Tier[] = [];
  const supply = { ...state.supply.cubes };
  while (hired.length < 3) {
    const tier = order.find((item) => (need[item] ?? 0) > hired.filter((entry) => entry === item).length && (supply[item] ?? 0) > 0);
    if (!tier) break;
    const next = [...hired, tier];
    if (!canPay(state, p.seat, hireCostGoods(next), hireCostCubes(next))) break;
    hired.push(tier);
    supply[tier] -= 1;
  }
  return hired;
}

function upgradePlan(state: GameState, p: PlayerState): { tier: Tier; from: "home" | string }[] {
  const need = cubeNeed(state, p);
  const steps: { tier: Tier; from: "home" | string }[] = [];
  const board = structuredClone(p);
  const supply = { ...state.supply.cubes };
  const fromHigh: Tier[] = ["engineer", "artisan", "worker", "farmer"];
  while (steps.length < 3) {
    const tier = fromHigh.find((item) => {
      const next = NEXT[item];
      if (!next) return false;
      if ((need[next] ?? 0) <= steps.filter((step) => NEXT[step.tier] === next).length && !(item === "farmer" && cubeTotal(board, "worker") < 4 && cubeTotal(board, "farmer") > 1)) return false;
      if (!upgradeFrom(board, item)) return false;
      if ((supply[next] ?? 0) <= 0) return false;
      const goods = [...steps, { tier: item, from: "home" as const }].flatMap((step) => {
        const dest = NEXT[step.tier];
        return dest ? UPGRADE_COST[`${step.tier}>${dest}`] ?? [] : [];
      });
      const cubes = [...steps, { tier: item, from: "home" as const }].reduce<Partial<Record<Tier, number>>>((acc, step) => {
        const dest = NEXT[step.tier];
        const cost = dest ? UPGRADE_CUBE_COST[`${step.tier}>${dest}`] ?? {} : {};
        for (const cube of TIERS) acc[cube] = (acc[cube] ?? 0) + (cost[cube] ?? 0);
        return acc;
      }, {});
      return canPay(state, p.seat, goods, cubes);
    });
    if (!tier) break;
    const from = upgradeFrom(board, tier);
    const next = NEXT[tier];
    if (!from || !next) break;
    if (from === "home") {
      board.home[tier] -= 1;
      board.home[next] += 1;
    } else if (from === "exhausted-slot") {
      board.exhausted[tier] -= 1;
      board.exhausted[next] += 1;
    } else {
      const place = board.tiles.find((tile) => tile.uid === from)?.workplaces.find((item) => item.cube === tier);
      if (place) place.cube = next;
    }
    steps.push({ tier, from });
    supply[next] -= 1;
    supply[tier] += 1;
  }
  return steps;
}

function upgradeFrom(p: PlayerState, tier: Tier): "home" | "exhausted-slot" | string | null {
  if (p.home[tier] > 0) return "home";
  if (p.exhausted[tier] > 0) return "exhausted-slot";
  const tile = placedTiles(p).find((item) => item.workplaces.some((wp) => wp.cube === tier));
  return tile?.uid ?? null;
}

function cardUpgradeSteps(state: GameState, p: PlayerState, tiers: Tier[], count: number): { tier: Tier; from: "home" | string }[] {
  const steps: { tier: Tier; from: "home" | string }[] = [];
  const board = structuredClone(p);
  const supply = { ...state.supply.cubes };
  const allowed = [...tiers].sort((a, b) => TIER_RANK[b] - TIER_RANK[a]);
  while (steps.length < count) {
    const tier = allowed.find((item) => {
      const next = NEXT[item];
      return !!next && (supply[next] ?? 0) > 0 && !!upgradeFrom(board, item);
    });
    if (!tier) break;
    const next = NEXT[tier]!;
    const from = upgradeFrom(board, tier);
    if (!from) break;
    if (from === "home") {
      board.home[tier] -= 1;
      board.home[next] += 1;
    } else if (from === "exhausted-slot") {
      board.exhausted[tier] -= 1;
      board.exhausted[next] += 1;
    } else {
      const place = board.tiles.find((tile) => tile.uid === from)?.workplaces.find((item) => item.cube === tier);
      if (place) place.cube = next;
    }
    steps.push({ tier, from });
    supply[next] -= 1;
    supply[tier] += 1;
  }
  return steps;
}

function pickNewWorldGood(p: PlayerState, goods: string[]): string {
  const wanted = handGoods(p);
  const fromHand = goods.find((good) => wanted.has(good));
  if (fromHand) return fromHand;
  const needed = new Set(wanted);
  for (const good of wanted) {
    for (const industry of INDUSTRIES) {
      if (industry.output === good) for (const cost of industry.cost) needed.add(cost);
    }
  }
  const fromIndustry = goods.find((good) => INDUSTRIES.some((industry) => industry.cost.includes(good) && (needed.has(industry.output) || produces(p, industry.output))));
  return fromIndustry ?? goods[0];
}

function industryCell(p: PlayerState, needed: Set<string>): string | undefined {
  const empty = emptyLand(p);
  if (empty) return empty;
  const yards = yardCount(p);
  const ranked = p.cells
    .filter((cell) => cell.kind !== "sea" && cell.tileUid)
    .map((cell) => {
      const tile = p.tiles.find((item) => item.uid === cell.tileUid);
      let score = 40;
      if (!tile) score = 0;
      else if (tile.kind === "shipyard") score = yards <= 1 ? 100 : 30;
      else if (tile.kind === "industry") {
        const output = INDUSTRY_BY_ID[tile.defId]?.output;
        score = output && needed.has(output) ? 50 : tile.printed ? 18 : 8;
      }
      return { id: cell.id, score };
    })
    .sort((a, b) => a.score - b.score);
  return ranked[0] && ranked[0].score < 100 ? ranked[0].id : undefined;
}

function shipyardCell(p: PlayerState): string | undefined {
  const empty = emptyCoast(p);
  if (empty) return empty;
  const weakest = placedTiles(p)
    .filter((tile) => tile.kind === "shipyard")
    .sort((a, b) => (a.strength ?? 0) - (b.strength ?? 0))[0];
  if (!weakest) return undefined;
  return p.cells.find((cell) => cell.tileUid === weakest.uid)?.id;
}

function shipCell(p: PlayerState): { cellId: string; removeUid?: string; replaced?: PlacedTile } | undefined {
  const empty = emptySea(p);
  if (empty) return { cellId: empty };
  const built = placedTiles(p)
    .filter((tile) => tile.kind === "ship" && !tile.printed)
    .sort((a, b) => (a.strength ?? 0) - (b.strength ?? 0) || (a.shipKind === "trade" ? -1 : 1))[0];
  if (!built) return undefined;
  const cellId = p.cells.find((cell) => cell.tileUid === built.uid)?.id;
  return cellId ? { cellId, removeUid: built.uid, replaced: built } : undefined;
}

function bestShipyard(state: GameState, p: PlayerState): string | null {
  const current = yardStrength(p);
  const options = [...SHIPYARDS].sort((a, b) => b.strength - a.strength);
  for (const yard of options) {
    if (yard.strength <= current && yardCount(p) > 0) continue;
    if ((state.supply.shipyards[yard.id] ?? 0) <= 0) continue;
    if (!canPay(state, p.seat, yard.cost, yard.costCubes ?? {})) continue;
    return yard.id;
  }
  if (yardCount(p) === 0 && (state.supply.shipyards.yard1 ?? 0) > 0) return "yard1";
  return null;
}

function shipIsUpgrade(p: PlayerState, shipId: string, replaced?: PlacedTile): boolean {
  const next = SHIP_BY_ID[shipId];
  if (!next) return false;
  if (!replaced) return true;
  if (next.strength > (replaced.strength ?? 0)) return true;
  const wantExplore = exploreCapacity(p) < exploreTarget(p);
  return wantExplore && replaced.shipKind === "trade" && next.kind === "explore";
}

function bestShip(state: GameState, p: PlayerState, replaced?: PlacedTile): string | null {
  const yards = yardStrength(p);
  if (yards <= 0) return null;
  const wantExplore = exploreCapacity(p) < exploreTarget(p) && (!!emptySea(p) || exploreCapacity(p) < 3 || replaced?.shipKind === "trade");
  const pool = SHIPS.filter((ship) => ship.strength <= yards && (state.supply.ships[ship.id] ?? 0) > 0)
    .sort((a, b) => b.strength - a.strength);
  const preferred = wantExplore ? pool.filter((ship) => ship.kind === "explore") : [];
  const fallback = pool.filter((ship) => ship.kind === "trade");
  if (hasObjective(state, "fleet") && majorityBehind(state, p, "tradeTokens") && !wantExplore) {
    preferred.push(...pool.filter((ship) => ship.kind === "trade"));
  }
  for (const ship of [...preferred, ...fallback]) {
    if (!shipIsUpgrade(p, ship.id, replaced)) continue;
    if (canPay(state, p.seat, ship.cost, ship.costCubes ?? {})) return ship.id;
  }
  return null;
}

function buildIndustry(state: GameState, p: PlayerState): GameAction | null {
  const needed = neededGoods(state, p);
  const cellId = industryCell(p, needed);
  if (!cellId) return null;
  const missing = [...needed].filter((good) => !NEW_WORLD_GOODS.has(good) && !produces(p, good));
  const queue = [...missing];
  const seen = new Set<string>();
  while (queue.length) {
    const good = queue.shift()!;
    if (seen.has(good)) continue;
    seen.add(good);
    const industry = INDUSTRIES
      .filter((item) => item.output === good && (state.supply.industries[item.id] ?? 0) > 0 && !p.tiles.some((tile) => tile.defId === item.id))
      .sort((a, b) => (state.supply.industries[a.id] ?? 0) - (state.supply.industries[b.id] ?? 0) || Number(objectiveIndustryIds(state).includes(b.id)) - Number(objectiveIndustryIds(state).includes(a.id)))[0];
    if (!industry) continue;
    if (canPay(state, p.seat, industry.cost, industry.costCubes ?? {})) {
      return { type: "expandIndustry", industryId: industry.id, cellId, pay: {} };
    }
    queue.push(...industry.cost);
  }
  return null;
}

function canOpenOldWorld(state: GameState, p: PlayerState): boolean {
  if (p.oldWorld.length >= 4 || exploreHave(p) < p.oldWorld.length + 1) return false;
  if (hasObjective(state, "fewOldWorld") && p.oldWorld.length >= 1 && !spaceTight(p)) return false;
  if (hasObjective(state, "fewOldWorld") && p.oldWorld.length >= 1 && emptyLand(p)) return false;
  return spaceTight(p) || p.tiles.length > 12 || (p.oldWorld.length === 0 && p.played.length > 6);
}

function openOldWorldAction(p: PlayerState): GameAction {
  const stepTier = (["artisan", "worker", "farmer"] as Tier[]).find((tier) => upgradeFrom(p, tier));
  const fromHome = stepTier ? upgradeFrom(p, stepTier) : null;
  return {
    type: "oldWorld",
    pay: {},
    place: stepTier && fromHome ? { upgrade: [{ tier: stepTier, from: fromHome }] } : undefined,
  };
}

function activationPriority(card: CardDef): number {
  if (card.effect.type === "extraAction") return 0;
  if (card.effect.type === "tokens" || card.effect.type === "goldTrade") return 1;
  if (card.effect.type === "newWorld") return 2;
  if (card.effect.type === "upgrade") return 3;
  if (card.effect.type === "tuck") return 4;
  if (card.effect.type === "cubes") return 6;
  return 5;
}

function activateChoice(state: GameState, p: PlayerState): GameAction | null {
  const pending = p.played
    .filter((card) => !card.activated && CARD_BY_ID[card.defId])
    .sort((a, b) => activationPriority(CARD_BY_ID[a.defId]) - activationPriority(CARD_BY_ID[b.defId]));
  for (const card of pending) {
    const def = CARD_BY_ID[card.defId];
    let action: GameAction;
    if (def.effect.type === "newWorld") {
      action = { type: "activate", cardUid: card.uid, choice: { newWorldGood: pickNewWorldGood(p, def.effect.goods) } };
    } else if (def.effect.type === "tuck") {
      const keep = Math.max(0, p.hand.length - 1);
      action = { type: "activate", cardUid: card.uid, choice: { tuck: weakestCards(state, p, Math.min(def.effect.count, keep)) } };
    } else if (def.effect.type === "cubes" && p.hand.length > 10) {
      continue;
    } else if (def.effect.type === "upgrade") {
      action = { type: "activate", cardUid: card.uid, choice: { upgrade: cardUpgradeSteps(state, p, def.effect.tiers, def.effect.count) } };
    } else {
      action = { type: "activate", cardUid: card.uid };
    }
    if (tryAct(state, action)) return action;
  }
  return null;
}

function exploreAfterSpend(p: PlayerState, spend: number): number {
  return exploreHave(p) - spend;
}

function islandExploreBlocked(state: GameState, p: PlayerState, spend: number): boolean {
  if (endgame(state, p)) return false;
  if (!islandsLeft(p) && p.newWorld.length >= 2) return false;
  return exploreAfterSpend(p, spend) < exploreReserve(state, p);
}

function investorNeededNowForTurn(state: GameState, p: PlayerState): boolean {
  if (investorNeededNow(state, p)) return true;
  if (upgradePlan(state, p).some((step) => step.tier === "engineer")) return true;
  return INDUSTRIES.some((industry) => (industry.costCubes?.investor ?? 0) > 0 && canPay(state, p.seat, industry.cost, industry.costCubes ?? {}) && (neededGoods(state, p).has(industry.output) || objectiveIndustryIds(state).includes(industry.id)));
}

function objectiveAction(state: GameState, p: PlayerState): GameAction | null {
  for (const id of state.objectives) {
    if (state.usedObjectives.includes(id)) continue;
    const def = OBJECTIVE_BY_ID[id];
    if (!def?.effect) continue;
    if (def.kind.type === "extraAction") {
      if (p.gold < 3 || exploreHave(p) < 3) continue;
      const payable = playable(state, p);
      const useful = payable.length > 0 || !!buildIndustry(state, p);
      if (!useful) continue;
      if (!payable.length && islandExploreBlocked(state, p, 3)) continue;
      const action: GameAction = { type: "objective", objectiveId: id };
      if (tryAct(state, action)) return action;
    }
    if (def.kind.type === "tuck") {
      if (p.hand.length <= 2 || exploreHave(p) < 2) continue;
      const worst = weakestCards(state, p, 1)[0];
      if (!worst) continue;
      const card = CARD_BY_ID[worst];
      const keep = cardKeep(state, p, worst);
      const payable = playable(state, p).some((item) => item.id === worst);
      const weak = keep <= 40 || (!payable && (card?.costGoods.length ?? 0) >= 2);
      if (!hasObjective(state, "handPenalty") && !endgame(state, p) && !weak) continue;
      const action: GameAction = { type: "objective", objectiveId: id, cardUid: worst };
      if (tryAct(state, action)) return action;
    }
    if (def.kind.type === "investorGold") {
      if (p.home.investor <= 0 && p.exhausted.investor <= 0) continue;
      if (p.gold >= 9) continue;
      if (investorNeededNowForTurn(state, p)) continue;
      const extraNeedsGold = hasObjective(state, "extraAction") && p.gold < 3;
      if (p.gold >= 6 && !extraNeedsGold) continue;
      const action: GameAction = { type: "objective", objectiveId: id, pay: {} };
      if (tryAct(state, action)) return action;
    }
  }
  return null;
}

function swapAction(state: GameState, p: PlayerState): GameAction | null {
  const hopeless = weakestCards(state, p, p.hand.length).filter((id) => {
    const card = CARD_BY_ID[id];
    return card && (state.decks[card.deck] ?? []).length > 0 && cardKeep(state, p, id) < 50;
  });
  const picks = (hopeless.length ? hopeless : weakestCards(state, p, 1)).filter((id) => (state.decks[CARD_BY_ID[id].deck] ?? []).length > 0).slice(0, 3);
  if (!picks.length) return null;
  return { type: "swap", cardUids: picks };
}

function majorityRace(state: GameState, p: PlayerState): number {
  let score = 0;
  for (const kind of objectiveKinds(state)) {
    if (kind.type !== "majority") continue;
    const mine = kind.metric === "cubes" ? cubeTotal(p)
      : kind.metric === "engineers" ? cubeTotal(p, "engineer")
      : kind.metric === "investors" ? cubeTotal(p, "investor")
      : kind.metric === "tradeTokens" ? tradeCapacity(p)
      : p.expeditions.length;
    const best = rivalBest(state, p, (other) => kind.metric === "cubes" ? cubeTotal(other)
      : kind.metric === "engineers" ? cubeTotal(other, "engineer")
      : kind.metric === "investors" ? cubeTotal(other, "investor")
      : kind.metric === "tradeTokens" ? tradeCapacity(other)
      : other.expeditions.length);
    if (mine > best) score += 10;
    else if (mine === best && mine > 0) score += 5;
    else score -= Math.max(0, best - mine) * 3;
  }
  return score;
}

function positionScore(state: GameState, seat: number): number {
  const seen = viewFor(state, seat);
  const p = seen.players[seat];
  const scores = buildScores(seen);
  const line = scores.find((item) => item.seat === seat);
  const payable = playable(state, p);
  const colonyCards = p.hand.filter((id) => CARD_BY_ID[id]?.deck === "newWorld").length;
  const closing = endgame(state, p);
  let score = (line?.total ?? 0) * 12;
  score += payable.reduce((sum, card) => sum + card.points, 0) * (closing ? 5 : 3);
  score += payable.length * (closing ? 6 : 4);
  score -= Math.max(0, p.hand.length - colonyCards) * (hasObjective(state, "handPenalty") ? 8 : 3);
  score -= colonyCards * (hasObjective(state, "handPenalty") ? 4 : 1);
  score += colonyCards * 4;
  if (p.hand.length === 0) score += closing ? 90 : 50;
  if (closing) score -= p.hand.length * 5;
  score += exploreCapacity(p) * 3;
  score += tradeCapacity(p) * 2;
  score += exploreHave(p) * 2;
  score += tradeHave(p);
  score += cubeTotal(p, "artisan") * 2 + cubeTotal(p, "engineer") * 3 + cubeTotal(p, "investor") * 4;
  score += highTierSpare(p) * 2;
  score += p.newWorld.length * (hasObjective(state, "newWorldPoints") ? 14 : 8);
  score += p.oldWorld.length * (hasObjective(state, "fewOldWorld") ? -8 : 2);
  score += (line?.expeditions ?? 0) * (hasObjective(state, "voyage") || hasObjective(state, "zoo") || hasObjective(state, "museum") ? 5 : 3);
  if (p.expeditions.length > 0 && highTierSpare(p) === 0) score -= 4;
  score += objectiveIndustryIds(state).filter((id) => placedTiles(p).some((tile) => tile.defId === id)).length * 8;
  score += majorityRace(state, p);
  const wanted = [...handGoods(p)];
  score += wanted.filter((good) => produces(p, good) || p.newWorld.some((id) => NEW_WORLD_BY_ID[id]?.goods.includes(good))).length * 10;
  score -= wanted.filter((good) => !NEW_WORLD_GOODS.has(good) && !produces(p, good)).length * 6;
  const rivals = seen.players.filter((other) => other.seat !== seat);
  const bestRival = Math.max(0, ...rivals.map((other) => scores.find((item) => item.seat === other.seat)?.total ?? 0));
  score += ((line?.total ?? 0) - bestRival) * 2;
  return score;
}

function mainCandidates(state: GameState, p: PlayerState): GameAction[] {
  const actions: GameAction[] = [];
  const payable = playable(state, p);
  for (const card of payable) {
    if (!keepsExplore(state, p, card, payable.length)) continue;
    actions.push(card.effect.type === "tuck"
      ? { type: "play", cardUid: card.id, pay: {}, choice: { tuck: tuckOnPlay(state, p, card) } }
      : { type: "play", cardUid: card.id, pay: {} });
  }
  const industry = buildIndustry(state, p);
  if (industry) actions.push(industry);
  const needed = neededGoods(state, p);
  const cellId = industryCell(p, needed);
  if (cellId) {
    for (const id of objectiveIndustryIds(state)) {
      const def = INDUSTRY_BY_ID[id];
      if (!def || produces(p, def.output) || (state.supply.industries[id] ?? 0) <= 0) continue;
      if (canPay(state, p.seat, def.cost, def.costCubes ?? {})) {
        actions.push({ type: "expandIndustry", industryId: id, cellId, pay: {} });
      }
    }
    for (const def of INDUSTRIES) {
      if ((state.supply.industries[def.id] ?? 0) !== 1) continue;
      if (produces(p, def.output) || (!needed.has(def.output) && !objectiveIndustryIds(state).includes(def.id))) continue;
      if (canPay(state, p.seat, def.cost, def.costCubes ?? {})) {
        actions.push({ type: "expandIndustry", industryId: def.id, cellId, pay: {} });
      }
    }
  }
  const coast = shipyardCell(p);
  const yardId = bestShipyard(state, p);
  if (coast && yardId && (yardCount(p) === 0 || yardStrength(p) < 2 || !emptySea(p))) {
    actions.push({ type: "expandShipyard", shipyardId: yardId, cellId: coast, pay: {} });
  }
  const sea = shipCell(p);
  const shipId = sea ? bestShip(state, p, sea.replaced) : null;
  if (sea && shipId) actions.push({ type: "expandShips", ships: [{ shipId, cellId: sea.cellId }], pay: {}, removeUid: sea.removeUid });
  if (canOpenOldWorld(state, p)) actions.push(openOldWorldAction(p));
  if (canOpenNewWorld(state, p)) actions.push({ type: "newWorld" });
  const expeditionOk = exploreHave(p) >= 2 && expeditionReady(p) && (!endgame(state, p) || highTierSpare(p) >= 4 || hasObjective(state, "voyage"));
  if (expeditionOk && (hasObjective(state, "voyage") || hasObjective(state, "zoo") || hasObjective(state, "museum") || p.played.length > 6 || majorityBehind(state, p, "expeditions"))) {
    actions.push({ type: "expedition" });
  } else if (expeditionOk) {
    actions.push({ type: "expedition" });
  }
  if (!homeReady(p) || !shipsReady(p) || productionStuck(p) || (!tradeReady(p) && needsOutsideGoods(p))) {
    actions.push({ type: "festival" });
  }
  const upgrades = upgradePlan(state, p);
  if (upgrades.length) {
    actions.push({ type: "upgrade", steps: upgrades, pay: {} });
    if (upgrades.length > 1) actions.push({ type: "upgrade", steps: upgrades.slice(0, 1), pay: {} });
  }
  const hires = hireTiers(state, p);
  if (hires.length) {
    actions.push({ type: "hire", tiers: hires, pay: {} });
    if (hires.length > 1) actions.push({ type: "hire", tiers: hires.slice(0, 1), pay: {} });
  }
  const swap = swapAction(state, p);
  if (swap && !(endgame(state, p) && payable.length > 0)) actions.push(swap);
  return actions;
}

function chooseMainAction(state: GameState): GameAction {
  const p = me(state);
  const candidates = mainCandidates(state, p);
  const closing = endgame(state, p) && playable(state, p).length > 0;
  const endgamePool = candidates.filter((action) => action.type === "play" || action.type === "expandIndustry" || action.type === "newWorld");
  const productive = candidates.filter((action) => action.type !== "swap" && action.type !== "festival");
  const pool = closing && endgamePool.length ? endgamePool : productive.length ? productive : candidates;
  let best: GameAction | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  const seen = new Set<string>();
  for (const action of pool) {
    const key = JSON.stringify(action);
    if (seen.has(key)) continue;
    seen.add(key);
    const next = tryAct(state, action);
    if (!next) continue;
    const score = positionScore(next, p.seat);
    if (score > bestScore) {
      best = action;
      bestScore = score;
    }
  }
  return best ?? swapAction(state, p) ?? { type: "festival" };
}

/**
 * House rule «Стройка»: a sale pays the owner, so the bot closes a new building only when a rival
 * without their own production could buy the good right now and has no other seller.
 */
export function withConstruction(state: GameState, action: GameAction): GameAction {
  if (!state.constructionRule || action.type !== "expandIndustry") return action;
  const built = tryAct(state, action);
  if (!built) return action;
  const seat = state.current;
  const good = INDUSTRY_BY_ID[action.industryId].output;
  // The bot's own purchases this turn do not limit what a rival may buy on theirs.
  const open = { ...built, traded: [] };
  const denies = open.players.some((rival) => {
    if (rival.seat === seat || islandProduces(rival, good)) return false;
    const offers = goodBuyOffers(open, rival.seat, good);
    return offers.length === 1 && offers[0].fromSeat === seat && offers[0].cost <= tradePower(open, rival.seat);
  });
  return denies ? { ...action, construction: true } : action;
}

export function chooseBotAction(state: GameState): GameAction {
  const p = me(state);
  const activated = activateChoice(state, p);
  if (activated) return activated;

  const objective = objectiveAction(state, p);
  if (objective) return objective;

  if (!canTakeMainAction(state)) return { type: "endTurn" };
  return withConstruction(state, chooseMainAction(state));
}

function scoreBots(state: GameState): GameState {
  let next = state;
  for (const player of next.players) {
    if (next.phase !== "scoring") break;
    if (!player.isBot || next.scoringReady?.[player.seat]) continue;
    try {
      next = applyAction(next, player.seat, { type: "scoreExpeditions", picks: bestExpeditionPicks(next, player) });
    } catch {
      break;
    }
  }
  return next;
}

export function runBots(state: GameState, limit = 32): GameState {
  let next = state;
  let guard = 0;
  while (next.phase === "playing" && next.players[next.current]?.isBot && guard < limit) {
    guard += 1;
    const action = chooseBotAction(next);
    const player = next.players[next.current];
    const fallbackSwap = swapAction(next, player);
    const applied = tryAct(next, action)
      ?? (canTakeMainAction(next) && fallbackSwap ? tryAct(next, fallbackSwap) : null)
      ?? (canTakeMainAction(next) ? tryAct(next, { type: "festival" }) : null)
      ?? tryAct(next, { type: "endTurn" });
    if (!applied) break;
    next = applied;
  }
  if (next.phase === "scoring") next = scoreBots(next);
  return next;
}
