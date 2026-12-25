import { readFile, writeFile } from "fs/promises";
import path from "path";
import { oldWorldBonusText } from "@/game/data";
import { normalizeCardName, suggestUniqueName } from "@/game/cardTable";
import { isAllowedOldWorldBonus, oldWorldBonusId } from "@/game/tileTable";
import type { OldWorldDef } from "@/game/types";
import { deckAccessResponse } from "@/lib/deckAccess";

const FILE = path.join(process.cwd(), "src/game/old-world-tiles.json");

export async function GET(request: Request) {
  const denied = deckAccessResponse(request);
  if (denied) return denied;
  const raw = await readFile(FILE, "utf8");
  const tiles = (JSON.parse(raw) as Omit<OldWorldDef, "bonusText">[]).map((tile) => ({
    ...tile,
    bonusText: oldWorldBonusText(tile.bonus),
  }));
  return Response.json(tiles, { headers: { "cache-control": "private, no-store" } });
}

export async function PUT(request: Request) {
  const denied = deckAccessResponse(request);
  if (denied) return denied;
  const body = await request.json();
  if (!Array.isArray(body) || body.length === 0) {
    return Response.json({ error: "Нужен список островов Старого Света" }, { status: 400 });
  }
  const tiles = (body as OldWorldDef[]).map((tile, index) => ({
    id: tile.id || `ow${index + 1}`,
    name: tile.name?.trim() || `Остров ${index + 1}`,
    bonus: tile.bonus,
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
    if (!tile.bonus || !isAllowedOldWorldBonus(tile.bonus)) {
      return Response.json({ error: `Бонус острова «${tile.name}» не из списка Старого Света` }, { status: 400 });
    }
    oldWorldBonusText(tile.bonus);
  }
  const bonusIds = tiles.map((tile) => oldWorldBonusId(tile.bonus));
  if (new Set(bonusIds).size !== bonusIds.length) {
    return Response.json({ error: "Каждый бонус Старого Света может быть только на одном острове" }, { status: 400 });
  }
  await writeFile(FILE, `${JSON.stringify(tiles, null, 2)}\n`, "utf8");
  return Response.json({ ok: true, count: tiles.length });
}
