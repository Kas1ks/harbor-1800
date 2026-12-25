import { randomBytes } from "node:crypto";
import { applyAction, createLobby, ensureHomeIsland, fillSeat, startGame, viewFor } from "@/game/engine";
import { runBots } from "@/game/bot";
import type { GameAction, GameState } from "@/game/types";
import { sql } from "./db";

function code(): string {
  return randomBytes(3).toString("hex").toUpperCase();
}

export async function createRoom(playerCount: number, hostName: string, viewerSub: string, seatKey: string) {
  const state = createLobby(playerCount, hostName);
  let room = code();
  for (let i = 0; i < 5; i++) {
    const exists = await sql("select code from rooms where code = $1", [room]);
    if (exists.length === 0) break;
    room = code();
  }
  await sql("insert into rooms (code, version, state) values ($1, 1, $2::jsonb)", [room, JSON.stringify(state)]);
  await sql(
    "insert into room_seats (code, viewer_sub, seat_key, seat, display_name) values ($1, $2, $3, 0, $4)",
    [room, viewerSub, seatKey, hostName],
  );
  return { code: room, seat: 0, seatKey };
}

async function load(room: string, attempt = 0): Promise<{ version: number; state: GameState }> {
  const rows = await sql<{ version: number; state: GameState }>("select version, state from rooms where code = $1", [room]);
  if (!rows[0]) throw new Error("Комната не найдена");
  const state = typeof rows[0].state === "string" ? JSON.parse(rows[0].state) : rows[0].state;
  if (!ensureHomeIsland(state)) return { version: rows[0].version, state };
  try {
    await save(room, rows[0].version, state);
    return { version: rows[0].version + 1, state };
  } catch {
    if (attempt >= 2) return { version: rows[0].version, state };
    return load(room, attempt + 1);
  }
}

async function save(room: string, version: number, state: GameState) {
  const rows = await sql<{ version: number }>(
    "update rooms set state = $1::jsonb, version = version + 1, updated_at = now() where code = $2 and version = $3 returning version",
    [JSON.stringify(state), room, version],
  );
  if (!rows[0]) throw new Error("Комната обновилась, повторите ход");
}

export async function seatFor(room: string, seatKey: string): Promise<number | null> {
  const rows = await sql<{ seat: number }>("select seat from room_seats where code = $1 and seat_key = $2", [room, seatKey]);
  return rows[0]?.seat ?? null;
}

export async function joinRoom(room: string, name: string, viewerSub: string, seatKey: string) {
  const existing = await seatFor(room, seatKey);
  if (existing !== null) return { seat: existing };
  const loaded = await load(room);
  const open = loaded.state.seats.find((seat) => !seat.filled);
  if (!open) throw new Error("Свободных мест нет");
  fillSeat(loaded.state, open.seat, name, false);
  await save(room, loaded.version, loaded.state);
  await sql(
    "insert into room_seats (code, viewer_sub, seat_key, seat, display_name) values ($1, $2, $3, $4, $5)",
    [room, viewerSub, seatKey, open.seat, name],
  );
  return { seat: open.seat };
}

export async function startRoom(room: string, seat: number) {
  const loaded = await load(room);
  if (seat !== loaded.state.hostSeat) throw new Error("Начать может только создатель");
  startGame(loaded.state);
  const next = runBots(loaded.state);
  await save(room, loaded.version, next);
}

export async function actRoom(room: string, seat: number, action: GameAction) {
  const loaded = await load(room);
  const played = applyAction(loaded.state, seat, action);
  const next = runBots(played);
  await save(room, loaded.version, next);
}

export async function readRoom(room: string, seat: number | null) {
  const loaded = await load(room);
  return { version: loaded.version, state: viewFor(loaded.state, seat), seat };
}
