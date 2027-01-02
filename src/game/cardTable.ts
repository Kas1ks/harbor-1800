import { GOODS, GOOD_NAME, effectText } from "./data";
import type { CardDef, CardEffect, Tier } from "./types";
import { TIER_LABEL, TIERS } from "./types";

export interface CardTableRow {
  id: string;
  name: string;
  goods: string;
  cubes: string;
  trade: string;
  explore: string;
  expedition: string;
  points: string;
  effectType: BonusKind;
  effectDetail: string;
}

export type TableDeck = "basic" | "advanced" | "newWorld";

export const DECK_POINTS: Record<TableDeck, number> = {
  basic: 3,
  advanced: 8,
  newWorld: 5,
};

const DECK_PREFIX: Record<TableDeck, string> = {
  basic: "b",
  advanced: "a",
  newWorld: "n",
};

export function tableDeckOf(card: CardDef): TableDeck {
  if (card.deck === "advanced" || card.deck === "newWorld") return card.deck;
  return "basic";
}

export type BonusKind = Exclude<CardEffect["type"], "tokens"> | "trade" | "explore";

const GOOD_BY_NAME: Record<string, string> = {
  ...Object.fromEntries(GOODS.map((good) => [good.name.toLowerCase(), good.id])),
  "пенни-фартинги": "pennyFarthing",
  "пенни-фартинг": "pennyFarthing",
  "меховое пальто": "furCoat",
};
const TIER_BY_LABEL = Object.fromEntries(
  TIERS.map((tier) => [TIER_LABEL[tier].toLowerCase(), tier]),
) as Record<string, Tier>;

export function effectOptions(deck: TableDeck): { id: BonusKind; label: string; hint: string }[] {
  return [
    { id: "gold", label: "Золото", hint: "число, например 2" },
    ...(deck === "newWorld"
      ? [{ id: "goldTrade" as const, label: "Золото и торговля", hint: "золото 2, торговля 3" }]
      : []),
    { id: "cubes", label: "Жители", hint: deck === "advanced" ? "ремесленник 1, инженер 1" : "фермер 1, рабочий 1" },
    { id: "trade", label: "Торговля", hint: "число, например 1" },
    { id: "explore", label: "Исследование", hint: "число, например 1" },
    {
      id: "expedition",
      label: deck === "advanced" ? "Карты экспедиции" : "Экспедиция",
      hint: deck === "advanced" ? "пусто — 2 карты" : "число карт, например 2",
    },
    {
      id: "upgrade",
      label: deck === "advanced" ? "Улучшение синих и красных" : deck === "basic" ? "Улучшение зелёных и синих" : "Улучшение",
      hint: deck === "newWorld" ? "рабочий, ремесленник 2" : "число, например 2",
    },
    { id: "extraAction", label: "Доп. действие", hint: "можно оставить пустым" },
    { id: "tuck", label: "Сброс карт", hint: "число, например 2" },
    {
      id: "newWorld",
      label: deck === "advanced" ? "Ресурс Нового Света" : "Новый Свет",
      hint: deck === "advanced" ? "пусто — любой ресурс Нового Света" : "сахарный тростник, табак",
    },
  ];
}

export const EFFECT_OPTIONS = effectOptions("basic");

export function normalizeCardName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function suggestUniqueName(name: string, taken: string[]): string {
  const used = new Set(taken.map(normalizeCardName).filter(Boolean));
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) return "";
  if (!used.has(normalizeCardName(trimmed))) return trimmed;
  const base = trimmed.replace(/\s+\d+$/, "").trim() || trimmed;
  let n = 2;
  while (used.has(normalizeCardName(`${base} ${n}`))) n += 1;
  return `${base} ${n}`;
}

export function duplicateNameHint(rows: { name: string }[], index: number): string | null {
  const name = rows[index]?.name ?? "";
  const key = normalizeCardName(name);
  if (!key) return null;
  const earlier = rows.slice(0, index).some((row) => normalizeCardName(row.name) === key);
  if (!earlier) return null;
  const taken = rows.filter((_, i) => i !== index).map((row) => row.name);
  return suggestUniqueName(name, taken);
}

export function cardToRow(card: CardDef, deck: TableDeck = tableDeckOf(card)): CardTableRow {
  return {
    id: card.id,
    name: card.name,
    goods: card.costGoods.map((id) => GOOD_NAME[id] ?? id).join(", "),
    cubes: TIERS.filter((tier) => (card.costCubes[tier] ?? 0) > 0)
      .map((tier) => `${TIER_LABEL[tier]} ${card.costCubes[tier]}`)
      .join(", "),
    trade: card.costTrade ? String(card.costTrade) : "",
    explore: card.costExplore ? String(card.costExplore) : "",
    expedition: card.costExpedition ? String(card.costExpedition) : "",
    points: String(card.points),
    effectType: bonusKind(card.effect),
    effectDetail: effectDetail(card.effect, deck),
  };
}

