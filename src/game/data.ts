import {
  TIER_LABEL,
  type CardDef,
  type CardEffect,
  type DeckId,
  type ExpeditionDef,
  type GoodDef,
  type IndustryDef,
  type NewWorldDef,
  type ObjectiveDef,
  type OldWorldDef,
  type ShipDef,
  type ShipyardDef,
  type Tier,
} from "./types";
import basicDeck from "./basic-deck.json";
import advancedDeck from "./advanced-deck.json";
import newWorldDeck from "./new-world-deck.json";
import expeditionDeck from "./expedition-deck.json";
import oldWorldTiles from "./old-world-tiles.json";
import newWorldTiles from "./new-world-tiles.json";
import objectivesDeck from "./objectives.json";

export const GOODS: GoodDef[] = [
  { id: "timber", name: "Древесина" },
  { id: "grain", name: "Зерно" },
  { id: "potatoes", name: "Картофель" },
  { id: "pigs", name: "Свиньи" },
  { id: "wool", name: "Шерсть" },
  { id: "coal", name: "Уголь" },
  { id: "bricks", name: "Кирпичи" },
  { id: "beer", name: "Пиво" },
  { id: "bread", name: "Хлеб" },
  { id: "brass", name: "Латунь" },
  { id: "windows", name: "Окна" },
  { id: "champagne", name: "Шампанское" },
  { id: "goods", name: "Товары" },
  { id: "steel", name: "Стальные балки" },
  { id: "sails", name: "Паруса" },
  { id: "schnapps", name: "Шнапс" },
  { id: "glass", name: "Стекло" },
  { id: "glasses", name: "Очки" },
  { id: "watches", name: "Карманные часы" },
  { id: "sewing", name: "Швейные машины" },
  { id: "cottonCloth", name: "Хлопковая ткань" },
  { id: "coffee", name: "Кофе" },
  { id: "sausage", name: "Колбаса" },
  { id: "soap", name: "Мыло" },
  { id: "furCoat", name: "Шуба" },
  { id: "dynamite", name: "Динамит" },
  { id: "weapons", name: "Оружие" },
  { id: "rum", name: "Ром" },
  { id: "cigars", name: "Сигары" },
  { id: "chocolate", name: "Шоколад" },
  { id: "canned", name: "Консервы" },
  { id: "workClothes", name: "Рабочая одежда" },
  { id: "motor", name: "Паровые двигатели" },
  { id: "carriage", name: "Паровые повозки" },
  { id: "pennyFarthing", name: "Велосипед" },
  { id: "bulbs", name: "Лампочки" },
  { id: "gramophone", name: "Граммофоны" },
  { id: "advancedWeapons", name: "Усовершенствованное оружие" },
  { id: "cotton", name: "Хлопок", newWorld: true },
  { id: "coffeeBeans", name: "Кофейные зёрна", newWorld: true },
  { id: "cocoa", name: "Какао", newWorld: true },
  { id: "rubber", name: "Каучук", newWorld: true },
  { id: "tobacco", name: "Табак", newWorld: true },
  { id: "sugarcane", name: "Сахарный тростник", newWorld: true },
];

export const GOOD_NAME = Object.fromEntries(GOODS.map((g) => [g.id, g.name]));
export const NEW_WORLD_GOODS = new Set(GOODS.filter((g) => g.newWorld).map((g) => g.id));

export function cubeCostList(cubes?: Partial<Record<Tier, number>>): Tier[] {
  return (["farmer", "worker", "artisan", "engineer", "investor"] as const).flatMap((tier) =>
    Array.from({ length: cubes?.[tier] ?? 0 }, () => tier),
  );
}

export function buildCostText(cost: string[], cubes?: Partial<Record<Tier, number>>): string {
  const parts = [
    ...cost.map((id) => GOOD_NAME[id] ?? id),
    ...cubeCostList(cubes).map((tier) => TIER_LABEL[tier]),
  ];
  return parts.length ? parts.join(", ") : "бесплатно";
}

