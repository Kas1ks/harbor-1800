import { ensureLiveCatalog } from "@/lib/catalog";

export async function GET() {
  const catalog = await ensureLiveCatalog();
  return Response.json(catalog, { headers: { "cache-control": "private, no-store" } });
}