export function rowToCard(row: CardTableRow, index: number, deck: TableDeck = "basic"): CardDef {
  const effect = parseEffect(row.effectType, row.effectDetail, deck);
  return {
    id: row.id.trim() || `${DECK_PREFIX[deck]}${index}`,
    deck,
    name: row.name.trim() || `Карта ${index + 1}`,
    points: DECK_POINTS[deck],
    costGoods: parseGoods(row.goods),
    costCubes: parseCubes(row.cubes),
    costTrade: parseOptionalCount(row.trade),
    costExplore: parseOptionalCount(row.explore),
    costExpedition: parseOptionalCount(row.expedition),
    effect,
    effectText: effectText(effect),
  };
}

function bonusKind(effect: CardEffect): BonusKind {
  if (effect.type !== "tokens") return effect.type;
  if ((effect.explore ?? 0) > 0 && !(effect.trade ?? 0)) return "explore";
  return "trade";
}

function effectDetail(effect: CardEffect, deck: TableDeck): string {
  switch (effect.type) {
    case "gold":
      return String(effect.amount);
    case "goldTrade":
      return `золото ${effect.gold}, торговля ${effect.trade}`;
    case "cubes":
      return TIERS.filter((tier) => (effect.cubes[tier] ?? 0) > 0)
        .map((tier) => `${TIER_LABEL[tier]} ${effect.cubes[tier]}`)
        .join(", ");
    case "tokens":
      return String((effect.trade ?? 0) || (effect.explore ?? 0) || 1);
    case "expedition":
    case "tuck":
      return String(effect.count);
    case "upgrade":
      return deck === "newWorld"
        ? `${effect.tiers.map((tier) => TIER_LABEL[tier]).join(", ")} ${effect.count}`.trim()
        : String(effect.count);
    case "newWorld": {
      const allNewWorld = GOODS.filter((good) => good.newWorld).map((good) => good.id);
      const anyResource = allNewWorld.length === effect.goods.length && allNewWorld.every((id) => effect.goods.includes(id));
      return deck === "advanced" && anyResource
        ? ""
        : effect.goods.map((id) => GOOD_NAME[id] ?? id).join(", ");
    }
    case "extraAction":
      return "";
  }
}

function parseGoods(value: string): string[] {
  return splitList(value).map((item) => {
    const key = item.toLowerCase();
    const id = GOOD_BY_NAME[key] ?? (GOOD_NAME[item] ? item : "");
    if (!id) throw new Error(`Неизвестный товар: ${item}`);
    return id;
  });
}

function parseCubes(value: string): Partial<Record<Tier, number>> {
  const cubes: Partial<Record<Tier, number>> = {};
  for (const item of splitList(value)) {
    const match = item.toLowerCase().match(/^(.+?)(?:\s+(\d+))?$/);
    if (!match) throw new Error(`Непонятные жители: ${item}`);
    const tier = TIER_BY_LABEL[match[1].trim()] ?? (TIERS.includes(match[1].trim() as Tier) ? match[1].trim() as Tier : undefined);
    if (!tier) throw new Error(`Неизвестный житель: ${item}`);
    cubes[tier] = Number(match[2] ?? 1);
  }
  return cubes;
}

function parseEffect(type: BonusKind, detail: string, deck: TableDeck): CardEffect {
  switch (type) {
    case "gold":
      return { type, amount: parseCount(detail, "золото") };
    case "goldTrade":
      return { type, ...parseGoldTrade(detail) };
    case "cubes":
      return { type, cubes: parseCubes(detail) };
    case "trade":
      return { type: "tokens", trade: parseCount(detail || "1", "торговля") };
    case "explore":
      return { type: "tokens", explore: parseCount(detail || "1", "исследование") };
    case "expedition":
      return { type, count: parseCount(detail || (deck === "advanced" ? "2" : "1"), "карты экспедиции") };
    case "tuck":
      return { type, count: parseCount(detail || "1", "количество") };
    case "upgrade": {
      const countMatch = detail.match(/(\d+)\s*$/);
      const count = countMatch ? Number(countMatch[1]) : 1;
      if (!Number.isFinite(count) || count < 1) throw new Error("Некорректное значение: улучшение");
      if (deck === "newWorld") {
        const tierText = detail.replace(/\d+\s*$/, "").trim();
        if (!tierText) throw new Error("Укажите, каких жителей улучшать: рабочий, ремесленник 2");
        const parsed = parseCubes(tierText);
        const tiers = TIERS.filter((tier) => (parsed[tier] ?? 0) > 0);
        if (tiers.length === 0) throw new Error("Укажите, каких жителей улучшать: рабочий, ремесленник 2");
        return { type, tiers, count };
      }
      return { type, tiers: deck === "advanced" ? ["worker", "artisan"] : ["farmer", "worker"], count };
    }
    case "newWorld": {
      const goods = detail.trim()
        ? parseGoods(detail)
        : GOODS.filter((good) => good.newWorld).map((good) => good.id);
      if (goods.length === 0) throw new Error("Укажите ресурсы Нового Света");
      const foreign = goods.find((id) => !GOODS.find((good) => good.id === id)?.newWorld);
      if (foreign) throw new Error(`Это не ресурс Нового Света: ${GOOD_NAME[foreign] ?? foreign}`);
      return { type, goods };
    }
    case "extraAction":
      return { type };
  }
}

