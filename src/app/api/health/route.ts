import { sql } from "@/lib/db";
import { purgeStaleRooms } from "@/lib/rooms";

const purgeCache = globalThis as unknown as { harborLastPurge?: number };

export async function GET() {
  try {
    await sql("select 1");
    const now = Date.now();
    if (!purgeCache.harborLastPurge || now - purgeCache.harborLastPurge > 60 * 60 * 1000) {
      purgeCache.harborLastPurge = now;
      await purgeStaleRooms().catch(() => undefined);
    }
    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json(
      { ok: false },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
