import { createRoom } from "@/lib/rooms";

export async function POST(request: Request) {
  const body = await request.json();
  const name = String(body.name ?? "Игрок").slice(0, 24);
  const playerCount = Number(body.playerCount ?? 3);
  const seatKey = String(body.seatKey ?? crypto.randomUUID());
  const room = await createRoom(playerCount, name, seatKey, seatKey);
  return Response.json(room, { headers: { "cache-control": "private, no-store" } });
}