export const PRINTED: IndustryDef[] = [
  { id: "print_timber", name: "Древесина", cost: [], output: "timber", worker: "farmer", copies: 0, printed: true },
  { id: "print_grain", name: "Зерно", cost: [], output: "grain", worker: "farmer", copies: 0, printed: true },
  { id: "print_potatoes", name: "Картофель", cost: [], output: "potatoes", worker: "farmer", copies: 0, printed: true },
  { id: "print_pigs", name: "Свиньи", cost: [], output: "pigs", worker: "farmer", copies: 0, printed: true },
  { id: "print_wool", name: "Шерсть", cost: [], output: "wool", worker: "farmer", copies: 0, printed: true },
  { id: "print_coal", name: "Уголь", cost: [], output: "coal", worker: "artisan", copies: 0, printed: true },
  { id: "print_bricks", name: "Кирпичи", cost: [], output: "bricks", worker: "artisan", copies: 0, printed: true },
  { id: "print_goods", name: "Товары", cost: [], output: "goods", worker: "artisan", copies: 0, printed: true },
  { id: "print_steel", name: "Стальные балки", cost: [], output: "steel", worker: "artisan", copies: 0, printed: true },
  { id: "print_sails", name: "Паруса", cost: [], output: "sails", worker: "artisan", copies: 0, printed: true },
];

/** Home island, left to right: farmer row, artisan row, coast, sea. */
export const HOME_PRINTED_AT = [
  "h-land-0", "h-land-1", "h-land-2", "h-land-3", "h-land-4",
  "h-land-5", "h-land-6", "h-land-7", "h-land-8", "h-land-9",
];

export const INDUSTRIES: IndustryDef[] = [
  { id: "timber", name: "Древесина", cost: [], output: "timber", worker: "worker", copies: 2 },
  { id: "coal", name: "Уголь", cost: ["timber"], output: "coal", worker: "worker", copies: 2 },
  { id: "bricks", name: "Кирпичи", cost: ["coal"], output: "bricks", worker: "worker", copies: 2 },
  { id: "beer", name: "Пиво", cost: ["grain", "coal"], output: "beer", worker: "worker", copies: 2 },
  { id: "bread", name: "Хлеб", cost: ["grain", "coal"], output: "bread", worker: "worker", copies: 2 },
  { id: "brass", name: "Латунь", cost: ["goods", "coal"], output: "brass", worker: "artisan", copies: 2 },
  { id: "windows", name: "Окна", cost: ["timber", "glass"], output: "windows", worker: "artisan", copies: 2 },
  { id: "champagne", name: "Шампанское", cost: ["goods", "glass"], costCubes: { engineer: 1 }, output: "champagne", worker: "artisan", copies: 2 },
  { id: "goods", name: "Товары", cost: ["bricks"], costCubes: { artisan: 1 }, output: "goods", worker: "worker", copies: 2 },
  { id: "steel", name: "Стальные балки", cost: ["bricks", "coal"], output: "steel", worker: "worker", copies: 2 },
  { id: "sails", name: "Паруса", cost: ["timber", "wool"], output: "sails", worker: "worker", copies: 2 },
  { id: "schnapps", name: "Шнапс", cost: ["potatoes", "coal"], output: "schnapps", worker: "worker", copies: 2 },
  { id: "glass", name: "Стекло", cost: ["goods", "coal"], output: "glass", worker: "worker", copies: 2 },
  { id: "glasses", name: "Очки", cost: ["glass", "brass"], costCubes: { engineer: 1 }, output: "glasses", worker: "artisan", copies: 2 },
  { id: "watches", name: "Карманные часы", cost: ["glass", "brass"], costCubes: { engineer: 1 }, output: "watches", worker: "artisan", copies: 2 },
  { id: "sewing", name: "Швейные машины", cost: ["steel", "brass"], costCubes: { engineer: 1 }, output: "sewing", worker: "artisan", copies: 2 },
  { id: "cotton_mill_1", name: "Хлопковая ткань — вариант 1", cost: ["cotton", "timber"], output: "cottonCloth", worker: "artisan", copies: 2 },
  { id: "cotton_mill_2", name: "Хлопковая ткань — вариант 2", cost: ["cotton", "motor"], output: "cottonCloth", worker: "worker", copies: 2 },
  { id: "coffee", name: "Кофе", cost: ["coffeeBeans", "coal"], output: "coffee", worker: "artisan", copies: 2 },
  { id: "sausage", name: "Колбаса", cost: ["pigs", "coal"], output: "sausage", worker: "worker", copies: 2 },
  { id: "soap", name: "Мыло", cost: ["pigs", "coal"], output: "soap", worker: "worker", copies: 2 },
  { id: "furCoat", name: "Шуба", cost: ["sewing", "cottonCloth", "goods"], output: "furCoat", worker: "artisan", copies: 2 },
  { id: "dynamite", name: "Динамит", cost: ["pigs", "bricks", "goods"], output: "dynamite", worker: "artisan", copies: 2 },
  { id: "weapons", name: "Оружие", cost: ["goods", "steel"], costCubes: { engineer: 1 }, output: "weapons", worker: "artisan", copies: 2 },
  { id: "rum", name: "Ром", cost: ["timber", "sugarcane"], output: "rum", worker: "artisan", copies: 2 },
  { id: "cigars", name: "Сигары", cost: ["timber", "tobacco"], output: "cigars", worker: "artisan", copies: 2 },
  { id: "chocolate", name: "Шоколад", cost: ["cocoa", "pigs"], output: "chocolate", worker: "artisan", copies: 2 },
  { id: "canned", name: "Консервы", cost: ["pigs", "steel"], output: "canned", worker: "worker", copies: 2 },
  { id: "workClothes", name: "Рабочая одежда", cost: ["wool", "coal"], output: "workClothes", worker: "worker", copies: 2 },
  { id: "motor", name: "Паровые двигатели", cost: ["brass", "steel"], costCubes: { investor: 1 }, output: "motor", worker: "engineer", copies: 2 },
  { id: "carriage", name: "Паровые повозки", cost: ["rubber", "motor"], costCubes: { investor: 1 }, output: "carriage", worker: "engineer", copies: 2 },
  { id: "pennyFarthing", name: "Велосипед", cost: ["steel", "rubber"], costCubes: { investor: 1 }, output: "pennyFarthing", worker: "engineer", copies: 2 },
  { id: "bulbs", name: "Лампочки", cost: ["coal", "glass"], costCubes: { investor: 1 }, output: "bulbs", worker: "engineer", copies: 2 },
  { id: "gramophone", name: "Граммофоны", cost: ["brass", "timber"], costCubes: { investor: 1 }, output: "gramophone", worker: "engineer", copies: 2 },
  { id: "advancedWeapons", name: "Усовершенствованное оружие", cost: ["dynamite", "steel"], costCubes: { investor: 1 }, output: "advancedWeapons", worker: "engineer", copies: 2 },
];

