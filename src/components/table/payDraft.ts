import { INDUSTRY_BY_ID, NEW_WORLD_BY_ID, NEW_WORLD_GOODS, RECALL_COST } from "@/game/data";
import { goodBuyOffers, tradeOfferCost, tradePower, type Need } from "@/game/engine";
import type { GameState, PayChoice, PlayerState, PlacedTile, Tier } from "@/game/types";
import { TIERS } from "@/game/types";

export const EMPTY_PAY: PayChoice = { manual: true, produce: [], recalls: [], trades: [] };

function ownsNewWorldGood(player: PlayerState, good: string) {
  return player.newWorld.some((id) => NEW_WORLD_BY_ID[id]?.goods.includes(good));
}

export function goodsLeft(need: Need, player: PlayerState, pay: PayChoice): Record<string, number> {
  const left: Record<string, number> = {};
  for (const good of need.goods) left[good] = (left[good] ?? 0) + 1;
  for (const card of player.played) {
    for (const good of card.goods ?? []) {
      if ((left[good] ?? 0) > 0) left[good] -= 1;
    }
  }
  for (const good of player.freeGoods) {
    if ((left[good] ?? 0) > 0) left[good] -= 1;
  }
  for (const good of Object.keys(left)) {
    if (NEW_WORLD_GOODS.has(good) && ownsNewWorldGood(player, good)) left[good] = 0;
  }
  for (const tileUid of pay.produce ?? []) {
    const tile = player.tiles.find((item) => item.uid === tileUid);
    const good = tile ? INDUSTRY_BY_ID[tile.defId]?.output : undefined;
    if (good && (left[good] ?? 0) > 0) left[good] -= 1;
  }
  for (const trade of pay.trades ?? []) {
    if ((left[trade.good] ?? 0) > 0) left[trade.good] -= 1;
  }
  return left;
}

export function goodsReady(need: Need, player: PlayerState, pay: PayChoice): boolean[] {
  const remaining = { ...goodsLeft(need, player, pay) };
  return need.goods.map((good) => {
    if ((remaining[good] ?? 0) <= 0) return true;
    remaining[good] -= 1;
    return false;
  });
}

function recallDraft(player: PlayerState, pay: PayChoice) {
  for (const recall of pay.recalls ?? []) {
    const cost = RECALL_COST[recall.tier];
    if (player.gold < cost) continue;
    player.gold -= cost;
    if (recall.from === "exhausted") {
      if (player.exhausted[recall.tier] <= 0) continue;
      player.exhausted[recall.tier] -= 1;
      player.home[recall.tier] += 1;
      continue;
    }
    const tile = player.tiles.find((item) => item.uid === recall.from);
    const place = tile?.workplaces.find((item) => item.cube === recall.tier);
    if (!place) continue;
    place.cube = null;
    player.home[recall.tier] += 1;
  }
}

function produceDraft(player: PlayerState, pay: PayChoice) {
  for (const tileUid of pay.produce ?? []) {
    const tile = player.tiles.find((item) => item.uid === tileUid);
    if (!tile || tile.kind !== "industry") continue;
    if (!player.cells.some((cell) => cell.tileUid === tile.uid)) continue;
    const place = tile.workplaces.find((item) => item.cube === null);
    if (!place || player.home[place.need] <= 0) continue;
    player.home[place.need] -= 1;
    place.cube = place.need;
  }
}

function spendTradeDraft(player: PlayerState, amount: number) {
  let left = amount;
  for (const card of player.played) {
    const use = Math.min(card.tradeTokens, left);
    card.tradeTokens -= use;
    left -= use;
  }
  for (const tile of player.tiles) {
    if (tile.kind !== "ship" || tile.shipKind !== "trade") continue;
    const use = Math.min(tile.tokens ?? 0, left);
    tile.tokens = (tile.tokens ?? 0) - use;
    left -= use;
  }
  const bonus = Math.min(player.bonusTrade, left);
  player.bonusTrade -= bonus;
  left -= bonus;
  if (left <= 0) return;
  for (const card of player.played) {
    const use = Math.min(card.exploreTokens, left * 2);
    const tokens = Math.floor(use / 2) * 2;
    card.exploreTokens -= tokens;
    left -= tokens / 2;
  }
  for (const tile of player.tiles) {
    if (left <= 0 || tile.kind !== "ship" || tile.shipKind !== "explore") continue;
    const have = tile.tokens ?? 0;
    const tokens = Math.min(have - (have % 2), left * 2);
    tile.tokens = have - tokens;
    left -= tokens / 2;
  }
  const exploreBonus = Math.min(player.bonusExplore - (player.bonusExplore % 2), left * 2);
  player.bonusExplore -= exploreBonus;
}

