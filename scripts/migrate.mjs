import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const url = process.env.DATABASE_URL?.trim() ?? "";
const files = (await readdir("migrations").catch(() => []))
  .filter((f) => f.endsWith(".sql"))
  .sort();
if (files.length === 0) {
  console.log("migrate: nothing to do");
  process.exit(0);
}
if (url === "") {
  if (process.env.NODE_ENV === "production") {
    console.error("migrate: DATABASE_URL is not set");
    process.exit(1);
  }
  console.log("migrate: nothing to do");
  process.exit(0);
}

function sslFor(connectionString) {
  let host = "";
  try {
    host = new URL(connectionString).hostname;
  } catch {
    host = "";
  }
  if (process.env.PGSSLMODE === "require" || /sslmode=require/i.test(connectionString) || host.endsWith(".render.com")) {
    return { rejectUnauthorized: false };
  }
  return undefined;
}

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || url,
  ssl: sslFor(process.env.DATABASE_URL_UNPOOLED?.trim() || url),
});
await client.connect();
try {
  await client.query("set lock_timeout = '60s'");
  await client.query("select pg_advisory_lock(7272741)");
  await client.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const done = new Set((await client.query("select name from schema_migrations")).rows.map((r) => r.name));
  for (const file of files.filter((f) => !done.has(f))) {
    await client.query("begin");
    try {
      await client.query(await readFile(`migrations/${file}`, "utf8"));
      await client.query("insert into schema_migrations (name) values ($1)", [file]);
      await client.query("commit");
      console.log(`migrate: applied ${file}`);
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  }
} finally {
  await client.end();
}
