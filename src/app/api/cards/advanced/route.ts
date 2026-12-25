import { readFile, writeFile } from "fs/promises";
import path from "path";
import { effectText } from "@/game/data";
import { normalizeCardName, suggestUniqueName } from "@/game/cardTable";
import type { CardDef, Tier } from "@/game/types";
import { deckAccessResponse } from "@/lib/deckAccess";

const FILE = path.join(process.cwd(), "src/game/advanced-deck.json");

export async function GET(request: Request) {
  const denied = deckAccessResponse(request);
  if (denied) return denied;
  const raw = await readFile(FILE, "utf8");
  return Response.json(JSON.parse(raw), { headers: { "cache-control": "private, no-store" } });
}

export async function PUT(request: Request) {
  const denied = deckAccessResponse(request);
  if (denied) return denied;
  const body = await request.json();
  if (!Array.isArray(body) || body.length === 0) {
    return Response.json({ error: "Нужен список карт" }, { status: 400 });
  }
  const cards = (body as CardDef[]).map((card, index) => {
    const effect = card.effect?.type === "upgrade"
      ? { type: "upgrade" as const, tiers: ["worker", "artisan"] as Tier[], count: card.effect.count }
      : card.effect;
    return {
      ...card,
      id: card.id || `a${index}`,
      deck: "advanced" as const,
      points: 8,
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
  await writeFile(FILE, `${JSON.stringify(cards, null, 2)}\n`, "utf8");
  return Response.json({ ok: true, count: cards.length });
}