function splitList(value: string): string[] {
  return value.split(/[,;]+/).map((item) => item.trim()).filter(Boolean);
}

function parseGoldTrade(detail: string): { gold: number; trade: number } {
  const text = detail.trim().toLowerCase();
  if (!text) throw new Error("Укажите золото и торговлю: золото 2, торговля 3");
  const goldNamed = text.match(/золот[аоые]*\s*(\d+)/) ?? text.match(/(\d+)\s*золот/);
  const tradeNamed = text.match(/торг(?:овл[яие]*)?\s*(\d+)/) ?? text.match(/(\d+)\s*торг/);
  const gold = goldNamed ? Number(goldNamed[1]) : NaN;
  const trade = tradeNamed ? Number(tradeNamed[1]) : NaN;
  if (Number.isFinite(gold) && Number.isFinite(trade)) {
    if (gold < 1 || trade < 1) throw new Error("Золото и торговля должны быть больше нуля");
    return { gold, trade };
  }
  const numbers = [...text.matchAll(/\d+/g)].map((match) => Number(match[0]));
  if (numbers.length >= 2 && numbers[0] >= 1 && numbers[1] >= 1) {
    return { gold: numbers[0], trade: numbers[1] };
  }
  throw new Error("Укажите золото и торговлю: золото 2, торговля 3");
}

function parseCount(value: string, label: string): number {
  const n = Number(String(value).trim());
  if (!Number.isFinite(n) || n < 0) throw new Error(`Некорректное значение: ${label}`);
  return n;
}

function parseOptionalCount(value: string): number | undefined {
  if (!value.trim()) return undefined;
  return parseCount(value, "жетоны");
}


function isCount(value: unknown): boolean {
  return Number.isInteger(value) && (value as number) >= 0;
}

function isGoodList(value: unknown): boolean {
  return Array.isArray(value) && value.every((id) => typeof id === "string" && !!GOOD_NAME[id]);
}

function isCubes(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  return Object.entries(value).every(([tier, count]) => TIERS.includes(tier as Tier) && isCount(count));
}

function effectProblem(effect: unknown): string | null {
  if (typeof effect !== "object" || effect === null) return "нет бонуса";
  const item = effect as Record<string, unknown>;
  const valid = (() => {
    switch (item.type as CardEffect["type"]) {
      case "gold": return isCount(item.amount);
      case "goldTrade": return isCount(item.gold) && isCount(item.trade);
      case "cubes": return isCubes(item.cubes);
      case "tokens": return isCount(item.trade ?? 0) && isCount(item.explore ?? 0);
      case "expedition":
      case "tuck":
      case "upgrade": return isCount(item.count);
      case "newWorld": return isGoodList(item.goods);
      case "extraAction": return true;
      default: return false;
    }
  })();
  return valid ? null : "некорректный бонус";
}

/** Why a card sent to the deck API cannot be played, or null when it can. */
export function cardProblem(card: unknown): string | null {
  if (typeof card !== "object" || card === null) return "это не карта";
  const item = card as Record<string, unknown>;
  if (typeof item.name !== "string") return "нет названия";
  if (item.id != null && typeof item.id !== "string") return "некорректный номер";
  if (!isGoodList(item.costGoods)) return "некорректная стоимость в товарах";
  if (!isCubes(item.costCubes)) return "некорректная стоимость в жителях";
  if ([item.costTrade, item.costExplore, item.costExpedition].some((value) => value != null && !isCount(value))) {
    return "некорректная стоимость в жетонах";
  }
  return effectProblem(item.effect);
}
