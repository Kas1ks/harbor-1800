import type {
  CardDef,
  CardEffect,
  DeckId,
  ExpeditionDef,
  GoodDef,
  IndustryDef,
  NewWorldDef,
  ObjectiveDef,
  OldWorldDef,
  ShipDef,
  ShipyardDef,
  Tier,
} from "./types";

export const GOODS: GoodDef[] = [
  { id: "timber", name: "Древесина" },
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
  { id: "furCoat", name: "Меховое пальто" },
  { id: "dynamite", name: "Динамит" },
  { id: "weapons", name: "Оружие" },
  { id: "rum", name: "Ром" },
  { id: "cigars", name: "Сигары" },
  { id: "chocolate", name: "Шоколад" },
  { id: "canned", name: "Консервы" },
  { id: "workClothes", name: "Рабочая одежда" },
  { id: "motor", name: "Паровые двигатели" },
  { id: "carriage", name: "Паровые повозки" },
  { id: "pennyFarthing", name: "Пенни-фартинги" },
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

export const PRINTED: IndustryDef[] = [
  { id: "print_timber", name: "Древесина", cost: [], output: "timber", worker: "farmer", copies: 0, printed: true },
  { id: "print_bricks", name: "Кирпичи", cost: [], output: "bricks", worker: "artisan", copies: 0, printed: true },
  { id: "print_sails", name: "Паруса", cost: [], output: "sails", worker: "artisan", copies: 0, printed: true },
  { id: "print_coal", name: "Уголь", cost: [], output: "coal", worker: "worker", copies: 0, printed: true },
  { id: "print_goods", name: "Товары", cost: [], output: "goods", worker: "artisan", copies: 0, printed: true },
];

export const INDUSTRIES: IndustryDef[] = [
  { id: "timber", name: "Древесина", cost: [], output: "timber", worker: "worker", copies: 2 },
  { id: "coal", name: "Уголь", cost: ["timber"], output: "coal", worker: "worker", copies: 2 },
  { id: "bricks", name: "Кирпичи", cost: ["timber"], output: "bricks", worker: "worker", copies: 2 },
  { id: "beer", name: "Пиво", cost: ["timber"], output: "beer", worker: "worker", copies: 2 },
  { id: "bread", name: "Хлеб", cost: ["timber"], output: "bread", worker: "worker", copies: 2 },
  { id: "brass", name: "Латунь", cost: ["coal", "timber"], output: "brass", worker: "worker", copies: 2 },
  { id: "windows", name: "Окна", cost: ["glass", "timber"], output: "windows", worker: "artisan", copies: 2 },
  { id: "champagne", name: "Шампанское", cost: ["glass", "goods"], output: "champagne", worker: "artisan", copies: 2 },
  { id: "goods", name: "Товары", cost: ["bricks"], output: "goods", worker: "worker", copies: 2 },
  { id: "steel", name: "Стальные балки", cost: ["coal", "brass"], output: "steel", worker: "worker", copies: 2 },
  { id: "sails", name: "Паруса", cost: ["timber"], output: "sails", worker: "worker", copies: 2 },
  { id: "schnapps", name: "Шнапс", cost: ["timber", "goods"], output: "schnapps", worker: "artisan", copies: 2 },
  { id: "glass", name: "Стекло", cost: ["timber", "coal"], output: "glass", worker: "worker", copies: 2 },
  { id: "glasses", name: "Очки", cost: ["glass"], output: "glasses", worker: "artisan", copies: 2 },
  { id: "watches", name: "Карманные часы", cost: ["brass", "glass"], output: "watches", worker: "engineer", copies: 2 },
  { id: "sewing", name: "Швейные машины", cost: ["steel", "workClothes"], output: "sewing", worker: "engineer", copies: 2 },
  { id: "cotton_mill_1", name: "Хлопковая ткань — вариант 1", cost: ["cotton", "timber"], output: "cottonCloth", worker: "worker", copies: 2 },
  { id: "cotton_mill_2", name: "Хлопковая ткань — вариант 2", cost: ["cotton", "sails"], output: "cottonCloth", worker: "worker", copies: 2 },
  { id: "coffee", name: "Кофе", cost: ["coffeeBeans", "timber"], output: "coffee", worker: "worker", copies: 2 },
  { id: "sausage", name: "Колбаса", cost: ["timber", "goods"], output: "sausage", worker: "artisan", copies: 2 },
  { id: "soap", name: "Мыло", cost: ["timber", "coal"], output: "soap", worker: "artisan", copies: 2 },
  { id: "furCoat", name: "Меховое пальто", cost: ["workClothes"], output: "furCoat", worker: "artisan", copies: 2 },
  { id: "dynamite", name: "Динамит", cost: ["coal", "timber"], output: "dynamite", worker: "artisan", copies: 2 },
  { id: "weapons", name: "Оружие", cost: ["steel", "timber"], output: "weapons", worker: "artisan", copies: 2 },
  { id: "rum", name: "Ром", cost: ["sugarcane", "timber"], output: "rum", worker: "artisan", copies: 2 },
  { id: "cigars", name: "Сигары", cost: ["tobacco", "timber"], output: "cigars", worker: "artisan", copies: 2 },
  { id: "chocolate", name: "Шоколад", cost: ["cocoa", "timber"], output: "chocolate", worker: "artisan", copies: 2 },
  { id: "canned", name: "Консервы", cost: ["timber", "goods"], output: "canned", worker: "worker", copies: 2 },
  { id: "workClothes", name: "Рабочая одежда", cost: ["sails"], output: "workClothes", worker: "worker", copies: 2 },
  { id: "motor", name: "Паровые двигатели", cost: ["steel", "coal"], output: "motor", worker: "engineer", copies: 2 },
  { id: "carriage", name: "Паровые повозки", cost: ["steel", "motor"], output: "carriage", worker: "engineer", copies: 2 },
  { id: "pennyFarthing", name: "Пенни-фартинги", cost: ["steel", "windows"], output: "pennyFarthing", worker: "engineer", copies: 2 },
  { id: "bulbs", name: "Лампочки", cost: ["glass", "steel"], output: "bulbs", worker: "engineer", copies: 2 },
  { id: "gramophone", name: "Граммофоны", cost: ["steel", "workClothes"], output: "gramophone", worker: "engineer", copies: 2 },
  { id: "advancedWeapons", name: "Усовершенствованное оружие", cost: ["steel", "weapons"], output: "advancedWeapons", worker: "engineer", copies: 2 },
];

export const SHIPYARDS: ShipyardDef[] = [
  { id: "yard1", name: "Верфь — уровень 1", strength: 1, cost: [], copies: 4 },
  { id: "yard2", name: "Верфь — уровень 2", strength: 2, cost: ["timber", "bricks"], copies: 6 },
  { id: "yard3", name: "Верфь — уровень 3", strength: 3, cost: ["steel", "windows"], copies: 4 },
];

export const SHIPS: ShipDef[] = [
  { id: "trade1", name: "Торговый корабль — уровень 1", kind: "trade", strength: 1, cost: ["sails", "timber"], copies: 6 },
  { id: "trade2", name: "Торговый корабль — уровень 2", kind: "trade", strength: 2, cost: ["sails", "goods", "timber"], copies: 6 },
  { id: "trade3", name: "Торговый корабль — уровень 3", kind: "trade", strength: 3, cost: ["sails", "goods", "timber", "windows"], copies: 6 },
  { id: "explore1", name: "Исследовательский корабль — уровень 1", kind: "explore", strength: 1, cost: ["sails", "timber", "weapons"], copies: 6 },
  { id: "explore2", name: "Исследовательский корабль — уровень 2", kind: "explore", strength: 2, cost: ["sails", "timber", "weapons", "goods"], copies: 6 },
  { id: "explore3", name: "Исследовательский корабль — уровень 3", kind: "explore", strength: 3, cost: ["sails", "weapons", "steel", "windows"], copies: 6 },
];

export const HIRE_COST: Record<Tier, string[]> = {
  farmer: ["timber"],
  worker: ["timber", "bricks"],
  artisan: ["bricks", "goods"],
  engineer: ["coal", "goods", "steel", "windows"],
  investor: ["windows", "bulbs", "motor"],
};

export const UPGRADE_COST: Record<string, string[]> = {
  "farmer>worker": ["bricks"],
  "worker>artisan": ["coal", "goods"],
  "artisan>engineer": ["steel", "windows"],
  "engineer>investor": ["bulbs", "motor"],
};

export const RECALL_COST: Record<Tier, number> = {
  farmer: 1,
  worker: 1,
  artisan: 2,
  engineer: 2,
  investor: 3,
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

const NAMES = [
  "Пекарь", "Рыбак", "Плотник", "Швея", "Кучер", "Садовник", "Писарь", "Стражник",
  "Трактирщик", "Мельник", "Кузнец", "Каменщик", "Моряк", "Врач", "Учитель", "Ювелир",
  "Капитан", "Архитектор", "Банкир", "Фабрикант", "Консул", "Изобретатель", "Меценат", "Судовладелец",
];

function effectText(effect: CardEffect): string {
  switch (effect.type) {
    case "cubes":
      return "Получить жителей и карты";
    case "tokens":
      return `Жетоны: торговля ${effect.trade ?? 0}, исследование ${effect.explore ?? 0}`;
    case "gold":
      return `Получить ${effect.amount} золота`;
    case "expedition":
      return `Взять ${effect.count} карты экспедиции`;
    case "newWorld":
      return "Один ресурс Нового Света при активации";
    case "upgrade":
      return `До ${effect.count} бесплатных улучшений`;
    case "extraAction":
      return "Дополнительное действие в этот ход";
    case "tuck":
      return "Убрать до 2 карт с руки только в этот ход";
  }
}

function buildCards(): CardDef[] {
  const cards: CardDef[] = [];
  const basicNeeds = [
    ["timber", "bricks"], ["timber", "bread"], ["timber", "sails"], ["bricks", "beer"],
    ["coal", "goods"], ["sails", "soap"], ["timber", "bread"], ["sausage", "beer"],
    ["bricks", "sails"], ["coal", "timber"], ["goods", "timber"], ["bread", "beer"],
  ];
  const basicEffects: CardEffect[] = [
    { type: "gold", amount: 2 },
    { type: "cubes", cubes: { farmer: 1 } },
    { type: "cubes", cubes: { worker: 1 } },
    { type: "tokens", trade: 1 },
    { type: "tokens", explore: 1 },
    { type: "expedition", count: 2 },
    { type: "upgrade", tiers: ["farmer"], count: 2 },
    { type: "gold", amount: 3 },
    { type: "cubes", cubes: { farmer: 1, worker: 1 } },
    { type: "tokens", trade: 2 },
    { type: "extraAction" },
    { type: "tuck", count: 2 },
  ];
  for (let i = 0; i < 46; i++) {
    const effect = basicEffects[i % basicEffects.length];
    cards.push({
      id: `b${i}`,
      deck: "basic",
      name: NAMES[i % NAMES.length],
      points: 3,
      costGoods: basicNeeds[i % basicNeeds.length],
      costCubes: i % 5 === 0 ? { worker: 1 } : {},
      effect,
      effectText: effectText(effect),
    });
  }
  const advNeeds = [
    ["steel", "windows"], ["soap", "beer", "workClothes"], ["weapons", "goods"], ["canned", "bread"],
    ["pennyFarthing", "bulbs"], ["sewing", "windows"], ["gramophone", "steel"], ["motor", "coal"],
    ["chocolate", "coffee"], ["rum", "cigars"], ["cottonCloth", "soap"], ["brass", "glass"],
  ];
  const advEffects: CardEffect[] = [
    { type: "gold", amount: 4 },
    { type: "cubes", cubes: { artisan: 1 } },
    { type: "cubes", cubes: { engineer: 1 } },
    { type: "tokens", trade: 2 },
    { type: "tokens", explore: 2 },
    { type: "expedition", count: 2 },
    { type: "upgrade", tiers: ["artisan", "engineer"], count: 2 },
    { type: "cubes", cubes: { investor: 1 } },
    { type: "extraAction" },
    { type: "tuck", count: 2 },
    { type: "gold", amount: 5 },
    { type: "tokens", trade: 1, explore: 1 },
  ];
  for (let i = 0; i < 32; i++) {
    const effect = advEffects[i % advEffects.length];
    cards.push({
      id: `a${i}`,
      deck: "advanced",
      name: NAMES[(i + 8) % NAMES.length],
      points: 8,
      costGoods: advNeeds[i % advNeeds.length],
      costCubes: i % 4 === 0 ? { artisan: 1 } : {},
      costExplore: i % 6 === 0 ? 1 : 0,
      effect,
      effectText: effectText(effect),
    });
  }
  const nwNeeds = [
    ["rum", "sugarcane"], ["cigars", "tobacco"], ["chocolate", "cocoa"], ["coffee", "coffeeBeans"],
    ["cottonCloth", "cotton"], ["rubber", "steel"], ["rum", "cigars"], ["chocolate", "coffee"],
  ];
  const nwEffects: CardEffect[] = [
    { type: "newWorld", goods: ["sugarcane", "tobacco", "cocoa"] },
    { type: "newWorld", goods: ["coffeeBeans", "cotton", "rubber"] },
    { type: "gold", amount: 3 },
    { type: "tokens", explore: 2 },
    { type: "expedition", count: 2 },
    { type: "upgrade", tiers: ["worker", "artisan"], count: 2 },
    { type: "cubes", cubes: { worker: 1 } },
    { type: "extraAction" },
  ];
  for (let i = 0; i < 24; i++) {
    const effect = nwEffects[i % nwEffects.length];
    cards.push({
      id: `n${i}`,
      deck: "newWorld",
      name: `Островитянин ${i + 1}`,
      points: 5,
      costGoods: nwNeeds[i % nwNeeds.length],
      costCubes: {},
      costTrade: i % 3 === 0 ? 1 : 0,
      effect,
      effectText: effectText(effect),
    });
  }
  return cards;
}

export const CARDS = buildCards();
export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export const EXPEDITIONS: ExpeditionDef[] = Array.from({ length: 22 }, (_, i) => {
  const tiers: Tier[] = ["artisan", "engineer", "investor"];
  return {
    id: `e${i}`,
    animal: ["Попугай", "Лама", "Ягуар", "Тукан", "Ленивец", "Тапир"][i % 6],
    artifact: ["Маска", "Идол", "Карта", "Амулет", "Сосуд", "Компас"][i % 6],
    animalTier: tiers[i % 3],
    artifactTier: tiers[(i + 1) % 3],
    animalPoints: 1 + (i % 3),
    artifactPoints: 1 + ((i + 1) % 3),
  };
});
export const EXPEDITION_BY_ID = Object.fromEntries(EXPEDITIONS.map((e) => [e.id, e]));

export const OBJECTIVES: ObjectiveDef[] = [
  { id: "extra", name: "Советник гавани", text: "Потратьте 3 исследования и 3 золота, чтобы получить дополнительное действие. Раз за ход.", kind: { type: "extraAction" }, effect: true },
  { id: "investor", name: "Меценат", text: "Потратьте 1 инвестора и получите 5 золота. Раз за ход.", kind: { type: "investorGold" }, effect: true },
  { id: "editor", name: "Редактор", text: "Потратьте 2 исследования и уберите 1 карту с руки. Раз за ход.", kind: { type: "tuck" }, effect: true },
  { id: "convert", name: "Штурман", text: "2 жетона исследования можно потратить как 1 жетон торговли.", kind: { type: "exploreAsTrade" }, effect: true },
  { id: "pennyFarthing", name: "Городские улицы", text: "6 очков, если построены пенни-фартинги.", kind: { type: "industryPoints", industryId: "pennyFarthing", points: 6 }, effect: false },
  { id: "gramophone", name: "Вечерний салон", text: "6 очков, если построена граммофонная фабрика.", kind: { type: "industryPoints", industryId: "gramophone", points: 6 }, effect: false },
  { id: "motor", name: "Паровой век", text: "6 очков, если построен машиностроительный завод.", kind: { type: "industryPoints", industryId: "motor", points: 6 }, effect: false },
  { id: "sewing", name: "Швейный квартал", text: "5 очков за фабрику швейных машин.", kind: { type: "industryPoints", industryId: "sewing", points: 5 }, effect: false },
  { id: "rum", name: "Ромовый причал", text: "5 очков за ромовый завод.", kind: { type: "industryPoints", industryId: "rum", points: 5 }, effect: false },
  { id: "cigars", name: "Сигарный клуб", text: "5 очков за сигарную фабрику.", kind: { type: "industryPoints", industryId: "cigars", points: 5 }, effect: false },
  { id: "people", name: "Большой город", text: "10 очков за наибольшее население, 4 за второе место.", kind: { type: "majority", metric: "cubes", first: 10, second: 4 }, effect: false },
  { id: "engineers", name: "Политехнический совет", text: "10 очков за наибольшее число инженеров, 4 за второе.", kind: { type: "majority", metric: "engineers", first: 10, second: 4 }, effect: false },
  { id: "investors", name: "Биржевой круг", text: "10 очков за наибольшее число инвесторов, 4 за второе.", kind: { type: "majority", metric: "investors", first: 10, second: 4 }, effect: false },
  { id: "fleet", name: "Торговая палата", text: "10 очков за наибольший торговый флот, 4 за второе.", kind: { type: "majority", metric: "tradeTokens", first: 10, second: 4 }, effect: false },
  { id: "voyage", name: "Дальние плавания", text: "10 очков за наибольшее число экспедиций, 4 за второе.", kind: { type: "majority", metric: "expeditions", first: 10, second: 4 }, effect: false },
  { id: "zoo", name: "Зоопарк", text: "Каждое посещённое животное даёт ещё 1 очко.", kind: { type: "zoo" }, effect: false },
  { id: "museum", name: "Музей", text: "Каждый посещённый артефакт даёт ещё 1 очко.", kind: { type: "museum" }, effect: false },
  { id: "home", name: "Родной берег", text: "18 очков, если открыто не больше одного острова Старого Света.", kind: { type: "fewOldWorld", points: 18 }, effect: false },
  { id: "colony", name: "Новые земли", text: "6 очков за каждый остров Нового Света.", kind: { type: "newWorldPoints", points: 6 }, effect: false },
  { id: "rush", name: "Спешка", text: "Минус 2 очка за каждую карту, оставшуюся на руке.", kind: { type: "handPenalty", points: 2 }, effect: false },
];
export const OBJECTIVE_BY_ID = Object.fromEntries(OBJECTIVES.map((o) => [o.id, o]));

export const OLD_WORLD: OldWorldDef[] = [
  { id: "ow1", name: "Северный мыс", bonusText: "2 жетона торговли", bonus: { type: "tokens", trade: 2 } },
  { id: "ow2", name: "Туманная бухта", bonusText: "2 жетона исследования", bonus: { type: "tokens", explore: 2 } },
  { id: "ow3", name: "Картографическая гавань", bonusText: "2 карты экспедиции", bonus: { type: "expedition", count: 2 } },
  { id: "ow4", name: "Купеческий посад", bonusText: "3 золота", bonus: { type: "gold", amount: 3 } },
  { id: "ow5", name: "Хлебный берег", bonusText: "Бесплатный хлеб", bonus: { type: "industry", industryId: "bread" } },
  { id: "ow6", name: "Корабельный двор", bonusText: "Бесплатная верфь II", bonus: { type: "shipyard", shipyardId: "yard2" } },
  { id: "ow7", name: "Рейд", bonusText: "Бесплатный торговый шлюп", bonus: { type: "ship", shipId: "trade1" } },
  { id: "ow8", name: "Рабочий посёлок", bonusText: "2 рабочих и карты", bonus: { type: "cubes", cubes: { worker: 2 } } },
  { id: "ow9", name: "Складской мыс", bonusText: "Бесплатные товары", bonus: { type: "industry", industryId: "goods" } },
  { id: "ow10", name: "Дальняя коса", bonusText: "Бесплатный исследовательский шлюп", bonus: { type: "ship", shipId: "explore1" } },
  { id: "ow11", name: "Ремесленная слобода", bonusText: "2 бесплатных улучшения фермеров", bonus: { type: "upgrade", count: 2 } },
  { id: "ow12", name: "Золотая отмель", bonusText: "4 золота", bonus: { type: "gold", amount: 4 } },
];
export const OLD_WORLD_BY_ID = Object.fromEntries(OLD_WORLD.map((o) => [o.id, o]));

export const NEW_WORLD: NewWorldDef[] = [
  { id: "nw1", name: "Тростниковый атолл", goods: ["sugarcane", "tobacco", "cocoa"] },
  { id: "nw2", name: "Кофейный берег", goods: ["coffeeBeans", "cotton", "rubber"] },
  { id: "nw3", name: "Табачный риф", goods: ["tobacco", "sugarcane", "cotton"] },
  { id: "nw4", name: "Какаовая лагуна", goods: ["cocoa", "coffeeBeans", "sugarcane"] },
  { id: "nw5", name: "Хлопковый мыс", goods: ["cotton", "rubber", "tobacco"] },
  { id: "nw6", name: "Каучуковая бухта", goods: ["rubber", "cocoa", "coffeeBeans"] },
  { id: "nw7", name: "Пряный остров", goods: ["sugarcane", "coffeeBeans", "rubber"] },
  { id: "nw8", name: "Зелёный архипелаг", goods: ["tobacco", "cocoa", "cotton"] },
];
export const NEW_WORLD_BY_ID = Object.fromEntries(NEW_WORLD.map((o) => [o.id, o]));

export const INDUSTRY_BY_ID = Object.fromEntries([...PRINTED, ...INDUSTRIES].map((i) => [i.id, i]));
export const SHIPYARD_BY_ID = Object.fromEntries(SHIPYARDS.map((i) => [i.id, i]));
export const SHIP_BY_ID = Object.fromEntries(SHIPS.map((i) => [i.id, i]));

export const CUBE_SUPPLY: Record<Tier, number> = {
  farmer: 25,
  worker: 40,
  artisan: 25,
  engineer: 20,
  investor: 15,
};
