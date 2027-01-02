import { parseGameAction } from "@/game/parseAction";
import { ensureLiveCatalog } from "@/lib/catalog";
import { publicError, statusFor } from "@/lib/httpError";
import { actRoom, botsRoom, chatRoom, expireTurnIfNeeded, joinRoom, readRoom, seatFor, skipRoom, startRoom, timerRoom, undoRoom } from "@/lib/rooms";
import { newSeatKey, readSeatKey } from "@/lib/seatAuth";

const ROOM_HEADERS = { "cache-control": "private, no-store", "referrer-policy": "no-referrer" };

function fail(error: unknown, fallback: string, fallbackStatus: number) {
  return Response.json(
    { error: publicError(error, fallback) },
    { status: statusFor(error, fallbackStatus), headers: ROOM_HEADERS },
  );
}

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const rawVersion = new URL(request.url).searchParams.get("version");
  const sinceVersion = rawVersion != null && rawVersion !== "" ? Number(rawVersion) : undefined;
  try {
    await ensureLiveCatalog();
    const seatKey = readSeatKey(request);
    const seat = seatKey ? await seatFor(code.toUpperCase(), seatKey) : null;
    const room = await readRoom(
      code.toUpperCase(),
      seat,
      Number.isInteger(sinceVersion) ? sinceVersion : undefined,
    );
    return Response.json(room, { headers: ROOM_HEADERS });
  } catch (error) {
    const status = statusFor(error, 500);
    return fail(error, status === 404 ? "Комната не найдена" : "Не удалось открыть комнату", status === 404 ? 404 : 500);
  }
}

export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const room = code.toUpperCase();
  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Некорректный запрос" }, { status: 400, headers: ROOM_HEADERS });
  }
  try {
    await ensureLiveCatalog();
    if (body.type === "join") {
      const presented = readSeatKey(request, body);
      const joined = await joinRoom(room, String(body.name ?? "Игрок").slice(0, 24), presented || newSeatKey(), presented);
      return Response.json(joined, { headers: ROOM_HEADERS });
    }
    let seat = await seatFor(room, readSeatKey(request, body));
    if (seat === null) return Response.json({ error: "Вы не за этим столом" }, { status: 403, headers: ROOM_HEADERS });
    if (body.type === "start") await startRoom(room, seat);
    else if (body.type === "action") await actRoom(room, seat, parseGameAction(body.action));
    else if (body.type === "skip") await skipRoom(room, seat);
    else if (body.type === "undo") await undoRoom(room, seat);
    else if (body.type === "chat") await chatRoom(room, seat, String(body.text ?? ""));
    else if (body.type === "timer") await timerRoom(room, seat, Number(body.seconds));
    else if (body.type === "bots") {
      await botsRoom(room, seat, Number(body.count));
      seat = await seatFor(room, readSeatKey(request, body)) ?? seat;
    }
    else if (body.type === "timeout") await expireTurnIfNeeded(room);
    else return Response.json({ error: "Неизвестный запрос" }, { status: 400, headers: ROOM_HEADERS });
    const state = await readRoom(room, seat);
    return Response.json(state, { headers: ROOM_HEADERS });
  } catch (error) {
    return fail(error, "Ход не принят", 400);
  }
}
