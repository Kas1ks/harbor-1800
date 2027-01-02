import { randomBytes } from "node:crypto";
import { addChat, applyAction, applyTimeout, createLobby, ensureHomeIsland, ensureSocial, fillSeat, setLobbyBotCount, setTurnLimit, skipAbsent, startGame, turnExpired, viewFor } from "@/game/engine";
import { runBots } from "@/game/bot";
import type { GameAction, GameState } from "@/game/types";
import { sql, withSqlTx, type SqlQuery } from "./db";
import { HttpError } from "./httpError";
import { newSeatKey } from "./seatAuth";

const HISTORY_LIMIT = 80;
const ROOM_TTL_DAYS = 7;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const CREATE_WINDOW_MS = 10 * 60 * 1000;
const CREATE_LIMIT = 10;
/** The client address comes from a header, so a total cap backs up the per-address one. */
const CREATE_TOTAL_LIMIT = 100;
const HITS_PRUNE_AT = 500;

const createHits = globalThis as unknown as { harborCreateHits?: Map<string, number[]> };
const chatHits = globalThis as unknown as { harborChatHits?: Map<string, number[]> };
const CHAT_WINDOW_MS = 30_000;
const CHAT_LIMIT = 12;
const CHAT_GAP_MS = 700;

function code(): string {
  const bytes = randomBytes(CODE_LENGTH);
  let out = "";
  for (const byte of bytes) out += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  return out;
}

function pruneHits(hits: Map<string, number[]>, now: number, windowMs: number) {
  if (hits.size < HITS_PRUNE_AT) return;
  for (const [key, stamps] of hits) {
    if (stamps.every((stamp) => now - stamp >= windowMs)) hits.delete(key);
  }
}

export function allowCreate(ip: string): boolean {
  const key = `ip:${ip.trim() || "unknown"}`;
  const now = Date.now();
  const hits: Map<string, number[]> = (createHits.harborCreateHits ??= new Map<string, number[]>());
  pruneHits(hits, now, CREATE_WINDOW_MS);
  const within = (name: string) => (hits.get(name) ?? []).filter((stamp) => now - stamp < CREATE_WINDOW_MS);
  const recent = within(key);
  const total = within("total");
  if (recent.length >= CREATE_LIMIT || total.length >= CREATE_TOTAL_LIMIT) return false;
  hits.set(key, [...recent, now]);
  hits.set("total", [...total, now]);
  return true;
}

export async function purgeStaleRooms(query: SqlQuery = sql) {
  const stale = `select code from rooms where updated_at < now() - ($1::int * interval '1 day')`;
  await ensureHistory(query);
  await query(`delete from room_history where code in (${stale})`, [ROOM_TTL_DAYS]);
  await query(`delete from room_seats where code in (${stale})`, [ROOM_TTL_DAYS]);
  await query(`delete from rooms where updated_at < now() - ($1::int * interval '1 day')`, [ROOM_TTL_DAYS]);
}

function randomSeed() {
  return randomBytes(4).readUInt32BE(0);
}

function parseState(raw: GameState | string): GameState {
  return typeof raw === "string" ? JSON.parse(raw) : raw;
}

function noteUndo(state: GameState) {
  if (!Array.isArray(state.log)) state.log = [];
  state.log.push("Создатель откатил действие");
  if (state.log.length > 80) state.log.shift();
}

function allowChat(room: string, seat: number): boolean {
  const key = `${room}:${seat}`;
  const now = Date.now();
  chatHits.harborChatHits ??= new Map();
  pruneHits(chatHits.harborChatHits, now, CHAT_WINDOW_MS);
  const recent = (chatHits.harborChatHits.get(key) ?? []).filter((stamp) => now - stamp < CHAT_WINDOW_MS);
  if (recent.length >= CHAT_LIMIT || (recent.length > 0 && now - recent[recent.length - 1] < CHAT_GAP_MS)) {
    chatHits.harborChatHits.set(key, recent);
    return false;
  }
  recent.push(now);
  chatHits.harborChatHits.set(key, recent);
  return true;
}

function keepRoomSocial(previous: GameState, live: GameState) {
  ensureSocial(previous);
  ensureSocial(live);
  previous.chat = live.chat;
  previous.chatSeq = live.chatSeq;
  previous.turnLimitSec = live.turnLimitSec;
  previous.turnStartedAt = live.phase === "playing" ? Date.now() : null;
  previous.waitingSince = Date.now();
}

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "23505";
}

const historyCache = globalThis as unknown as { harborHistoryReady?: boolean };

async function ensureHistory(query: SqlQuery = sql) {
  if (historyCache.harborHistoryReady) return;
  await query(`create table if not exists room_history (
    code text not null references rooms(code),
    seq integer not null,
    state jsonb not null,
    primary key (code, seq)
  )`);
  historyCache.harborHistoryReady = true;
}

