import { actRoom, joinRoom, readRoom, seatFor, startRoom } from "@/lib/rooms";
import type { GameAction } from "@/game/types";

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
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
  const { code } = await context.params;
  const body = await request.json();
  const room = code.toUpperCase();
  try {
    if (body.type === "join") {
      const seatKey = String(body.seatKey ?? crypto.randomUUID());
      const joined = await joinRoom(room, String(body.name ?? "Игрок").slice(0, 24), seatKey, seatKey);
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