export type MarketCell =
  | { kind: "industry"; id: string }
  | { kind: "shipyard"; id: string }
  | { kind: "ship"; id: string };

const industryCell = (id: string): MarketCell => ({ kind: "industry", id });
const yardCell = (id: string): MarketCell => ({ kind: "shipyard", id });
const shipCell = (id: string): MarketCell => ({ kind: "ship", id });

/** Main-board order: 11 columns, 4 rows. Yards and ships sit on the right of the first three rows. */
export const MARKET_BOARD: MarketCell[][] = [
  ["timber", "coal", "bricks", "beer", "bread", "brass", "windows", "champagne"].map(industryCell).concat([yardCell("yard1"), yardCell("yard2"), yardCell("yard3")]),
  ["goods", "steel", "sails", "schnapps", "glass", "glasses", "watches", "sewing"].map(industryCell).concat([shipCell("trade1"), shipCell("trade2"), shipCell("trade3")]),
  ["cotton_mill_1", "cotton_mill_2", "coffee", "sausage", "soap", "furCoat", "dynamite", "weapons"].map(industryCell).concat([shipCell("explore1"), shipCell("explore2"), shipCell("explore3")]),
  ["rum", "cigars", "chocolate", "canned", "workClothes", "motor", "carriage", "pennyFarthing", "bulbs", "gramophone", "advancedWeapons"].map(industryCell),
];

export const SHIPYARDS: ShipyardDef[] = [
  { id: "yard1", name: "Верфь — уровень 1", strength: 1, cost: [], copies: 4 },
  { id: "yard2", name: "Верфь — уровень 2", strength: 2, cost: ["bricks", "timber"], costCubes: { engineer: 1 }, copies: 6 },
  { id: "yard3", name: "Верфь — уровень 3", strength: 3, cost: ["bricks", "steel"], costCubes: { investor: 1 }, copies: 4 },
];

