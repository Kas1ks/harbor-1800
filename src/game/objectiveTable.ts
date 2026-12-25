import { INDUSTRIES, GOOD_NAME, isObjectiveEffect, objectiveText } from "./data";
import { normalizeCardName, suggestUniqueName } from "./cardTable";
import type { MajorityMetric, ObjectiveDef, ObjectiveKind } from "./types";

export type ObjectiveKindType = ObjectiveKind["type"];

export interface ObjectiveTableRow {
  id: string;
  name: string;
  kindType: ObjectiveKindType;
  detail: string;
}

export const OBJECTIVE_KINDS: { id: ObjectiveKindType; label: string; hint: string; detail: string }[] = [
  { id: "extraAction", label: "Дополнительное действие", hint: "можно оставить пустым", detail: "" },
  { id: "investorGold", label: "Инвестор даёт золото", hint: "можно оставить пустым", detail: "" },
  { id: "tuck", label: "Убрать карту с руки", hint: "можно оставить пустым", detail: "" },
  { id: "exploreAsTrade", label: "Исследование как торговля", hint: "можно оставить пустым", detail: "" },
  { id: "industryPoints", label: "Очки за производство", hint: "велосипед, 6", detail: "велосипед, 6" },
  { id: "majority", label: "Большинство", hint: "население, 10, 4", detail: "население, 10, 4" },
  { id: "zoo", label: "Зоопарк", hint: "можно оставить пустым", detail: "" },
  { id: "museum", label: "Музей", hint: "можно оставить пустым", detail: "" },
  { id: "fewOldWorld", label: "Мало островов Старого Света", hint: "число очков, например 18", detail: "18" },
  { id: "newWorldPoints", label: "Острова Нового Света", hint: "число очков, например 6", detail: "6" },
  { id: "handPenalty", label: "Штраф за карты на руке", hint: "число очков, например 2", detail: "2" },
];

const KIND_BY_ID = Object.fromEntries(OBJECTIVE_KINDS.map((item) => [item.id, item]));

const INDUSTRY_BY_NAME: Record<string, string> = {
  ...Object.fromEntries(INDUSTRIES.map((industry) => [industry.name.toLowerCase(), industry.id])),
  ...Object.fromEntries(INDUSTRIES.map((industry) => [industry.id.toLowerCase(), industry.id])),
};

const OUTPUT_INDUSTRIES = INDUSTRIES.reduce<Record<string, string[]>>((map, industry) => {
  const key = (GOOD_NAME[industry.output] ?? industry.output).toLowerCase();
  map[key] = [...(map[key] ?? []), industry.id];
  return map;
}, {});

const METRIC_BY_NAME: Record<string, MajorityMetric> = {
  население: "cubes",
  жители: "cubes",
  cubes: "cubes",
  инженеры: "engineers",
  "число инженеров": "engineers",
  engineers: "engineers",
  инвесторы: "investors",
  "число инвесторов": "investors",
  investors: "investors",
  "торговый флот": "tradeTokens",
  торговля: "tradeTokens",
  tradetokens: "tradeTokens",
  экспедиции: "expeditions",
  "число экспедиций": "expeditions",
  expeditions: "expeditions",
};

const METRIC_LABEL: Record<MajorityMetric, string> = {
  cubes: "население",
  engineers: "инженеры",
  investors: "инвесторы",
  tradeTokens: "торговый флот",
  expeditions: "экспедиции",
};

export function objectiveWhen(kindType: ObjectiveKindType): string {
  return isObjectiveEffect({ type: kindType } as ObjectiveKind) ? "во время игры" : "в конце игры";
}

export function objectiveKindHint(kindType: ObjectiveKindType): string {
  return KIND_BY_ID[kindType]?.hint ?? "";
}

export function defaultObjectiveDetail(kindType: ObjectiveKindType): string {
  return KIND_BY_ID[kindType]?.detail ?? "";
}

export function isObjectiveKindType(value: string): value is ObjectiveKindType {
  return OBJECTIVE_KINDS.some((item) => item.id === value);
}

export function objectiveToRow(objective: ObjectiveDef): ObjectiveTableRow {
  return {
    id: objective.id,
    name: objective.name,
    kindType: objective.kind.type,
    detail: formatObjectiveDetail(objective.kind),
  };
}

export function rowToObjective(row: ObjectiveTableRow, index: number): ObjectiveDef {
  const kind = parseObjectiveKind(row.kindType, row.detail);
  return {
    id: row.id.trim() || `obj${index + 1}`,
    name: row.name.trim() || `Задание ${index + 1}`,
    text: objectiveText(kind),
    kind,
    effect: isObjectiveEffect(kind),
  };
}