async function remember(room: string, state: GameState, query: SqlQuery = sql): Promise<number> {
  await ensureHistory(query);
  const rows = await query<{ seq: number }>(
    "select coalesce(max(seq), 0) as seq from room_history where code = $1",
    [room],
  );
  const seq = Number(rows[0]?.seq ?? 0) + 1;
  await query(
    "insert into room_history (code, seq, state) values ($1, $2, $3::jsonb)",
    [room, seq, JSON.stringify(state)],
  );
  await query("delete from room_history where code = $1 and seq <= $2", [room, seq - HISTORY_LIMIT]);
  return seq;
}

async function forget(room: string, seq: number, query: SqlQuery = sql) {
  await query("delete from room_history where code = $1 and seq = $2", [room, seq]);
}

/** Reads, plays and saves under a row lock, so chat or another request cannot slip in between. */
async function playLocked(room: string, play: (state: GameState) => GameState) {
  await withSqlTx(async (query) => {
    const loaded = await load(room, query, true);
    const previous = structuredClone(loaded.state);
    const next = runBots(play(loaded.state));
    await remember(room, previous, query);
    await save(room, loaded.version, next, query);
  });
}

async function historyDepth(room: string): Promise<number> {
  await ensureHistory();
  const rows = await sql<{ seq: number }>(
    "select seq from room_history where code = $1 limit 1",
    [room],
  );
  return rows.length;
}

async function remapHumanSeats(query: SqlQuery, room: string, map: Map<number, number>) {
  if ([...map.entries()].every(([from, to]) => from === to)) return;
  await query("update room_seats set seat = -1 - seat where code = $1", [room]);
  for (const [from, to] of map) {
    await query("update room_seats set seat = $1 where code = $2 and seat = $3", [to, room, -1 - from]);
  }
}

export async function createRoom(playerCount: number, hostName: string, viewerSub: string, turnLimitSec?: number, botCount = 0) {
  await purgeStaleRooms();
  const state = createLobby(playerCount, hostName, randomSeed(), turnLimitSec);
  if (botCount) setLobbyBotCount(state, botCount);
  const seatKey = newSeatKey();
  for (let i = 0; i < 8; i++) {
    const room = code();
    try {
      await withSqlTx(async (query) => {
        await query("insert into rooms (code, version, state) values ($1, 1, $2::jsonb)", [room, JSON.stringify(state)]);
        await query(
          "insert into room_seats (code, viewer_sub, seat_key, seat, display_name) values ($1, $2, $3, 0, $4)",
          [room, viewerSub || seatKey, seatKey, hostName],
        );
      });
      return { code: room, seat: 0, seatKey };
    } catch (error) {
      if (isUniqueViolation(error)) continue;
      throw error;
    }
  }
  throw new HttpError("Не удалось создать комнату", 503);
}

async function load(room: string, query: SqlQuery = sql, lock = false): Promise<{ version: number; state: GameState }> {
  const rows = await query<{ version: number; state: GameState }>(
    lock
      ? "select version, state from rooms where code = $1 for update"
      : "select version, state from rooms where code = $1",
    [room],
  );
  if (!rows[0]) throw new HttpError("Комната не найдена", 404);
  const state = parseState(rows[0].state);
  ensureHomeIsland(state);
  ensureSocial(state);
  return { version: rows[0].version, state };
}

export async function roomVersion(room: string): Promise<number | null> {
  const rows = await sql<{ version: number }>("select version from rooms where code = $1", [room]);
  return rows[0]?.version ?? null;
}

async function save(room: string, version: number, state: GameState, query: SqlQuery = sql) {
  const rows = await query<{ version: number }>(
    "update rooms set state = $1::jsonb, version = version + 1, updated_at = now() where code = $2 and version = $3 returning version",
    [JSON.stringify(state), room, version],
  );
  if (!rows[0]) throw new Error("Комната обновилась, повторите ход");
}

export async function seatFor(room: string, seatKey: string): Promise<number | null> {
  if (!seatKey) return null;
  const rows = await sql<{ seat: number }>("select seat from room_seats where code = $1 and seat_key = $2", [room, seatKey]);
  return rows[0]?.seat ?? null;
}

export async function joinRoom(room: string, name: string, viewerSub: string, presentedKey: string) {
  if (presentedKey) {
    const existing = await seatFor(room, presentedKey);
    if (existing !== null) return { seat: existing, seatKey: presentedKey };
  }
  const seatKey = newSeatKey();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await withSqlTx(async (query) => {
        const loaded = await load(room, query, true);
        const open = loaded.state.seats.find((seat) => !seat.filled);
        if (!open) throw new Error("Свободных мест нет");
        fillSeat(loaded.state, open.seat, name, false);
        await save(room, loaded.version, loaded.state, query);
        await query(
          "insert into room_seats (code, viewer_sub, seat_key, seat, display_name) values ($1, $2, $3, $4, $5)",
          [room, viewerSub || seatKey, seatKey, open.seat, name],
        );
        return { seat: open.seat, seatKey };
      });
    } catch (error) {
      if (attempt < 2 && (isUniqueViolation(error) || (error instanceof Error && error.message.includes("обновилась")))) continue;
      throw error;
    }
  }
  throw new Error("Не удалось занять место");
}

