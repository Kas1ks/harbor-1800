import { getIdentity } from "../../../../cursor/identity.js";
import { createRoom } from "@/lib/rooms";

export async function POST(request: Request) {
  const identity = await getIdentity(request);
  if (!identity.verified) return Response.json({ error: "Нужен вход" }, { status: 401 });
  const body = await request.json();
  const name = String(body.name ?? identity.name ?? "Игрок").slice(0, 24);
  const playerCount = Number(body.playerCount ?? 3);
  const seatKey = String(body.seatKey ?? crypto.randomUUID());
  const room = await createRoom(playerCount, name, identity.sub, seatKey);
  return Response.json(room, { headers: { "cache-control": "private, no-store" } });
}
