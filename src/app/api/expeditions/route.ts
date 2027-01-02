import { bundledCatalog } from "@/game/data";
import { normalizeCardName, suggestUniqueName } from "@/game/cardTable";
import { parseExpeditionCard } from "@/game/expeditionTable";
import type { ExpeditionDef } from "@/game/types";
import { readCatalogPart, writeCatalogPart } from "@/lib/catalog";
import { writeLocalCatalogFile } from "@/lib/catalogFiles";
import { deckAccessResponse } from "@/lib/deckAccess";
import { deckIdProblem } from "@/lib/deckCheck";

export async function GET(request: Request) {
  const denied = await deckAccessResponse(request);
  if (denied) return denied;
  const stored = await readCatalogPart<ExpeditionDef[]>("expeditions");
  return Response.json(stored ?? bundledCatalog().expeditions, { headers: { "cache-control": "private, no-store" } });
}

export async function PUT(request: Request) {
  const denied = await deckAccessResponse(request);
  if (denied) return denied;
  const body = await request.json();
  if (!Array.isArray(body) || body.length === 0) {
    return Response.json({ error: "Нужен список карт экспедиций" }, { status: 400 });
  }
  try {
    const cards = (body as ExpeditionDef[]).map((card, index) => parseExpeditionCard(card, index));
    const seenAnimals = new Set<string>();
    const seenArtifacts = new Set<string>();
    const seenIds = new Set<string>();
    for (const card of cards) {
      if (seenIds.has(card.id)) {
        return Response.json({ error: `Номер карты «${card.id}» уже есть` }, { status: 400 });
      }
      seenIds.add(card.id);
      const animalKey = normalizeCardName(card.animal);
      if (seenAnimals.has(animalKey)) {
        const hint = suggestUniqueName(card.animal, cards.map((item) => item.animal));
        return Response.json({ error: `Животное «${card.animal}» уже есть. Подсказка: ${hint}` }, { status: 400 });
      }
      seenAnimals.add(animalKey);
      const artifactKey = normalizeCardName(card.artifact);
      if (seenArtifacts.has(artifactKey)) {
        const hint = suggestUniqueName(card.artifact, cards.map((item) => item.artifact));
        return Response.json({ error: `Артефакт «${card.artifact}» уже есть. Подсказка: ${hint}` }, { status: 400 });
      }
      seenArtifacts.add(artifactKey);
    }
    const idProblem = await deckIdProblem("expeditions", cards);
    if (idProblem) return Response.json({ error: idProblem }, { status: 400 });
    await writeCatalogPart("expeditions", cards);
    await writeLocalCatalogFile("src/game/expedition-deck.json", cards);
    return Response.json({ ok: true, count: cards.length });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "Не удалось сохранить" }, { status: 400 });
  }
}
