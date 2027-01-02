import { bundledCatalog, GOODS, NEW_WORLD_GOODS } from "@/game/data";
import { normalizeCardName, suggestUniqueName } from "@/game/cardTable";
import type { NewWorldDef } from "@/game/types";
import { readCatalogPart, writeCatalogPart } from "@/lib/catalog";
import { writeLocalCatalogFile } from "@/lib/catalogFiles";
import { deckAccessResponse } from "@/lib/deckAccess";
import { deckIdProblem } from "@/lib/deckCheck";

export async function GET(request: Request) {
  const denied = await deckAccessResponse(request);
  if (denied) return denied;
  const stored = await readCatalogPart<NewWorldDef[]>("newWorld");
  return Response.json(stored ?? bundledCatalog().newWorld, { headers: { "cache-control": "private, no-store" } });
}

export async function PUT(request: Request) {
  const denied = await deckAccessResponse(request);
  if (denied) return denied;
  const body = await request.json();
  if (!Array.isArray(body) || body.length === 0) {
    return Response.json({ error: "Нужен список островов Нового Света" }, { status: 400 });
  }
  const tiles = (body as NewWorldDef[]).map((tile, index) => ({
    id: tile.id || `nw${index + 1}`,
    name: tile.name?.trim() || `Остров ${index + 1}`,
    goods: tile.goods ?? [],
  }));
  const seen = new Set<string>();
  for (const tile of tiles) {
    const key = normalizeCardName(tile.name);
    if (!key) continue;
    if (seen.has(key)) {
      const hint = suggestUniqueName(tile.name, tiles.map((item) => item.name));
      return Response.json({ error: `Название «${tile.name}» уже есть. Подсказка: ${hint}` }, { status: 400 });
    }
    seen.add(key);
    if (tile.goods.length !== 3) {
      return Response.json({ error: `У острова «${tile.name}» должно быть 3 ресурса` }, { status: 400 });
    }
    if (new Set(tile.goods).size !== tile.goods.length) {
      return Response.json({ error: `Ресурсы острова «${tile.name}» не должны повторяться` }, { status: 400 });
    }
    const unknown = tile.goods.find((id) => !NEW_WORLD_GOODS.has(id) || !GOODS.find((good) => good.id === id));
    if (unknown) {
      return Response.json({ error: `Неизвестный ресурс Нового Света у острова «${tile.name}»` }, { status: 400 });
    }
  }
  const idProblem = await deckIdProblem("newWorld", tiles);
  if (idProblem) return Response.json({ error: idProblem }, { status: 400 });
  await writeCatalogPart("newWorld", tiles);
  await writeLocalCatalogFile("src/game/new-world-tiles.json", tiles);
  return Response.json({ ok: true, count: tiles.length });
}
