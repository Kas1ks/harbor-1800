export const DECK_COOKIE = "harbor-deck";

export function deckAccessAllowed(cookieValue: string | undefined): boolean {
  const key = process.env.HARBOR_DECK_KEY?.trim() ?? "";
  if (!key) return process.env.NODE_ENV !== "production";
  return Boolean(cookieValue) && safeEqual(cookieValue ?? "", key);
}

export function deckAccessResponse(request: Request): Response | null {
  if (deckAccessAllowed(readDeckCookie(request.headers.get("cookie")))) return null;
  return new Response("Not found", { status: 404 });
}

export function readDeckCookie(header: string | null): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const item = part.trim();
    if (!item.startsWith(`${DECK_COOKIE}=`)) continue;
    return decodeURIComponent(item.slice(DECK_COOKIE.length + 1));
  }
  return undefined;
}

function safeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}
