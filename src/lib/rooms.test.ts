import { GET, POST } from "../app/api/rooms/[code]/route";
import { POST as createPOST } from "../app/api/rooms/route";
import { assert, finish } from "../game/assert";
import { statusFor } from "./httpError";
import { actRoom, createRoom, readRoom, startRoom } from "./rooms";
import { closeLocalDb, sql } from "./db";

async function readJson(response: Response) {
  return { status: response.status, body: await response.json() as Record<string, unknown> };
}

async function main() {
  const created = await createRoom(2, "Хост", "viewer-test");
  assert(created.code.length === 8, "код комнаты длиннее шести символов");
  const opened = await readRoom(created.code, 0);
  assert(opened.unchanged === false && opened.state.phase === "lobby", "новая комната открывается как лобби");
  const same = await readRoom(created.code, 0, opened.version);
  assert(same.unchanged === true, "повторный опрос с той же версией не отдаёт снимок");

  const missing = await GET(new Request("http://harbor.test/api/rooms/NOPECODE"), { params: Promise.resolve({ code: "NOPECODE" }) });
  assert(missing.status === 404, "нет комнаты — 404");

  const unknown = await POST(
    new Request(`http://harbor.test/api/rooms/${created.code}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${created.seatKey}` },
      body: JSON.stringify({ type: "dance" }),
    }),
    { params: Promise.resolve({ code: created.code }) },
  );
  assert(unknown.status === 400, "неизвестный POST отвечает 400");

  const earlyStart = await POST(
    new Request(`http://harbor.test/api/rooms/${created.code}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${created.seatKey}` },
      body: JSON.stringify({ type: "start" }),
    }),
    { params: Promise.resolve({ code: created.code }) },
  );
  assert(earlyStart.status === 400, "партию нельзя начать в одиночку");

  const botsPosted = await POST(
    new Request(`http://harbor.test/api/rooms/${created.code}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${created.seatKey}` },
      body: JSON.stringify({ type: "bots", count: 1 }),
    }),
    { params: Promise.resolve({ code: created.code }) },
  );
  const botsBody = await readJson(botsPosted);
  const botsState = botsBody.body.state as { seats?: { isBot: boolean; filled: boolean }[] } | undefined;
  assert(botsPosted.status === 200 && botsState?.seats?.[1]?.isBot === true, "создатель добавляет выбранное число ботов");

  await POST(
    new Request(`http://harbor.test/api/rooms/${created.code}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${created.seatKey}` },
      body: JSON.stringify({ type: "start" }),
    }),
    { params: Promise.resolve({ code: created.code }) },
  );

  const badShip = await POST(
    new Request(`http://harbor.test/api/rooms/${created.code}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${created.seatKey}` },
      body: JSON.stringify({ type: "action", action: { type: "expandShips", ships: [{ shipId: "nope", cellId: "h-sea-3" }], pay: {} } }),
    }),
    { params: Promise.resolve({ code: created.code }) },
  );
  const badShipBody = await readJson(badShip);
  assert(badShip.status === 400, "неизвестный корабль не роняет обработчик");
  assert(typeof badShipBody.body.error === "string", "неизвестный корабль возвращает текст ошибки");

  const broken = await POST(
    new Request(`http://harbor.test/api/rooms/${created.code}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${created.seatKey}` },
      body: JSON.stringify({ type: "action", action: { type: "play" } }),
    }),
    { params: Promise.resolve({ code: created.code }) },
  );
  assert(broken.status === 400, "битая карта в POST даёт 400");

  assert(statusFor(new Error("Комната обновилась, повторите ход")) === 409, "конфликт версии отвечает 409");
  assert(statusFor(new Error("Комната не найдена"), 500) === 404, "отсутствие комнаты остаётся 404");

  const listed = await createPOST(new Request("http://harbor.test/api/rooms", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Тест", playerCount: 3, turnLimitSec: 120, botCount: 0 }),
  }));
  assert(listed.status === 200, "создание комнаты через API проходит");
  const listedBody = await listed.json() as { code?: string };
  if (listedBody.code) {
    const listedRoom = await readRoom(listedBody.code, 0);
    assert(listedRoom.unchanged === false && listedRoom.state.turnLimitSec === 120, "создание комнаты сохраняет таймер");
    assert(listedRoom.unchanged === false && listedRoom.state.seats.filter((seat) => seat.filled && seat.isBot).length === 0, "комнату можно создать без ботов");
    await sql("delete from room_history where code = $1", [listedBody.code]).catch(() => undefined);
    await sql("delete from room_seats where code = $1", [listedBody.code]);
    await sql("delete from rooms where code = $1", [listedBody.code]);
  }

  const chatRoomCreated = await createRoom(2, "Хост", "viewer-chat", 60);
  const chatPosted = await POST(
    new Request(`http://harbor.test/api/rooms/${chatRoomCreated.code}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${chatRoomCreated.seatKey}` },
      body: JSON.stringify({ type: "chat", text: "Всем привет" }),
    }),
    { params: Promise.resolve({ code: chatRoomCreated.code }) },
  );
  const chatBody = await readJson(chatPosted);
  assert(chatPosted.status === 200, "сообщение в чат принимается");
  const chatState = chatBody.body.state as { chat?: { text: string }[] } | undefined;
  assert(chatState?.chat?.[0]?.text === "Всем привет", "чат возвращается вместе со столом");

  const timerPosted = await POST(
    new Request(`http://harbor.test/api/rooms/${chatRoomCreated.code}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${chatRoomCreated.seatKey}` },
      body: JSON.stringify({ type: "timer", seconds: 0 }),
    }),
    { params: Promise.resolve({ code: chatRoomCreated.code }) },
  );
  const timerBody = await readJson(timerPosted);
  const timerState = timerBody.body.state as { turnLimitSec?: number } | undefined;
  assert(timerPosted.status === 200 && timerState?.turnLimitSec === 0, "создатель меняет таймер в лобби");

  const table = await createRoom(2, "Хост", "viewer-skip", 0, 1);
  await startRoom(table.code, 0);
  await actRoom(table.code, 0, { type: "festival" });
  const moved = await readRoom(table.code, 0);
  assert(moved.unchanged === false && moved.state.log.some((line) => line.includes("фестиваль")), "ход сохраняется под блокировкой строки");
  await sql("delete from rooms where code = $1", [table.code]);

  await sql("delete from room_history where code = $1", [chatRoomCreated.code]).catch(() => undefined);
  await sql("delete from room_seats where code = $1", [chatRoomCreated.code]);
  await sql("delete from rooms where code = $1", [chatRoomCreated.code]);

  await sql("delete from room_history where code = $1", [created.code]).catch(() => undefined);
  await sql("delete from room_seats where code = $1", [created.code]);
  await sql("delete from rooms where code = $1", [created.code]);
}

main().then(async () => {
  await closeLocalDb();
  finish("rooms");
}).catch(async (error) => {
  console.error(error);
  await closeLocalDb();
  process.exit(1);
});
