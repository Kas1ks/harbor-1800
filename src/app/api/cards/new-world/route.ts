import { bundledCatalog, effectText } from "@/game/data";
import { normalizeCardName, suggestUniqueName } from "@/game/cardTable";
import type { CardDef } from "@/game/types";
import { readCatalogPart, writeCatalogPart } from "@/lib/catalog";
import { writeLocalCatalogFile } from "@/lib/catalogFiles";
import { deckAccessResponse } from "@/lib/deckAccess";
import { cardsProblem, deckIdProblem } from "@/lib/deckCheck";

export async function GET(request: Request) {
  const denied = await deckAccessResponse(request);
  if (denied) return denied;
  const stored = await readCatalogPart<CardDef[]>("newWorldCards");
  return Response.json(stored ?? bundledCatalog().newWorldCards, { headers: { "cache-control": "private, no-store" } });
}

export async function PUT(request: Request) {
  const denied = await deckAccessResponse(request);
  if (denied) return denied;
  const body = await request.json();
  if (!Array.isArray(body) || body.length === 0) {
    return Response.json({ error: "Нужен список карт" }, { status: 400 });
  }
  const problem = cardsProblem(body);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  const cards = (body as CardDef[]).map((card, index) => ({
    ...card,
    id: card.id || `n${index}`,
    deck: "newWorld" as const,
    points: 5,
    costExpedition: card.costExpedition,
    effectText: effectText(card.effect),
  }));
  const seen = new Set<string>();
  for (const card of cards) {
    const key = normalizeCardName(card.name);
    if (!key) continue;
    if (seen.has(key)) {
      const hint = suggestUniqueName(card.name, cards.map((item) => item.name));
      return Response.json({ error: `Название «${card.name}» уже есть. Подсказка: ${hint}` }, { status: 400 });
    }
    seen.add(key);
  }
  const idProblem = await deckIdProblem("newWorldCards", cards);
  if (idProblem) return Response.json({ error: idProblem }, { status: 400 });
  await writeCatalogPart("newWorldCards", cards);
  await writeLocalCatalogFile("src/game/new-world-deck.json", cards);
  return Response.json({ ok: true, count: cards.length });
}
