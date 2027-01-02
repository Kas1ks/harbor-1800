import { cardProblem } from "@/game/cardTable";
import { bundledCatalog } from "@/game/data";
import { readCatalogPart, type CatalogId } from "./catalog";

/**
 * Running games refer to cards, islands and objectives by id, so a saved deck
 * must keep every existing id exactly once. Returns the reason to refuse it.
 */
export async function deckIdProblem(part: CatalogId, items: { id: string }[]): Promise<string | null> {
  const ids = new Set(items.map((item) => item.id));
  if (ids.size !== items.length) return "Номера карт не должны повторяться";
  const current = await readCatalogPart<{ id: string }[]>(part) ?? bundledCatalog()[part];
  const missing = current.find((item) => !ids.has(item.id));
  return missing ? `Нельзя убрать «${missing.id}»: эта карта может быть в идущей партии` : null;
}

export function cardsProblem(body: unknown[]): string | null {
  for (const [index, card] of body.entries()) {
    const problem = cardProblem(card);
    if (problem) return `Карта ${index + 1}: ${problem}`;
  }
  return null;
}
