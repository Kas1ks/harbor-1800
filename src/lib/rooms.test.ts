import { GET, POST } from "../app/api/rooms/[code]/route";
import { POST as createPOST } from "../app/api/rooms/route";
import { assert, finish } from "../game/assert";
import { statusFor } from "./httpError";
import { CARD_BY_ID } from "../game/data";
import type { GameState } from "../game/types";
import { actRoom, createRoom, leaveRoom, readRoom, startRoom } from "./rooms";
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

  const wait = await createRoom(4, "Хост", "viewer-leave", 0, 0);
  const post = (key: string, body: object) => POST(
    new Request(`http://harbor.test/api/rooms/${wait.code}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ code: wait.code }) },
  );
  const seatsNow = async () => {
    const room = await readRoom(wait.code, null);
    assert(room.unchanged === false, "комната читается целиком");
    return room.unchanged === false ? room.state : null;
  };
  const keyOf = async (name: string) => (await (await post("", { type: "join", name })).json() as { seatKey: string }).seatKey;
  const anna = await keyOf("Аня");
  const boris = await keyOf("Борис");
  await post(wait.seatKey, { type: "bots", count: 1 });
  await post(boris, { type: "chat", text: "я тут" });
  await post(anna, { type: "chat", text: "пока" });

  assert((await post(anna, { type: "leave" })).status === 200, "игрок выходит из лобби");
  let waiting = await seatsNow();
  assert(waiting?.seats.map((seat) => seat.name).join("|") === "Хост|Борис|Бот 1|", "место освобождается, остальные сдвигаются без пропуска");
  assert(waiting?.chat.map((message) => message.seat).join() === "1,-1", "сообщения остаются за своими авторами");
  assert((await post(anna, { type: "chat", text: "эхо" })).status === 403, "ключ вышедшего больше не действует");

  await post(wait.seatKey, { type: "leave" });
  waiting = await seatsNow();
  assert(waiting?.hostSeat === 0 && waiting.seats[0].name === "Борис", "после выхода создателя стол переходит следующему игроку");
  assert((await post(boris, { type: "timer", seconds: 60 })).status === 200, "новый создатель управляет столом");
  assert((await post("", { type: "join", name: "Вера" })).status === 200, "освободившееся место можно занять");
  await post(boris, { type: "start" });
  await post(boris, { type: "leave" });
  waiting = await seatsNow();
  assert(waiting?.phase === "playing" && waiting.seats[0].name === "Борис", "после старта место за игроком сохраняется");
  await sql("delete from rooms where code = $1", [wait.code]);

  const named = await createRoom(3, "Хост", "viewer-rename", 0, 0);
  const ask = async (key: string, body: object) => readJson(await POST(
    new Request(`http://harbor.test/api/rooms/${named.code}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ code: named.code }) },
  ));
  const namesNow = async () => {
    const room = await readRoom(named.code, null);
    return room.unchanged === false ? room.state.seats.map((seat) => seat.name).join("|") : "";
  };
  const guest = String((await ask("", { type: "join", name: "Гость" })).body.seatKey);
  const before = await readRoom(named.code, 0);
  assert((await ask(guest, { type: "rename", name: "Глеб" })).status === 200, "игрок меняет имя в лобби");
  assert(await namesNow() === "Хост|Глеб|", "меняется только своё имя");
  const after = await readRoom(named.code, 0, before.version);
  assert(after.unchanged === false, "остальные получают новое имя при опросе");
  const record = await sql<{ display_name: string }>("select display_name from room_seats where code = $1 and seat = 1", [named.code]);
  assert(record[0]?.display_name === "Глеб", "новое имя записано за местом");
  await ask(named.seatKey, { type: "rename", name: "Я".repeat(30) });
  assert(await namesNow() === `${"Я".repeat(24)}|Глеб|`, "имя обрезается так же, как при входе");
  const onlooker = String((await ask("", { type: "watch", name: "Зоя" })).body.seatKey);
  assert((await ask(onlooker, { type: "rename", name: "Чужак" })).status === 403, "зритель не меняет имена за столом");
  assert((await ask("", { type: "rename", name: "Чужак" })).status === 403, "без ключа имя не сменить");
  await ask(named.seatKey, { type: "start" });
  assert((await ask(guest, { type: "rename", name: "Поздно" })).status === 400, "после старта имя не меняется");
  assert(await namesNow() === `${"Я".repeat(24)}|Глеб`, "имена в партии остаются прежними");
  await sql("delete from room_history where code = $1", [named.code]);
  await sql("delete from room_spectators where code = $1", [named.code]);
  await sql("delete from room_seats where code = $1", [named.code]);
  await sql("delete from rooms where code = $1", [named.code]);

  const alone = await createRoom(2, "Хост", "viewer-alone", 0, 1);
  await leaveRoom(alone.code, alone.seatKey);
  const left = await sql("select code from rooms where code = $1", [alone.code]);
  assert(left.length === 0, "комната без людей удаляется");

  const watched = await createRoom(2, "Хост", "viewer-watch", 0);
  const call = async (key: string, body: object) => readJson(await POST(
    new Request(`http://harbor.test/api/rooms/${watched.code}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ code: watched.code }) },
  ));
  const view = async (key: string) => (await readJson(await GET(
    new Request(`http://harbor.test/api/rooms/${watched.code}`, { headers: { authorization: `Bearer ${key}` } }),
    { params: Promise.resolve({ code: watched.code }) },
  ))).body as { seat: number | null; spectatorId: number | null; state: GameState };

  const watcher = String((await call("", { type: "watch", name: "Зоя" })).body.seatKey);
  let seen = await view(watcher);
  assert(seen.seat === null && seen.spectatorId === 1 && seen.state.spectators?.[0]?.name === "Зоя", "зритель заходит в лобби без места");
  assert((await call(watcher, { type: "start" })).status === 403, "зритель не может начать партию");
  assert((await call(watcher, { type: "chat", text: "привет" })).status === 200, "зритель пишет в чат");
  seen = await view(watcher);
  assert(seen.state.chat[0]?.seat === -1 && seen.state.chat[0]?.spectatorId === 1, "сообщение зрителя не приписано месту");

  assert((await call(watcher, { type: "join", name: "Зоя" })).body.seatKey === watcher, "зритель садится за стол с тем же ключом");
  seen = await view(watcher);
  assert(seen.seat === 1 && seen.spectatorId === null && seen.state.spectators?.length === 0, "севший за стол больше не зритель");
  assert((await call(watched.seatKey, { type: "stand" })).status === 400, "создатель не уходит в зрители");
  assert((await call(watcher, { type: "stand" })).status === 200, "игрок освобождает место и смотрит");
  seen = await view(watcher);
  assert(seen.seat === null && seen.spectatorId !== null && !seen.state.seats[1].filled, "место свободно, игрок в зрителях");

  await call(watched.seatKey, { type: "bots", count: 1 });
  await call(watched.seatKey, { type: "start" });
  const late = String((await call("", { type: "watch", name: "Лев" })).body.seatKey);
  seen = await view(late);
  assert(seen.state.phase === "playing" && seen.spectatorId !== null, "зрителем можно зайти в идущую партию");
  assert(seen.state.players.every((player) => player.hand.every((id) => !CARD_BY_ID[id])), "зритель не видит карты на руках");
  assert((await call(late, { type: "action", action: { type: "endTurn" } })).status === 403, "зритель не ходит");
  assert((await call(late, { type: "leave" })).status === 200, "зритель уходит");
  seen = await view(late);
  assert(seen.spectatorId === null && seen.state.spectators?.length === 1, "ушедший зритель пропадает из списка");
  await sql("delete from rooms where code = $1", [watched.code]);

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
