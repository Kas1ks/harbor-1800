import { DECK_COOKIE, deckAccessAllowed, deckToken } from "@/lib/deckAccess";

export async function POST(request: Request) {
  const key = process.env.HARBOR_DECK_KEY?.trim() ?? "";
  if (!key) return new Response("Not found", { status: 404 });
  const body = await request.json().catch(() => null) as { key?: string } | null;
  const given = body?.key?.trim() ?? "";
  if (!given || given !== key) {
    return Response.json({ error: "Нет доступа" }, { status: 404 });
  }
  const token = await deckToken(key);
  if (!(await deckAccessAllowed(token))) {
    return Response.json({ error: "Нет доступа" }, { status: 404 });
  }
  const response = Response.json({ ok: true });
  response.headers.append(
    "set-cookie",
    `${DECK_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
  );
  return response;
}