export function duplicateObjectiveNameHint(rows: { name: string }[], index: number): string | null {
  const name = rows[index]?.name ?? "";
  const key = normalizeCardName(name);
  if (!key) return null;
  const earlier = rows.slice(0, index).some((row) => normalizeCardName(row.name) === key);
  if (!earlier) return null;
  const taken = rows.filter((_, i) => i !== index).map((row) => row.name);
  return suggestUniqueName(name, taken);
}

export function validateObjectiveKind(kind: ObjectiveKind): void {
  objectiveText(kind);
  if (kind.type === "industryPoints") {
    if (!kind.industryIds?.length) throw new Error("У задания за производство нужно указать хотя бы одно производство");
    for (const industryId of kind.industryIds) {
      if (!INDUSTRIES.some((industry) => industry.id === industryId)) {
        throw new Error(`Неизвестное производство: ${industryId}`);
      }
    }
    if (!Number.isFinite(kind.points) || kind.points <= 0) {
      throw new Error("У задания за производство должно быть положительное число очков");
    }
  }
  if (kind.type === "majority") {
    if (!METRIC_LABEL[kind.metric]) throw new Error("Неизвестный показатель большинства");
    if (!Number.isFinite(kind.first) || !Number.isFinite(kind.second) || kind.first <= 0 || kind.second < 0) {
      throw new Error("У большинства должны быть очки за первое и второе место");
    }
  }
  if (kind.type === "fewOldWorld" || kind.type === "newWorldPoints" || kind.type === "handPenalty") {
    if (!Number.isFinite(kind.points) || kind.points <= 0) {
      throw new Error("У задания должно быть положительное число очков");
    }
  }
}

function formatObjectiveDetail(kind: ObjectiveKind): string {
  switch (kind.type) {
    case "industryPoints": {
      const names = kind.industryIds.map((industryId) => {
        const industry = INDUSTRIES.find((item) => item.id === industryId);
        return (industry?.name ?? industryId).toLowerCase();
      });
      return `${names.join(", ")}, ${kind.points}`;
    }
    case "majority":
      return `${METRIC_LABEL[kind.metric]}, ${kind.first}, ${kind.second}`;
    case "fewOldWorld":
    case "newWorldPoints":
    case "handPenalty":
      return String(kind.points);
    default:
      return "";
  }
}

function parseObjectiveKind(kindType: string, detail: string): ObjectiveKind {
  if (!isObjectiveKindType(kindType)) throw new Error(`Неизвестное задание: ${kindType}`);
  const parts = detail.split(/[,;]+/).map((item) => item.trim()).filter(Boolean);
  switch (kindType) {
    case "extraAction":
    case "investorGold":
    case "tuck":
    case "exploreAsTrade":
    case "zoo":
    case "museum":
      return { type: kindType };
    case "industryPoints": {
      if (parts.length < 2) throw new Error("Для производства укажите название и очки: велосипед, 6");
      const points = Number(parts[parts.length - 1]);
      const industryIds = parts.slice(0, -1).flatMap((part) => part.split(/[\\/]+/).map((item) => item.trim()).filter(Boolean)).map((name) => resolveIndustry(name.toLowerCase()));
      if (!industryIds.length) throw new Error("Для производства укажите название и очки: велосипед, 6");
      if (new Set(industryIds).size !== industryIds.length) throw new Error("Производства в задании не должны повторяться");
      return { type: "industryPoints", industryIds, points };
    }
    case "majority": {
      if (parts.length < 3) throw new Error("Для большинства укажите показатель и очки: население, 10, 4");
      const metric = METRIC_BY_NAME[parts[0].toLowerCase()];
      if (!metric) throw new Error(`Неизвестный показатель большинства: ${parts[0]}`);
      return { type: "majority", metric, first: Number(parts[1]), second: Number(parts[2]) };
    }
    case "fewOldWorld":
    case "newWorldPoints":
    case "handPenalty": {
      if (parts.length < 1) throw new Error("Укажите число очков");
      return { type: kindType, points: Number(parts[0]) };
    }
  }
}

function resolveIndustry(name: string): string {
  const direct = INDUSTRY_BY_NAME[name];
  if (direct) return direct;
  const byOutput = OUTPUT_INDUSTRIES[name] ?? [];
  if (byOutput.length === 1) return byOutput[0];
  if (byOutput.length > 1) {
    throw new Error(`У товара «${name}» несколько производств, укажите точное название`);
  }
  throw new Error(`Неизвестное производство: ${name}`);
}