export async function startRoom(room: string, seat: number) {
  await withSqlTx(async (query) => {
    const loaded = await load(room, query, true);
    if (seat !== loaded.state.hostSeat) throw new Error("Начать может только создатель");
    const previous = structuredClone(loaded.state);
    startGame(loaded.state);
    const next = runBots(loaded.state);
    const seq = await remember(room, previous, query);
    try {
      await save(room, loaded.version, next, query);
    } catch (error) {
      await forget(room, seq, query);
      throw error;
    }
  });
}

export async function botsRoom(room: string, seat: number, count: number) {
  await withSqlTx(async (query) => {
    const loaded = await load(room, query, true);
    if (seat !== loaded.state.hostSeat) throw new Error("Ботов выбирает создатель");
    const map = setLobbyBotCount(loaded.state, count);
    await remapHumanSeats(query, room, map);
    await save(room, loaded.version, loaded.state, query);
  });
}

/** Every poll asks this, so it reads three fields instead of the whole table state. */
async function turnMayBeExpired(room: string) {
  const rows = await sql<{ phase: string; limit_sec: string | null; started_at: string | null }>(
    "select state->>'phase' as phase, state->>'turnLimitSec' as limit_sec, state->>'turnStartedAt' as started_at from rooms where code = $1",
    [room],
  );
  if (!rows[0]) throw new HttpError("Комната не найдена", 404);
  const limit = Number(rows[0].limit_sec);
  const started = Number(rows[0].started_at);
  return rows[0].phase === "playing" && limit > 0 && started > 0 && Date.now() >= started + limit * 1000;
}

export async function expireTurnIfNeeded(room: string) {
  if (!await turnMayBeExpired(room)) return false;
  let expired = false;
  await withSqlTx(async (query) => {
    const loaded = await load(room, query, true);
    if (!turnExpired(loaded.state)) return;
    const previous = structuredClone(loaded.state);
    const next = runBots(applyTimeout(loaded.state));
    const seq = await remember(room, previous, query);
    try {
      await save(room, loaded.version, next, query);
      expired = true;
    } catch (error) {
      await forget(room, seq, query);
      throw error;
    }
  });
  return expired;
}

export async function actRoom(room: string, seat: number, action: GameAction) {
  await expireTurnIfNeeded(room);
  await playLocked(room, (state) => applyAction(state, seat, action));
}

export async function skipRoom(room: string, seat: number) {
  await playLocked(room, (state) => skipAbsent(state, seat));
}

export async function undoRoom(room: string, seat: number) {
  await ensureHistory();
  await withSqlTx(async (query) => {
    const loaded = await load(room, query, true);
    if (seat !== loaded.state.hostSeat) throw new Error("Откатить может только создатель");
    const rows = await query<{ seq: number; state: GameState | string }>(
      "select seq, state from room_history where code = $1 order by seq desc limit 1 for update",
      [room],
    );
    if (!rows[0]) throw new Error("Нечего откатывать");
    const previous = parseState(rows[0].state);
    keepRoomSocial(previous, loaded.state);
    noteUndo(previous);
    await save(room, loaded.version, previous, query);
    await query("delete from room_history where code = $1 and seq = $2", [room, rows[0].seq]);
  });
}

export async function chatRoom(room: string, seat: number, text: string) {
  if (!text.replace(/\s+/g, " ").trim()) throw new Error("Пустое сообщение");
  if (!allowChat(room, seat)) throw new Error("Слишком много сообщений. Подождите немного.");
  await withSqlTx(async (query) => {
    const loaded = await load(room, query, true);
    addChat(loaded.state, seat, text);
    await save(room, loaded.version, loaded.state, query);
  });
}

export async function timerRoom(room: string, seat: number, seconds: number) {
  await withSqlTx(async (query) => {
    const loaded = await load(room, query, true);
    if (seat !== loaded.state.hostSeat) throw new Error("Таймер выбирает создатель");
    setTurnLimit(loaded.state, seconds);
    await save(room, loaded.version, loaded.state, query);
  });
}

export async function readRoom(room: string, seat: number | null, sinceVersion?: number) {
  await expireTurnIfNeeded(room);
  const serverNow = Date.now();
  if (sinceVersion != null) {
    const version = await roomVersion(room);
    if (version == null) throw new HttpError("Комната не найдена", 404);
    if (version === sinceVersion) return { version, unchanged: true as const, seat, serverNow };
  }
  const loaded = await load(room);
  const depth = await historyDepth(room);
  return {
    version: loaded.version,
    unchanged: false as const,
    state: viewFor(loaded.state, seat),
    seat,
    canHostUndo: seat !== null && seat === loaded.state.hostSeat && depth > 0,
    serverNow,
  };
}
