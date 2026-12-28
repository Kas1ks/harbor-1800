import { normalizeCardName, suggestUniqueName } from "./cardTable";
import type { ExpeditionDef, Tier } from "./types";

export const EXPEDITION_TIERS: Tier[] = ["artisan", "engineer", "investor"];

export interface ExpeditionTableRow {
  id: string;
  animal: string;
  animalTier: Tier;
  animalPoints: string;
  artifact: string;
  artifactTier: Tier;
  artifactPoints: string;
}

export function isExpeditionTier(value: string): value is Tier {
  return (EXPEDITION_TIERS as string[]).includes(value);
}

export function expeditionToRow(card: ExpeditionDef): ExpeditionTableRow {
  return {
    id: card.id,
    animal: card.animal,
    animalTier: isExpeditionTier(card.animalTier) ? card.animalTier : "artisan",
    animalPoints: String(card.animalPoints),
    artifact: card.artifact,
    artifactTier: isExpeditionTier(card.artifactTier) ? card.artifactTier : "engineer",
    artifactPoints: String(card.artifactPoints),
  };
}

function parsePoints(value: string, label: string): number {
  const points = Number(value.trim());
  if (!Number.isInteger(points) || points < 1 || points > 9) {
    throw new Error(`${label}: очки от 1 до 9`);
  }
  return points;
}

export function rowToExpedition(row: ExpeditionTableRow, index: number): ExpeditionDef {
  if (!isExpeditionTier(row.animalTier) || !isExpeditionTier(row.artifactTier)) {
    throw new Error(`У карты ${index + 1} житель должен быть ремесленником, инженером или инвестором`);
  }
  return {
    id: row.id.trim() || `e${index}`,
    animal: row.animal.trim() || `Животное ${index + 1}`,
    artifact: row.artifact.trim() || `Артефакт ${index + 1}`,
    animalTier: row.animalTier,
    artifactTier: row.artifactTier,
    animalPoints: parsePoints(row.animalPoints, `Животное карты ${index + 1}`),
    artifactPoints: parsePoints(row.artifactPoints, `Артефакт карты ${index + 1}`),
  };
}

export function duplicateExpeditionNameHint(
  rows: ExpeditionTableRow[],
  index: number,
  field: "animal" | "artifact",
): string | null {
  const name = rows[index]?.[field] ?? "";
  const key = normalizeCardName(name);
  if (!key) return null;
  const earlier = rows.slice(0, index).some((row) => normalizeCardName(row[field]) === key);
  if (!earlier) return null;
  const taken = rows.filter((_, i) => i !== index).map((row) => row[field]);
  return suggestUniqueName(name, taken);
}

export function parseExpeditionCard(card: Partial<ExpeditionDef>, index: number): ExpeditionDef {
  const animal = card.animal?.trim() ?? "";
  const artifact = card.artifact?.trim() ?? "";
  if (!animal) throw new Error(`У карты ${index + 1} нет животного`);
  if (!artifact) throw new Error(`У карты ${index + 1} нет артефакта`);
  if (!card.animalTier || !isExpeditionTier(card.animalTier)) {
    throw new Error(`У карты «${animal}» житель животного должен быть ремесленником, инженером или инвестором`);
  }
  if (!card.artifactTier || !isExpeditionTier(card.artifactTier)) {
    throw new Error(`У карты «${artifact}» житель артефакта должен быть ремесленником, инженером или инвестором`);
  }
  const animalPoints = Number(card.animalPoints);
  const artifactPoints = Number(card.artifactPoints);
  if (!Number.isInteger(animalPoints) || animalPoints < 1 || animalPoints > 9) {
    throw new Error(`У животного «${animal}» очки от 1 до 9`);
  }
  if (!Number.isInteger(artifactPoints) || artifactPoints < 1 || artifactPoints > 9) {
    throw new Error(`У артефакта «${artifact}» очки от 1 до 9`);
  }
  return {
    id: card.id?.trim() || `e${index}`,
    animal,
    artifact,
    animalTier: card.animalTier,
    artifactTier: card.artifactTier,
    animalPoints,
    artifactPoints,
  };
}