export const SHIPS: ShipDef[] = [
  { id: "trade1", name: "Торговый корабль — уровень 1", kind: "trade", strength: 1, cost: ["sails", "timber"], copies: 6 },
  { id: "trade2", name: "Торговый корабль — уровень 2", kind: "trade", strength: 2, cost: ["sails", "goods", "timber"], copies: 6 },
  { id: "trade3", name: "Торговый корабль — уровень 3", kind: "trade", strength: 3, cost: ["coal", "steel", "brass"], copies: 6 },
  { id: "explore1", name: "Исследовательский корабль — уровень 1", kind: "explore", strength: 1, cost: ["sails", "timber", "weapons"], copies: 6 },
  { id: "explore2", name: "Исследовательский корабль — уровень 2", kind: "explore", strength: 2, cost: ["sails", "timber", "weapons"], costCubes: { engineer: 1 }, copies: 6 },
  { id: "explore3", name: "Исследовательский корабль — уровень 3", kind: "explore", strength: 3, cost: ["sails", "coal", "steel", "weapons"], copies: 6 },
];

export const HIRE_COST: Record<Tier, string[]> = {
  farmer: ["timber"],
  worker: ["timber", "bricks"],
  artisan: ["bricks", "coal", "goods"],
  engineer: ["goods", "coal", "steel", "windows"],
  investor: ["goods", "coal", "steel", "windows", "furCoat"],
};

export const HIRE_CUBE_COST: Partial<Record<Tier, Partial<Record<Tier, number>>>> = {
  investor: { artisan: 1 },
};

export function hireCostGoods(tiers: readonly Tier[]): string[] {
  return tiers.flatMap((tier) => HIRE_COST[tier]);
}

export function hireCostCubes(tiers: readonly Tier[]): Partial<Record<Tier, number>> {
  const cubes: Partial<Record<Tier, number>> = {};
  for (const tier of tiers) {
    const cost = HIRE_CUBE_COST[tier];
    if (!cost) continue;
    for (const cube of ["farmer", "worker", "artisan", "engineer", "investor"] as const) {
      const count = cost[cube] ?? 0;
      if (count) cubes[cube] = (cubes[cube] ?? 0) + count;
    }
  }
  return cubes;
}

export const UPGRADE_COST: Record<string, string[]> = {
  "farmer>worker": ["bricks"],
  "worker>artisan": ["coal", "goods"],
  "artisan>engineer": ["steel", "windows"],
  "engineer>investor": ["furCoat"],
};

export const UPGRADE_CUBE_COST: Record<string, Partial<Record<Tier, number>>> = {
  "engineer>investor": { artisan: 1 },
};

export const RECALL_COST: Record<Tier, number> = {
  farmer: 1,
  worker: 2,
  artisan: 3,
  engineer: 4,
  investor: 5,
};

export const TRADE_COST: Record<Tier, number> = {
  farmer: 1,
  worker: 1,
  artisan: 2,
  engineer: 3,
  investor: 3,
};

export const EMPTY_DECK_GOLD: Record<DeckId, number> = {
  basic: 1,
  advanced: 3,
  newWorld: 3,
};

export const DECK_FOR_TIER: Record<Tier, DeckId> = {
  farmer: "basic",
  worker: "basic",
  artisan: "advanced",
  engineer: "advanced",
  investor: "advanced",
};

export function effectText(effect: CardEffect): string {
  switch (effect.type) {
    case "cubes":
      return "Получить жителей и карты";
    case "tokens":
      return `Жетоны: торговля ${effect.trade ?? 0}, исследование ${effect.explore ?? 0}`;
    case "gold":
      return `Получить ${effect.amount} золота`;
    case "goldTrade":
      return `Получить ${effect.gold} золота и ${effect.trade} жетонов торговли`;
    case "expedition":
      return `Взять ${effect.count} карты экспедиции`;
    case "newWorld":
      return "Один ресурс Нового Света при активации";
    case "upgrade":
      return `До ${effect.count} бесплатных улучшений: ${effect.tiers.map((tier) => TIER_LABEL[tier]).join(", ")}`;
    case "extraAction":
      return "Дополнительное действие";
    case "tuck":
      return `Убрать до ${effect.count} карт с руки`;
  }
}

