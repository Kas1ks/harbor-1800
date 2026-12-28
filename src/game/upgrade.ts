import type { PlayerState, Tier } from "./types";
import { TIERS } from "./types";

export const NEXT_TIER: Record<Tier, Tier | null> = {
  farmer: "worker",
  worker: "artisan",
  artisan: "engineer",
  engineer: "investor",
  investor: null,
};

export type UpgradeStep = { tier: Tier; from?: "home" | string };

export type WorkplacePick = { tileUid: string; index: number };

export type UpgradePlan =
  | { status: "ready"; steps: { tier: Tier; from: "home" | string }[] }
  | { status: "need-workplace"; tier: Tier; remaining: number; steps: { tier: Tier; from: "home" | string }[] }
  | { status: "impossible"; error: string };

function placedTiles(player: PlayerState) {
  const uids = new Set(player.cells.map((cell) => cell.tileUid).filter((uid): uid is string => !!uid));
  return player.tiles.filter((tile) => uids.has(tile.uid));
}

export function workplaceCount(player: PlayerState, tier: Tier): number {
  return placedTiles(player).reduce((sum, tile) => sum + tile.workplaces.filter((place) => place.cube === tier).length, 0);
}

export function unusedCount(player: PlayerState, tier: Tier): number {
  return player.home[tier] + player.exhausted[tier];
}

export function upgradeCubeCount(player: PlayerState, tier: Tier): number {
  return unusedCount(player, tier) + workplaceCount(player, tier);
}

function applyResolved(player: PlayerState, tier: Tier, from: "home" | string) {
  const next = NEXT_TIER[tier];
  if (!next) throw new Error("Инвестора нельзя улучшить");
  if (from === "home") {
    if (player.home[tier] <= 0) throw new Error("Нет жителя для улучшения");
    player.home[tier] -= 1;
    player.home[next] += 1;
    return;
  }
  if (from === "exhausted-slot") {
    if (player.exhausted[tier] <= 0) throw new Error("Нет жителя для улучшения");
    player.exhausted[tier] -= 1;
    player.exhausted[next] += 1;
    return;
  }
  const tile = placedTiles(player).find((item) => item.uid === from);
  const place = tile?.workplaces.find((item) => item.cube === tier);
  if (!place) throw new Error("Нет жителя для улучшения");
  place.cube = next;
}

export function planUpgrades(
  player: PlayerState,
  tiers: Tier[],
  picks: WorkplacePick[] = [],
  autoWorkplace = false,
): UpgradePlan {
  const board = structuredClone(player);
  const steps: { tier: Tier; from: "home" | string }[] = [];
  let pickIndex = 0;

  for (const tier of tiers) {
    const next = NEXT_TIER[tier];
    if (!next) return { status: "impossible", error: "Инвестора нельзя улучшить" };

    if (board.home[tier] > 0) {
      applyResolved(board, tier, "home");
      steps.push({ tier, from: "home" });
      continue;
    }
    if (board.exhausted[tier] > 0) {
      applyResolved(board, tier, "exhausted-slot");
      steps.push({ tier, from: "exhausted-slot" });
      continue;
    }

    const pick = picks[pickIndex];
    if (pick) {
      const tile = placedTiles(board).find((item) => item.uid === pick.tileUid);
      const place = tile?.workplaces[pick.index];
      if (!tile || !place || place.cube !== tier) {
        return { status: "impossible", error: "Этот житель на рабочем месте нельзя улучшить" };
      }
      applyResolved(board, tier, tile.uid);
      steps.push({ tier, from: tile.uid });
      pickIndex += 1;
      continue;
    }

    if (autoWorkplace) {
      const tile = placedTiles(board).find((item) => item.workplaces.some((place) => place.cube === tier));
      if (!tile) return { status: "impossible", error: "Нет жителя для улучшения" };
      applyResolved(board, tier, tile.uid);
      steps.push({ tier, from: tile.uid });
      continue;
    }

    if (workplaceCount(board, tier) <= 0) return { status: "impossible", error: "Нет жителя для улучшения" };
    const remaining = tiers.slice(steps.length).filter((item) => item === tier).length;
    return { status: "need-workplace", tier, remaining, steps };
  }

  return { status: "ready", steps };
}

export function canAddUpgradeStep(player: PlayerState, taken: Tier[], tier: Tier, supply: Record<Tier, number>): boolean {
  const next = NEXT_TIER[tier];
  if (!next) return false;
  const simulated = structuredClone(player);
  const cubes = { ...supply };
  for (const step of taken) {
    const stepNext = NEXT_TIER[step];
    if (!stepNext || cubes[stepNext] <= 0) return false;
    const plan = planUpgrades(simulated, [step], [], true);
    if (plan.status !== "ready") return false;
    applyResolved(simulated, plan.steps[0].tier, plan.steps[0].from);
    cubes[step] += 1;
    cubes[stepNext] -= 1;
  }
  return cubes[next] > 0 && upgradeCubeCount(simulated, tier) > 0;
}

export function upgradeTiers(steps: UpgradeStep[]): Tier[] {
  return steps.map((step) => step.tier);
}

export function isWorkplaceFrom(from: string | undefined): from is string {
  return !!from && from !== "home" && from !== "exhausted-slot";
}
