export const DECK_COOKIE = "harbor-deck";

export async function deckToken(key: string): Promise<string> {
  const bytes = new TextEncoder().encode(`harbor-deck-v1:${key}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function deckAccessAllowed(cookieValue: string | undefined): Promise<boolean> {
  const key = process.env.HARBOR_DECK_KEY?.trim() ?? "";
  if (!key) return process.env.NODE_ENV !== "production";
  if (!cookieValue) return false;
  const expected = await deckToken(key);
  return safeEqual(cookieValue, expected);
}

export async function deckAccessResponse(request: Request): Promise<Response | null> {
  if (await deckAccessAllowed(readDeckCookie(request.headers.get("cookie")))) return null;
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