export function cardsFromDecks(basic: CardDef[], advanced: CardDef[], newWorldCards: CardDef[]): CardDef[] {
  const cards: CardDef[] = basic.map((card) => {
    const effect = card.effect.type === "upgrade"
      ? { type: "upgrade" as const, tiers: ["farmer", "worker"] as Tier[], count: card.effect.count }
      : card.effect;
    return {
      ...card,
      deck: "basic",
      points: 3,
      effect,
      effectText: effectText(effect),
    };
  });
  for (const card of advanced) {
    const effect = card.effect.type === "upgrade"
      ? { type: "upgrade" as const, tiers: ["worker", "artisan"] as Tier[], count: card.effect.count }
      : card.effect;
    cards.push({
      ...card,
      deck: "advanced",
      points: 8,
      effect,
      effectText: effectText(effect),
    });
  }
  for (const card of newWorldCards) {
    cards.push({
      ...card,
      deck: "newWorld",
      points: 5,
      effectText: effectText(card.effect),
    });
  }
  return cards;
}

function buildCards(): CardDef[] {
  return cardsFromDecks(basicDeck as CardDef[], advancedDeck as CardDef[], newWorldDeck as CardDef[]);
}

export const CARDS: CardDef[] = [];
export const CARD_BY_ID: Record<string, CardDef> = {};

function replaceRecord<T extends { id: string }>(target: Record<string, T>, items: T[]) {
  for (const key of Object.keys(target)) delete target[key];
  for (const item of items) target[item.id] = item;
}

export function replaceCards(cards: CardDef[]) {
  CARDS.splice(0, CARDS.length, ...cards);
  replaceRecord(CARD_BY_ID, cards);
}

const HIDDEN_HAND_PREFIX = "hidden:";

export function hideHandCard(cardId: string) {
  const deck = CARD_BY_ID[cardId]?.deck;
  return deck ? `${HIDDEN_HAND_PREFIX}${deck}` : "hidden";
}

export function isHiddenHandCard(id: string) {
  return id === "hidden" || id.startsWith(HIDDEN_HAND_PREFIX);
}

export function hiddenHandDeck(id: string): DeckId | null {
  if (!id.startsWith(HIDDEN_HAND_PREFIX)) return CARD_BY_ID[id]?.deck ?? null;
  const deck = id.slice(HIDDEN_HAND_PREFIX.length);
  return deck === "basic" || deck === "advanced" || deck === "newWorld" ? deck : null;
}

replaceCards(buildCards());

export const EXPEDITIONS: ExpeditionDef[] = [];
export const EXPEDITION_BY_ID: Record<string, ExpeditionDef> = {};

export function replaceExpeditions(items: ExpeditionDef[]) {
  EXPEDITIONS.splice(0, EXPEDITIONS.length, ...items);
  replaceRecord(EXPEDITION_BY_ID, items);
}

replaceExpeditions(expeditionDeck as ExpeditionDef[]);

export function isObjectiveEffect(kind: ObjectiveDef["kind"]): boolean {
  return kind.type === "extraAction" || kind.type === "investorGold" || kind.type === "tuck" || kind.type === "exploreAsTrade";
}

