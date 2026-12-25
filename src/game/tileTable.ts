import { GOODS, GOOD_NAME, oldWorldBonusText } from "./data";
import { normalizeCardName, suggestUniqueName } from "./cardTable";
import type { NewWorldDef, OldWorldDef } from "./types";

export type OldWorldBonusId =
  | "expedition2"
  | "shipyard1"
  | "coal"
  | "tradeShip"
  | "steel"
  | "artisan1"
  | "bricks"
  | "exploreShip"
  | "sails"
  | "farmers2"
  | "workers2"
  | "goods";

export interface OldWorldTableRow {
  id: string;
  name: string;
  bonusId: OldWorldBonusId;
}

export interface NewWorldTableRow {
  id: string;
  name: string;
  goods: string;
}

export const OLD_WORLD_BONUSES: { id: OldWorldBonusId; label: string; bonus: OldWorldDef["bonus"] }[] = [
  { id: "expedition2", label: "Карты экспедиций 2", bonus: { type: "expedition", count: 2 } },
  { id: "shipyard1", label: "Верфь 1 уровня", bonus: { type: "shipyard", shipyardId: "yard1" } },
  { id: "coal", label: "Уголь с синими работниками", bonus: { type: "industry", industryId: "coal" } },
  { id: "tradeShip", label: "Корабль с жетоном торговли", bonus: { type: "ship", shipId: "trade1" } },
  { id: "steel", label: "Сталь с синими работниками", bonus: { type: "industry", industryId: "steel" } },
  { id: "artisan1", label: "Красный рабочий", bonus: { type: "cubes", cubes: { artisan: 1 } } },
  { id: "bricks", label: "Кирпич с синими работниками", bonus: { type: "industry", industryId: "bricks" } },
  { id: "exploreShip", label: "Корабль с жетоном исследования", bonus: { type: "ship", shipId: "explore1" } },
  { id: "sails", label: "Паруса с синими работниками", bonus: { type: "industry", industryId: "sails" } },
  { id: "farmers2", label: "2 зелёных рабочих", bonus: { type: "cubes", cubes: { farmer: 2 } } },
  { id: "workers2", label: "2 синих рабочих", bonus: { type: "cubes", cubes: { worker: 2 } } },
  { id: "goods", label: "Товары с синими работниками", bonus: { type: "industry", industryId: "goods" } },
];

const GOOD_BY_NAME: Record<string, string> = {
  ...Object.fromEntries(GOODS.map((good) => [good.name.toLowerCase(), good.id])),
};

export { oldWorldBonusText };

export function oldWorldBonusId(bonus: OldWorldDef["bonus"]): OldWorldBonusId | null {
  const key = bonusKey(bonus);
  return OLD_WORLD_BONUSES.find((item) => bonusKey(item.bonus) === key)?.id ?? null;
}

export function oldWorldBonusById(id: string): OldWorldDef["bonus"] {
  const found = OLD_WORLD_BONUSES.find((item) => item.id === id);
  if (!found) throw new Error(`Неизвестный бонус Старого Света: ${id}`);
  return found.bonus;
}

export function isAllowedOldWorldBonus(bonus: OldWorldDef["bonus"]): boolean {
  return oldWorldBonusId(bonus) !== null;
}

export function oldWorldToRow(tile: OldWorldDef): OldWorldTableRow {
  const bonusId = oldWorldBonusId(tile.bonus);
  if (!bonusId) throw new Error(`У острова «${tile.name}» бонус не из колоды Старого Света`);
  return {
    id: tile.id,
    name: tile.name,
    bonusId,
  };
}

export function newWorldToRow(tile: NewWorldDef): NewWorldTableRow {
  return {
    id: tile.id,
    name: tile.name,
    goods: tile.goods.map((id) => GOOD_NAME[id] ?? id).join(", "),
  };
}

export function rowToOldWorld(row: OldWorldTableRow, index: number): OldWorldDef {
  const bonus = oldWorldBonusById(row.bonusId);
  return {
    id: row.id.trim() || `ow${index + 1}`,
    name: row.name.trim() || `Остров ${index + 1}`,
    bonusText: oldWorldBonusText(bonus),
    bonus,
  };
}

export function rowToNewWorld(row: NewWorldTableRow, index: number): NewWorldDef {
  const goods = parseNewWorldGoods(row.goods);
  return {
    id: row.id.trim() || `nw${index + 1}`,
    name: row.name.trim() || `Остров ${index + 1}`,
    goods,
  };
}

export function duplicateTileNameHint(rows: { name: string }[], index: number): string | null {
  const name = rows[index]?.name ?? "";
  const key = normalizeCardName(name);
  if (!key) return null;
  const earlier = rows.slice(0, index).some((row) => normalizeCardName(row.name) === key);
  if (!earlier) return null;
  const taken = rows.filter((_, i) => i !== index).map((row) => row.name);
  return suggestUniqueName(name, taken);
}

export function duplicateBonusHint(rows: OldWorldTableRow[], index: number): string | null {
  const bonusId = rows[index]?.bonusId;
  if (!bonusId) return null;
  const earlier = rows.slice(0, index).some((row) => row.bonusId === bonusId);
  if (!earlier) return null;
  const used = new Set(rows.filter((_, i) => i !== index).map((row) => row.bonusId));
  const free = OLD_WORLD_BONUSES.find((item) => !used.has(item.id));
  return free?.label ?? "все бонусы уже заняты";
}

function bonusKey(bonus: OldWorldDef["bonus"]): string {
  switch (bonus.type) {
    case "expedition":
      return `expedition:${bonus.count}`;
    case "shipyard":
      return `shipyard:${bonus.shipyardId}`;
    case "industry":
      return `industry:${bonus.industryId}`;
    case "ship":
      return `ship:${bonus.shipId}`;
    case "cubes":
      return `cubes:${["farmer", "worker", "artisan", "engineer", "investor"]
        .map((tier) => `${tier}:${bonus.cubes[tier as keyof typeof bonus.cubes] ?? 0}`)
        .join(",")}`;
    case "tokens":
      return `tokens:${bonus.trade ?? 0}:${bonus.explore ?? 0}`;
    case "gold":
      return `gold:${bonus.amount}`;
    case "upgrade":
      return `upgrade:${bonus.count}`;
  }
}

function parseNewWorldGoods(value: string): string[] {
  const goods = value.split(/[,;]+/).map((item) => item.trim()).filter(Boolean).map((item) => {
    const key = item.toLowerCase();
    const id = GOOD_BY_NAME[key] ?? (GOOD_NAME[item] ? item : "");
    if (!id) throw new Error(`Неизвестный товар: ${item}`);
    if (!GOODS.find((good) => good.id === id)?.newWorld) {
      throw new Error(`Это не ресурс Нового Света: ${GOOD_NAME[id] ?? item}`);
    }
    return id;
  });
  if (goods.length !== 3) throw new Error("На острове Нового Света должно быть 3 ресурса");
  if (new Set(goods).size !== goods.length) throw new Error("Ресурсы острова не должны повторяться");
  return goods;
}
