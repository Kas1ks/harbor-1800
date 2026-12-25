import { DECK_COOKIE, deckAccessAllowed } from "@/lib/deckAccess";

export async function POST(request: Request) {
  const key = process.env.HARBOR_DECK_KEY?.trim() ?? "";
  if (!key) return new Response("Not found", { status: 404 });
  const body = await request.json().catch(() => null) as { key?: string } | null;
  const given = body?.key?.trim() ?? "";
  if (!deckAccessAllowed(given)) {
    return Response.json({ error: "Нет доступа" }, { status: 404 });
  }
  const response = Response.json({ ok: true });
  response.headers.append(
    "set-cookie",
    `${DECK_COOKIE}=${encodeURIComponent(key)}; Path=/; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
  );
  return response;
}