export function objectiveText(kind: ObjectiveDef["kind"]): string {
  switch (kind.type) {
    case "extraAction":
      return "Потратьте 3 исследования и 3 золота, чтобы получить дополнительное действие. Раз за ход.";
    case "investorGold":
      return "Потратьте 1 инвестора и получите 5 золота. Раз за ход.";
    case "tuck":
      return "Потратьте 2 исследования и уберите 1 карту с руки. Раз за ход.";
    case "exploreAsTrade":
      return "2 жетона исследования можно потратить как 1 жетон торговли.";
    case "industryPoints": {
      const names = kind.industryIds.map((industryId) => {
        const industry = INDUSTRIES.find((item) => item.id === industryId);
        return (industry?.name ?? GOOD_NAME[industryId] ?? industryId).toLowerCase();
      });
      return `${kind.points} ${pointWord(kind.points)} за каждое построенное производство: ${names.join(", ")}.`;
    }
    case "majority":
      if (kind.metric === "tradeTokens") {
        return `${kind.first} очков за наибольший торговый флот, ${kind.second} за второе.`;
      }
      if (kind.metric === "cubes") {
        return `${kind.first} очков за наибольшее население, ${kind.second} за второе место.`;
      }
      return `${kind.first} очков за наибольшее ${majorityMetricLabel(kind.metric)}, ${kind.second} за второе.`;
    case "zoo":
      return "Каждое посещённое животное даёт ещё 1 очко.";
    case "museum":
      return "Каждый посещённый артефакт даёт ещё 1 очко.";
    case "fewOldWorld":
      return `${kind.points} очков, если открыто не больше одного острова Старого Света.`;
    case "newWorldPoints":
      return `${kind.points} очков за каждый остров Нового Света.`;
    case "handPenalty":
      return `Минус ${kind.points} очка за каждую карту, оставшуюся на руке.`;
  }
}

function pointWord(points: number): string {
  const mod10 = points % 10;
  const mod100 = points % 100;
  if (mod10 === 1 && mod100 !== 11) return "очко";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "очка";
  return "очков";
}

function majorityMetricLabel(metric: Extract<ObjectiveDef["kind"], { type: "majority" }>["metric"]): string {
  if (metric === "engineers") return "число инженеров";
  if (metric === "investors") return "число инвесторов";
  if (metric === "expeditions") return "число экспедиций";
  if (metric === "tradeTokens") return "торговый флот";
  return "население";
}

function decorateObjectives(items: Omit<ObjectiveDef, "text" | "effect">[]): ObjectiveDef[] {
  return items.map((item) => ({
    ...item,
    effect: isObjectiveEffect(item.kind),
    text: objectiveText(item.kind),
  }));
}

export const OBJECTIVES: ObjectiveDef[] = [];
export const OBJECTIVE_BY_ID: Record<string, ObjectiveDef> = {};

export function replaceObjectives(items: Omit<ObjectiveDef, "text" | "effect">[]) {
  const next = decorateObjectives(items);
  OBJECTIVES.splice(0, OBJECTIVES.length, ...next);
  replaceRecord(OBJECTIVE_BY_ID, next);
}

replaceObjectives(objectivesDeck as Omit<ObjectiveDef, "text" | "effect">[]);

export const INDUSTRY_BY_ID = Object.fromEntries([...PRINTED, ...INDUSTRIES].map((i) => [i.id, i]));
export const SHIPYARD_BY_ID = Object.fromEntries(SHIPYARDS.map((i) => [i.id, i]));
export const SHIP_BY_ID = Object.fromEntries(SHIPS.map((i) => [i.id, i]));

export function oldWorldBonusText(bonus: OldWorldDef["bonus"]): string {
  switch (bonus.type) {
    case "expedition":
      return bonus.count === 2 ? "Карты экспедиций 2" : `${bonus.count} карт экспедиции`;
    case "shipyard":
      return bonus.shipyardId === "yard1"
        ? "Верфь 1 уровня"
        : `Верфь ${SHIPYARD_BY_ID[bonus.shipyardId]?.strength ?? bonus.shipyardId}`;
    case "industry": {
      const industry = INDUSTRY_BY_ID[bonus.industryId];
      if (industry?.worker === "worker") return `${industry.name} с синими работниками`;
      return `Бесплатное производство: ${industry?.name ?? bonus.industryId}`;
    }
    case "ship":
      if (bonus.shipId === "trade1") return "Корабль с жетоном торговли";
      if (bonus.shipId === "explore1") return "Корабль с жетоном исследования";
      return `Бесплатный ${SHIP_BY_ID[bonus.shipId]?.name ?? bonus.shipId}`;
    case "cubes":
      if ((bonus.cubes.artisan ?? 0) === 1 && cubeKinds(bonus.cubes) === 1) return "Красный рабочий";
      if ((bonus.cubes.farmer ?? 0) === 2 && cubeKinds(bonus.cubes) === 1) return "2 зелёных рабочих";
      if ((bonus.cubes.worker ?? 0) === 2 && cubeKinds(bonus.cubes) === 1) return "2 синих рабочих";
      return `${(["farmer", "worker", "artisan", "engineer", "investor"] as Tier[])
        .filter((tier) => (bonus.cubes[tier] ?? 0) > 0)
        .map((tier) => `${TIER_LABEL[tier]} ${bonus.cubes[tier]}`)
        .join(", ")}`;
    case "tokens":
      if ((bonus.explore ?? 0) > 0 && !(bonus.trade ?? 0)) {
        return `${bonus.explore} жетонов исследования`;
      }
      return `${bonus.trade} жетонов торговли`;
    case "gold":
      return `${bonus.amount} золота`;
    case "upgrade":
      return `${bonus.count} бесплатных улучшения`;
  }
}

