import { getIdentity } from "../../../../../cursor/identity.js";
import { actRoom, joinRoom, readRoom, seatFor, startRoom } from "@/lib/rooms";
import type { GameAction } from "@/game/types";

async function viewer(request: Request) {
  const identity = await getIdentity(request);
  if (!identity.verified) return null;
  return identity;
}

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  const identity = await viewer(request);
  if (!identity) return Response.json({ error: "Нужен вход" }, { status: 401 });
  const { code } = await context.params;
  const seatKey = new URL(request.url).searchParams.get("seatKey") ?? "";
  const seat = seatKey ? await seatFor(code.toUpperCase(), seatKey) : null;
  try {
    const room = await readRoom(code.toUpperCase(), seat);
    return Response.json(room, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Ошибка" }, { status: 404 });
  }
}

export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  const identity = await viewer(request);
  if (!identity) return Response.json({ error: "Нужен вход" }, { status: 401 });
  const { code } = await context.params;
  const body = await request.json();
  const room = code.toUpperCase();
  try {
    if (body.type === "join") {
      const seatKey = String(body.seatKey ?? crypto.randomUUID());
      const joined = await joinRoom(room, String(body.name ?? identity.name ?? "Игрок").slice(0, 24), identity.sub, seatKey);
      return Response.json({ ...joined, seatKey }, { headers: { "cache-control": "private, no-store" } });
    }
    const seat = await seatFor(room, String(body.seatKey ?? ""));
    if (seat === null) return Response.json({ error: "Вы не за этим столом" }, { status: 403 });
    if (body.type === "start") await startRoom(room, seat);
    if (body.type === "action") await actRoom(room, seat, body.action as GameAction);
    const state = await readRoom(room, seat);
    return Response.json(state, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Ошибка" }, { status: 400 });
  }
}
