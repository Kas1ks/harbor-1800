import { TIERS, type EffectChoice, type ExpeditionPick, type GameAction, type OldWorldPlace, type PayChoice, type Tier } from "./types";

const ACTION_TYPES = new Set([
  "festival",
  "shiftEnd",
  "swap",
  "play",
  "activate",
  "hire",
  "upgrade",
  "expandIndustry",
  "expandShipyard",
  "expandShips",
  "oldWorld",
  "newWorld",
  "expedition",
  "objective",
  "endTurn",
  "scoreExpeditions",
  "undo",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`Нет поля: ${label}`);
  return value;
}

function asTier(value: unknown): Tier {
  if (typeof value !== "string" || !TIERS.includes(value as Tier)) throw new Error("Неизвестный житель");
  return value as Tier;
}

function asStringList(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) throw new Error(`Некорректный список: ${label}`);
  return value;
}

function parsePay(value: unknown): PayChoice {
  if (value == null) return {};
  if (!isRecord(value)) throw new Error("Некорректная оплата");
  const pay: PayChoice = {};
  if (value.manual != null) {
    if (typeof value.manual !== "boolean") throw new Error("Некорректная оплата");
    pay.manual = value.manual;
  }
  if (value.trades != null) {
    if (!Array.isArray(value.trades)) throw new Error("Некорректная оплата");
    pay.trades = value.trades.map((item) => {
      if (!isRecord(item)) throw new Error("Некорректная оплата");
      const fromSeat = Number(item.fromSeat);
      if (!Number.isInteger(fromSeat)) throw new Error("Некорректная оплата");
      return { good: asString(item.good, "товар"), fromSeat };
    });
  }
  if (value.newWorld != null) pay.newWorld = asStringList(value.newWorld, "Новый Свет");
  if (value.produce != null) pay.produce = asStringList(value.produce, "производство");
  if (value.recalls != null) {
    if (!Array.isArray(value.recalls)) throw new Error("Некорректная оплата");
    pay.recalls = value.recalls.map((item) => {
      if (!isRecord(item)) throw new Error("Некорректная оплата");
      const from = item.from === "exhausted" ? "exhausted" : asString(item.from, "источник");
      return { tier: asTier(item.tier), from };
    });
  }
  return pay;
}

function parseUpgradeSteps(value: unknown): { tier: Tier; from?: "home" | string }[] {
  if (!Array.isArray(value)) throw new Error("Нет шагов улучшения");
  return value.map((item) => {
    if (!isRecord(item)) throw new Error("Некорректное улучшение");
    const from = item.from == null ? undefined : item.from === "home" ? "home" : asString(item.from, "источник");
    return { tier: asTier(item.tier), from };
  });
}

function parseChoice(value: unknown): EffectChoice | undefined {
  if (value == null) return undefined;
  if (!isRecord(value)) throw new Error("Некорректный выбор карты");
  const choice: EffectChoice = {};
  if (value.newWorldGood != null) choice.newWorldGood = asString(value.newWorldGood, "ресурс");
  if (value.tuck != null) choice.tuck = asStringList(value.tuck, "сброс");
  if (value.upgrade != null) choice.upgrade = parseUpgradeSteps(value.upgrade);
  return choice;
}

function parsePlace(value: unknown): OldWorldPlace | undefined {
  if (value == null) return undefined;
  if (!isRecord(value)) throw new Error("Некорректная постановка острова");
  const place: OldWorldPlace = {};
  if (value.industryCell != null) place.industryCell = asString(value.industryCell, "клетка");
  if (value.shipCell != null) place.shipCell = asString(value.shipCell, "клетка");
  if (value.upgrade != null) place.upgrade = parseUpgradeSteps(value.upgrade);
  return place;
}

