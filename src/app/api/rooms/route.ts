import { ensureLiveCatalog } from "@/lib/catalog";
import { publicError, statusFor } from "@/lib/httpError";
import { allowCreate, createRoom } from "@/lib/rooms";
import { newSeatKey } from "@/lib/seatAuth";

function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "local";
}

export async function POST(request: Request) {
  if (!allowCreate(clientIp(request))) {
    return Response.json(
      { error: "Слишком много комнат. Подождите немного." },
      { status: 429, headers: { "cache-control": "private, no-store", "referrer-policy": "no-referrer" } },
    );
  }
  try {
    await ensureLiveCatalog();
    const body = await request.json() as { name?: unknown; playerCount?: unknown; turnLimitSec?: unknown };
    const name = String(body.name ?? "Игрок").slice(0, 24);
    const playerCount = Number(body.playerCount ?? 3);
    const turnLimitSec = body.turnLimitSec == null ? undefined : Number(body.turnLimitSec);
    const room = await createRoom(playerCount, name, newSeatKey(), turnLimitSec);
    return Response.json(room, {
      headers: { "cache-control": "private, no-store", "referrer-policy": "no-referrer" },
    });
  } catch (error) {
    return Response.json(
      { error: publicError(error, "Не удалось создать комнату") },
      { status: statusFor(error, 400), headers: { "cache-control": "private, no-store", "referrer-policy": "no-referrer" } },
    );
  }
}
