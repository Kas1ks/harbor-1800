import { effectText } from "@/game/data";
import { normalizeCardName, suggestUniqueName } from "@/game/cardTable";
import type { CardDef, Tier } from "@/game/types";
import { readCatalogPart, writeCatalogPart } from "@/lib/catalog";
import { writeLocalCatalogFile } from "@/lib/catalogFiles";
import { deckAccessResponse } from "@/lib/deckAccess";
import { cardsProblem, deckIdProblem } from "@/lib/deckCheck";
import { bundledCatalog } from "@/game/data";

export async function GET(request: Request) {
  const denied = await deckAccessResponse(request);
  if (denied) return denied;
  const stored = await readCatalogPart<CardDef[]>("basic");
  return Response.json(stored ?? bundledCatalog().basic, { headers: { "cache-control": "private, no-store" } });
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
  const cards = (body as CardDef[]).map((card, index) => {
    const effect = card.effect?.type === "upgrade"
      ? { type: "upgrade" as const, tiers: ["farmer", "worker"] as Tier[], count: card.effect.count }
      : card.effect;
    return {
      ...card,
      id: card.id || `b${index}`,
      deck: "basic" as const,
      points: 3,
      costExpedition: card.costExpedition,
      effect,
      effectText: effectText(effect),
    };
  });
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
  const idProblem = await deckIdProblem("basic", cards);
  if (idProblem) return Response.json({ error: idProblem }, { status: 400 });
  await writeCatalogPart("basic", cards);
  await writeLocalCatalogFile("src/game/basic-deck.json", cards);
  return Response.json({ ok: true, count: cards.length });
}