export function parseGameAction(raw: unknown): GameAction {
  if (!isRecord(raw) || typeof raw.type !== "string" || !ACTION_TYPES.has(raw.type)) {
    throw new Error("Неизвестное действие");
  }
  switch (raw.type) {
    case "festival":
    case "expedition":
    case "endTurn":
    case "undo":
      return { type: raw.type };
    case "scoreExpeditions": {
      if (!Array.isArray(raw.picks)) throw new Error("Нет выбора экспедиций");
      const picks: ExpeditionPick[] = raw.picks.map((item) => {
        if (!isRecord(item)) throw new Error("Некорректный выбор экспедиции");
        const index = Number(item.index);
        if (!Number.isInteger(index) || index < 0) throw new Error("Некорректный выбор экспедиции");
        if (item.half !== "animal" && item.half !== "artifact") throw new Error("Некорректный выбор экспедиции");
        return { index, half: item.half };
      });
      return { type: "scoreExpeditions", picks };
    }
    case "shiftEnd": {
      if (!Array.isArray(raw.cubes)) throw new Error("Нет жителей для конца смены");
      return {
        type: "shiftEnd",
        cubes: raw.cubes.map((item) => {
          if (!isRecord(item)) throw new Error("Некорректный конец смены");
          const from = item.from === "exhausted" ? "exhausted" : asString(item.from, "источник");
          return { tier: asTier(item.tier), from };
        }),
      };
    }
    case "swap":
      return { type: "swap", cardUids: asStringList(raw.cardUids, "карты") };
    case "play":
      return { type: "play", cardUid: asString(raw.cardUid, "карта"), pay: parsePay(raw.pay), choice: parseChoice(raw.choice) };
    case "activate":
      return { type: "activate", cardUid: asString(raw.cardUid, "карта"), choice: parseChoice(raw.choice) };
    case "hire": {
      if (!Array.isArray(raw.tiers)) throw new Error("Нет жителей для найма");
      return { type: "hire", tiers: raw.tiers.map(asTier), pay: parsePay(raw.pay) };
    }
    case "upgrade":
      return { type: "upgrade", steps: parseUpgradeSteps(raw.steps), pay: parsePay(raw.pay) };
    case "expandIndustry":
      return {
        type: "expandIndustry",
        industryId: asString(raw.industryId, "промышленность"),
        cellId: asString(raw.cellId, "клетка"),
        pay: parsePay(raw.pay),
        removeUid: raw.removeUid == null ? undefined : asString(raw.removeUid, "жетон"),
        construction: raw.construction === true,
      };
    case "expandShipyard":
      return {
        type: "expandShipyard",
        shipyardId: asString(raw.shipyardId, "верфь"),
        cellId: asString(raw.cellId, "клетка"),
        pay: parsePay(raw.pay),
        removeUid: raw.removeUid == null ? undefined : asString(raw.removeUid, "жетон"),
      };
    case "expandShips": {
      if (!Array.isArray(raw.ships)) throw new Error("Нет кораблей");
      return {
        type: "expandShips",
        ships: raw.ships.map((item) => {
          if (!isRecord(item)) throw new Error("Некорректный корабль");
          return { shipId: asString(item.shipId, "корабль"), cellId: asString(item.cellId, "клетка") };
        }),
        pay: parsePay(raw.pay),
        removeUid: raw.removeUid == null ? undefined : asString(raw.removeUid, "жетон"),
      };
    }
    case "oldWorld":
      return { type: "oldWorld", pay: parsePay(raw.pay), place: parsePlace(raw.place) };
    case "newWorld":
      return { type: "newWorld", pay: raw.pay == null ? undefined : parsePay(raw.pay) };
    case "objective":
      return {
        type: "objective",
        objectiveId: asString(raw.objectiveId, "задание"),
        cardUid: raw.cardUid == null ? undefined : asString(raw.cardUid, "карта"),
        pay: raw.pay == null ? undefined : parsePay(raw.pay),
      };
    default:
      throw new Error("Неизвестное действие");
  }
}
