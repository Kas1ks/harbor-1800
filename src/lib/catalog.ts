import { applyCatalog, bundledCatalog, cardsFromDecks, liveCatalog, replaceCards } from "@/game/data";
import type { CardDef, ExpeditionDef, NewWorldDef, ObjectiveDef, OldWorldDef } from "@/game/types";
import { sql } from "./db";

export type CatalogId = "basic" | "advanced" | "newWorldCards" | "objectives" | "oldWorld" | "newWorld" | "expeditions";

const cache = globalThis as unknown as { harborCatalogAt?: number };

async function ensureTable() {
  await sql(`create table if not exists catalog_store (
    id text primary key,
    payload jsonb not null,
    updated_at timestamptz not null default now()
  )`);
}

function parsePayload<T>(raw: T | string): T {
  return typeof raw === "string" ? JSON.parse(raw) as T : raw;
}

export async function readCatalogPart<T>(id: CatalogId): Promise<T | null> {
  await ensureTable();
  const rows = await sql<{ payload: T | string }>("select payload from catalog_store where id = $1", [id]);
  if (!rows[0]) return null;
  return parsePayload(rows[0].payload);
}

export async function writeCatalogPart(id: CatalogId, payload: unknown) {
  await ensureTable();
  await sql(
    `insert into catalog_store (id, payload, updated_at) values ($1, $2::jsonb, now())
     on conflict (id) do update set payload = excluded.payload, updated_at = now()`,
    [id, JSON.stringify(payload)],
  );
  cache.harborCatalogAt = 0;
  await ensureLiveCatalog(true);
}

export async function ensureLiveCatalog(force = false) {
  if (!force && cache.harborCatalogAt && Date.now() - cache.harborCatalogAt < 2000) return liveCatalog();
  const bundled = bundledCatalog();
  try {
    await ensureTable();
    const rows = await sql<{ id: CatalogId; payload: unknown }>("select id, payload from catalog_store");
    const stored = Object.fromEntries(rows.map((row) => [row.id, parsePayload(row.payload)]));
    const basic = (stored.basic as CardDef[] | undefined) ?? bundled.basic;
    const advanced = (stored.advanced as CardDef[] | undefined) ?? bundled.advanced;
    const newWorldCards = (stored.newWorldCards as CardDef[] | undefined) ?? bundled.newWorldCards;
    replaceCards(cardsFromDecks(basic, advanced, newWorldCards));
    applyCatalog({
      objectives: (stored.objectives as Omit<ObjectiveDef, "text" | "effect">[] | undefined) ?? bundled.objectives,
      oldWorld: (stored.oldWorld as Omit<OldWorldDef, "bonusText">[] | undefined) ?? bundled.oldWorld,
      newWorld: (stored.newWorld as NewWorldDef[] | undefined) ?? bundled.newWorld,
      expeditions: (stored.expeditions as ExpeditionDef[] | undefined) ?? bundled.expeditions,
    });
  } catch {
    applyCatalog({
      cards: cardsFromDecks(bundled.basic, bundled.advanced, bundled.newWorldCards),
      objectives: bundled.objectives,
      oldWorld: bundled.oldWorld,
      newWorld: bundled.newWorld,
      expeditions: bundled.expeditions,
    });
  }
  cache.harborCatalogAt = Date.now();
  return liveCatalog();
}
