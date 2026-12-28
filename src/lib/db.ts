import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const cache = globalThis as unknown as { dbPool?: pg.Pool; dbLocal?: Promise<PGlite> };

function poolConfig(url: string): pg.PoolConfig {
  const host = (() => {
    try {
      return new URL(url).hostname;
    } catch {
      return "";
    }
  })();
  const ssl =
    process.env.PGSSLMODE === "require" ||
    /sslmode=require/i.test(url) ||
    host.endsWith(".render.com");
  return {
    connectionString: url,
    max: 12,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    ssl: ssl ? { rejectUnauthorized: false } : undefined,
  };
}

export type SqlQuery = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

function buildingProduction() {
  return process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
}

async function localDb() {
  const building = buildingProduction();
  if (process.env.NODE_ENV === "production" && !building) {
    throw new Error("DATABASE_URL is not set");
  }
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return cache.dbLocal;
}

async function query<T>(runner: { query: (text: string, params?: unknown[]) => Promise<{ rows: T[] }> }, text: string, params: unknown[] = []) {
  return (await runner.query(text, params)).rows;
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool(poolConfig(databaseUrl));
    return (await cache.dbPool.query(text, params)).rows as T[];
  }
  return query<T>(await localDb(), text, params);
}

export async function withSqlTx<T>(fn: (query: SqlQuery) => Promise<T>): Promise<T> {
  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool(poolConfig(databaseUrl));
    const client = await cache.dbPool.connect();
    try {
      await client.query("begin");
      const result = await fn((text, params = []) => query(client, text, params));
      await client.query("commit");
      return result;
    } catch (error) {
      try {
        await client.query("rollback");
      } catch {
        // The original error is the one the caller needs.
      }
      throw error;
    } finally {
      client.release();
    }
  }
  const db = await localDb();
  return db.transaction(async (tx) => fn(async <R>(text: string, params: unknown[] = []) => (await tx.query<R>(text, params)).rows));
}

export async function closeLocalDb() {
  const pending = cache.dbLocal;
  cache.dbLocal = undefined;
  if (!pending) return;
  const db = await pending.catch(() => null);
  await db?.close().catch(() => undefined);
}

async function startLocal(): Promise<PGlite> {
  const localDir = process.env.HARBOR_PGLITE_DIR?.trim()
    || (process.env.npm_lifecycle_event === "test" || process.argv.some((arg) => arg.includes(".test.")) ? ".pglite-test" : ".pglite");
  const db = new PGlite(process.env.NODE_ENV === "production" ? undefined : localDir);
  try {
    await db.exec("create table if not exists schema_migrations (name text primary key)");
    const done = new Set(
      (await db.query<{ name: string }>("select name from schema_migrations")).rows.map((r) => r.name),
    );
    const files = (await readdir("migrations").catch(() => [])).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files.filter((f) => !done.has(f))) {
      const migration = await readFile(`migrations/${file}`, "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}