function cubeKinds(cubes: Partial<Record<Tier, number>>): number {
  return (["farmer", "worker", "artisan", "engineer", "investor"] as Tier[])
    .filter((tier) => (cubes[tier] ?? 0) > 0).length;
}

function decorateOldWorld(items: Omit<OldWorldDef, "bonusText">[]): OldWorldDef[] {
  return items.map((tile) => ({
    ...tile,
    bonusText: oldWorldBonusText(tile.bonus),
  }));
}

export const OLD_WORLD: OldWorldDef[] = [];
export const OLD_WORLD_BY_ID: Record<string, OldWorldDef> = {};

export function replaceOldWorld(items: Omit<OldWorldDef, "bonusText">[]) {
  const next = decorateOldWorld(items);
  OLD_WORLD.splice(0, OLD_WORLD.length, ...next);
  replaceRecord(OLD_WORLD_BY_ID, next);
}

replaceOldWorld(oldWorldTiles as Omit<OldWorldDef, "bonusText">[]);

export const NEW_WORLD: NewWorldDef[] = [];
export const NEW_WORLD_BY_ID: Record<string, NewWorldDef> = {};

export function replaceNewWorld(items: NewWorldDef[]) {
  NEW_WORLD.splice(0, NEW_WORLD.length, ...items);
  replaceRecord(NEW_WORLD_BY_ID, items);
}

replaceNewWorld(newWorldTiles as NewWorldDef[]);

export function bundledCatalog() {
  return {
    basic: basicDeck as CardDef[],
    advanced: advancedDeck as CardDef[],
    newWorldCards: newWorldDeck as CardDef[],
    objectives: objectivesDeck as Omit<ObjectiveDef, "text" | "effect">[],
    oldWorld: oldWorldTiles as Omit<OldWorldDef, "bonusText">[],
    newWorld: newWorldTiles as NewWorldDef[],
    expeditions: expeditionDeck as ExpeditionDef[],
  };
}

export function applyCatalog(catalog: {
  cards?: CardDef[];
  objectives?: Omit<ObjectiveDef, "text" | "effect">[];
  oldWorld?: Omit<OldWorldDef, "bonusText">[];
  newWorld?: NewWorldDef[];
  expeditions?: ExpeditionDef[];
}) {
  if (catalog.cards) replaceCards(catalog.cards.map((card) => ({ ...card, effectText: effectText(card.effect) })));
  if (catalog.objectives) replaceObjectives(catalog.objectives);
  if (catalog.oldWorld) replaceOldWorld(catalog.oldWorld);
  if (catalog.newWorld) replaceNewWorld(catalog.newWorld);
  if (catalog.expeditions) replaceExpeditions(catalog.expeditions);
}

export function resetCatalog() {
  const bundled = bundledCatalog();
  replaceCards(buildCards());
  replaceObjectives(bundled.objectives);
  replaceOldWorld(bundled.oldWorld);
  replaceNewWorld(bundled.newWorld);
  replaceExpeditions(bundled.expeditions);
}

export function liveCatalog() {
  return {
    cards: CARDS,
    objectives: OBJECTIVES.map(({ id, name, kind }) => ({ id, name, kind })),
    oldWorld: OLD_WORLD.map(({ id, name, bonus }) => ({ id, name, bonus })),
    newWorld: NEW_WORLD,
    expeditions: EXPEDITIONS,
  };
}

export const CUBE_SUPPLY: Record<Tier, number> = {
  farmer: 25,
  worker: 40,
  artisan: 25,
  engineer: 20,
  investor: 15,
};
