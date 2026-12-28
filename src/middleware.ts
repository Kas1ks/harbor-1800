import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { DECK_COOKIE, deckAccessAllowed } from "@/lib/deckAccess";

const PROTECTED = [
  /^\/cards(?:\/|$)/,
  /^\/tiles(?:\/|$)/,
  /^\/objectives(?:\/|$)/,
  /^\/expeditions(?:\/|$)/,
  /^\/api\/cards(?:\/|$)/,
  /^\/api\/tiles(?:\/|$)/,
  /^\/api\/objectives(?:\/|$)/,
  /^\/api\/expeditions(?:\/|$)/,
];

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (!PROTECTED.some((pattern) => pattern.test(path))) return NextResponse.next();
  if (await deckAccessAllowed(request.cookies.get(DECK_COOKIE)?.value)) return NextResponse.next();
  return new NextResponse("Not found", { status: 404 });
}

export const config = {
  matcher: [
    "/cards",
    "/cards/:path*",
    "/tiles",
    "/tiles/:path*",
    "/objectives",
    "/objectives/:path*",
    "/expeditions",
    "/expeditions/:path*",
    "/api/cards/:path*",
    "/api/tiles/:path*",
    "/api/objectives",
    "/api/objectives/:path*",
    "/api/expeditions",
    "/api/expeditions/:path*",
  ],
};