function tradeDraft(state: GameState, seat: number, player: PlayerState, pay: PayChoice) {
  for (const trade of pay.trades ?? []) {
    const cost = tradeOfferCost(state, seat, trade.good, trade.fromSeat);
    if (cost == null) continue;
    spendTradeDraft(player, cost);
  }
}

export function buyCostLeft(state: GameState, seat: number, pay: PayChoice): number {
  let left = tradePower(state, seat);
  for (const trade of pay.trades ?? []) {
    const cost = tradeOfferCost(state, seat, trade.good, trade.fromSeat);
    if (cost != null) left -= cost;
  }
  return left;
}

export function canBuyGood(state: GameState, seat: number, good: string, pay: PayChoice): boolean {
  const player = state.players.find((item) => item.seat === seat);
  if (!player || NEW_WORLD_GOODS.has(good)) return false;
  if ((pay.trades ?? []).some((trade) => trade.good === good)) return true;
  const left = buyCostLeft(state, seat, pay);
  return goodBuyOffers(state, seat, good).some((offer) => offer.cost <= left);
}

/**
 * Adds a purchase of one unit, or changes its seller. Own production stays, unless it already covers
 * every unit of the good: then the purchase takes the place of one of them.
 */
export function withPurchase(need: Need, player: PlayerState, pay: PayChoice, good: string, fromSeat: number): PayChoice {
  const trades = [...(pay.trades ?? [])];
  const index = trades.findIndex((trade) => trade.good === good);
  if (index >= 0) {
    trades[index] = { good, fromSeat };
    return { ...pay, trades };
  }
  trades.push({ good, fromSeat });
  const produce = [...(pay.produce ?? [])];
  if ((goodsLeft(need, player, pay)[good] ?? 0) <= 0) {
    const replaced = produce.map((tileUid) => {
      const tile = player.tiles.find((item) => item.uid === tileUid);
      return tile ? INDUSTRY_BY_ID[tile.defId]?.output : undefined;
    }).lastIndexOf(good);
    if (replaced >= 0) produce.splice(replaced, 1);
  }
  return { ...pay, trades, produce };
}

export function applyPayDraft(state: GameState, seat: number, need: Need | null, pay: PayChoice): PlayerState {
  const source = state.players.find((item) => item.seat === seat)!;
  const player = structuredClone(source);
  recallDraft(player, pay);
  produceDraft(player, pay);
  tradeDraft(state, seat, player, pay);
  if (need && need.goods.every((good) => (goodsLeft(need, source, pay)[good] ?? 0) <= 0)) {
    for (const tier of TIERS) {
      let count = need.cubes[tier] ?? 0;
      while (count > 0 && player.home[tier] > 0) {
        player.home[tier] -= 1;
        player.exhausted[tier] += 1;
        count -= 1;
      }
    }
  }
  return player;
}

export function cubesReady(need: Need, work: PlayerState, goodsCovered: boolean): boolean[] {
  const available = { ...work.home };
  return TIERS.flatMap((tier) => Array.from({ length: need.cubes[tier] ?? 0 }, () => {
    if (!goodsCovered || (available[tier] ?? 0) <= 0) return false;
    available[tier] -= 1;
    return true;
  }));
}

export function applyWorkDraft(state: GameState, seat: number, pay: PayChoice): PlayerState {
  const player = structuredClone(state.players.find((item) => item.seat === seat)!);
  recallDraft(player, pay);
  produceDraft(player, pay);
  return player;
}

export function applyRecallDraft(player: PlayerState, recalls: { tier: Tier; from: "exhausted" | string; index?: number }[]): PlayerState {
  const next = structuredClone(player);
  for (const recall of recalls) {
    const cost = RECALL_COST[recall.tier];
    if (next.gold < cost) continue;
    if (recall.from === "exhausted" || recall.index == null) {
      recallDraft(next, { recalls: [recall] });
      continue;
    }
    next.gold -= cost;
    const tile = next.tiles.find((item) => item.uid === recall.from);
    const place = tile?.workplaces[recall.index];
    if (!place || place.cube !== recall.tier) {
      next.gold += cost;
      continue;
    }
    place.cube = null;
    next.home[recall.tier] += 1;
  }
  return next;
}

export function canAssignWorkplace(player: PlayerState, tile: PlacedTile, placeIndex: number, left: Record<string, number>): boolean {
  if (tile.kind !== "industry") return false;
  const def = INDUSTRY_BY_ID[tile.defId];
  const place = tile.workplaces[placeIndex];
  if (!def || !place || place.cube) return false;
  if ((left[def.output] ?? 0) <= 0) return false;
  return player.home[place.need] > 0;
}
