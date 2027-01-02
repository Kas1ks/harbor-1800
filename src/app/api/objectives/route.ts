import { bundledCatalog, isObjectiveEffect, objectiveText } from "@/game/data";
import { normalizeCardName, suggestUniqueName } from "@/game/cardTable";
import { validateObjectiveKind } from "@/game/objectiveTable";
import type { ObjectiveDef } from "@/game/types";
import { readCatalogPart, writeCatalogPart } from "@/lib/catalog";
import { writeLocalCatalogFile } from "@/lib/catalogFiles";
import { deckAccessResponse } from "@/lib/deckAccess";
import { deckIdProblem } from "@/lib/deckCheck";

export async function GET(request: Request) {
  const denied = await deckAccessResponse(request);
  if (denied) return denied;
  const stored = await readCatalogPart<Omit<ObjectiveDef, "text" | "effect">[]>("objectives");
  const source = stored ?? bundledCatalog().objectives;
  const objectives = source.map((item) => ({
    ...item,
    effect: isObjectiveEffect(item.kind),
    text: objectiveText(item.kind),
  }));
  return Response.json(objectives, { headers: { "cache-control": "private, no-store" } });
}

export async function PUT(request: Request) {
  const denied = await deckAccessResponse(request);
  if (denied) return denied;
  const body = await request.json();
  if (!Array.isArray(body) || body.length === 0) {
    return Response.json({ error: "Нужен список заданий" }, { status: 400 });
  }
  try {
    const objectives = (body as ObjectiveDef[]).map((item, index) => {
      if (!item.kind?.type) {
        throw new Error(`У задания «${item.name ?? index + 1}» не указано условие`);
      }
      validateObjectiveKind(item.kind);
      return {
        id: item.id || `obj${index + 1}`,
        name: item.name?.trim() || `Задание ${index + 1}`,
        kind: item.kind,
      };
    });
    const seen = new Set<string>();
    for (const item of objectives) {
      const key = normalizeCardName(item.name);
      if (!key) continue;
      if (seen.has(key)) {
        const hint = suggestUniqueName(item.name, objectives.map((entry) => entry.name));
        return Response.json({ error: `Название «${item.name}» уже есть. Подсказка: ${hint}` }, { status: 400 });
      }
      seen.add(key);
    }
    const idProblem = await deckIdProblem("objectives", objectives);
    if (idProblem) return Response.json({ error: idProblem }, { status: 400 });
    await writeCatalogPart("objectives", objectives);
    await writeLocalCatalogFile("src/game/objectives.json", objectives);
    return Response.json({ ok: true, count: objectives.length });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "Не удалось сохранить" }, { status: 400 });
  }
}
