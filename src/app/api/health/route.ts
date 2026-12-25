import { sql } from "@/lib/db";

export async function GET() {
  try {
    await sql("select 1");
    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "База недоступна" },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
