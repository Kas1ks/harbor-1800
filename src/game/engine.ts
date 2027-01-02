import {
  CARD_BY_ID,
  CARDS,
  CUBE_SUPPLY,
  DECK_FOR_TIER,
  EMPTY_DECK_GOLD,
  EXPEDITION_BY_ID,
  EXPEDITIONS,
  GOOD_NAME,
  hideHandCard,
  hireCostCubes,
  hireCostGoods,
  INDUSTRIES,
  INDUSTRY_BY_ID,
  NEW_WORLD,
  NEW_WORLD_BY_ID,
  NEW_WORLD_GOODS,
  OBJECTIVE_BY_ID,
  OBJECTIVES,
  OLD_WORLD,
  OLD_WORLD_BY_ID,
  HOME_PRINTED_AT,
  PRINTED,
  RECALL_COST,
  SHIP_BY_ID,
  SHIPS,
  SHIPYARD_BY_ID,
  SHIPYARDS,
  TRADE_COST,
  UPGRADE_COST,
  UPGRADE_CUBE_COST,
} from "./data";
import type {
  CardEffect,
  Cell,
  DeckId,
  EffectChoice,
  ExpeditionHalf,
  ExpeditionPick,
  GameAction,
  GameState,
  GoodId,
  PayChoice,
  PlacedTile,
  ObjectiveKind,
  PlayerState,
  ScoreLine,
  ScorePart,
  Tier,
} from "./types";
import { TIER_LABEL, TIERS } from "./types";
import type { ChatMessage, Spectator } from "./types";
import { ABSENT_AFTER_MS, CHAT_HISTORY_LIMIT, CHAT_TEXT_LIMIT, DEFAULT_TURN_LIMIT_SEC, TURN_LIMITS } from "./social";
import { NEXT_TIER as NEXT, planUpgrades, type UpgradeStep } from "./upgrade";

function zero(): Record<Tier, number> {
  return { farmer: 0, worker: 0, artisan: 0, engineer: 0, investor: 0 };
}

function rng(state: GameState): number {
  state.seed = (state.seed * 1664525 + 1013904223) >>> 0;
  return state.seed / 0x100000000;
}

function shuffle<T>(state: GameState, items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng(state) * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function uid(state: GameState, prefix: string): string {
  state.seq += 1;
  return `${prefix}${state.seq}`;
}

function note(state: GameState, text: string) {
  state.log.push(text);
  if (state.log.length > 80) state.log.shift();
}

function homeLayout(): Cell[] {
  const cells: Cell[] = [];
  for (let i = 0; i < 10; i++) cells.push({ id: `h-land-${i}`, kind: "land", tileUid: null, coveredPrinted: false });
  for (let i = 0; i < 5; i++) cells.push({ id: `h-coast-${i}`, kind: "coast", tileUid: null, coveredPrinted: false });
  for (let i = 0; i < 5; i++) cells.push({ id: `h-sea-${i}`, kind: "sea", tileUid: null, coveredPrinted: false });
  return cells;
}

const PRINTED_IDS = new Set(PRINTED.map((item) => item.id));

function homeIslandCurrent(player: PlayerState): boolean {
  const home = player.cells.filter((cell) => cell.id.startsWith("h-"));
  if (home.filter((cell) => cell.kind === "land").length !== 10) return false;
  if (home.filter((cell) => cell.kind === "coast").length !== 5) return false;
  if (home.filter((cell) => cell.kind === "sea").length !== 5) return false;
  if (!PRINTED.every((def) => player.tiles.some((tile) => tile.printed && tile.defId === def.id))) return false;
  return player.tiles.some((tile) => tile.kind === "shipyard" && tile.printed && tile.defId === "yard1");
}

function tileFits(tile: PlacedTile, kind: Cell["kind"]): boolean {
  if (tile.kind === "ship") return kind === "sea";
  if (tile.kind === "shipyard") return kind === "coast";
  return kind === "land" || kind === "coast";
}

function repairHomeIsland(state: GameState, player: PlayerState) {
  const extras = player.cells.filter((cell) => !cell.id.startsWith("h-"));
  const extraUids = new Set(extras.map((cell) => cell.tileUid).filter((uid): uid is string => !!uid));
  const homeBuilt = player.tiles.filter((tile) => !tile.printed && player.cells.some((cell) => cell.id.startsWith("h-") && cell.tileUid === tile.uid));
  const homeSeaUids = new Set(
    player.cells.filter((cell) => cell.id.startsWith("h-sea-") && cell.tileUid).map((cell) => cell.tileUid),
  );
  const startShips = player.tiles.filter((tile) => tile.kind === "ship" && tile.printed && homeSeaUids.has(tile.uid));

  for (const tile of player.tiles) {
    const homePrinted = tile.printed && (PRINTED_IDS.has(tile.defId) || (tile.kind === "shipyard" && tile.defId === "yard1"));
    if (!homePrinted) continue;
    if (!player.cells.some((cell) => cell.tileUid === tile.uid)) continue;
    for (const workplace of tile.workplaces) {
      if (!workplace.cube) continue;
      player.home[workplace.cube] += 1;
      workplace.cube = null;
    }
  }

  const cells = homeLayout();
  const tiles = player.tiles.filter((tile) => extraUids.has(tile.uid));
  PRINTED.forEach((def, index) => {
    const tile = industryTile(state, def.id, true);
    tiles.push(tile);
    const cell = cells.find((item) => item.id === HOME_PRINTED_AT[index]);
    if (cell) cell.tileUid = tile.uid;
  });
  const yard = shipyardTile(state, "yard1", true);
  tiles.push(yard);
  const yardCell = cells.find((cell) => cell.id === "h-coast-0");
  if (yardCell) yardCell.tileUid = yard.uid;

  const ships = [...startShips];
  while (ships.length < 3) ships.push(shipTile(state, ships.length === 2 ? "explore1" : "trade1", false));
  ships.forEach((ship, index) => {
    tiles.push(ship);
    const cell = cells.find((item) => item.id === `h-sea-${index}`);
    if (cell) cell.tileUid = ship.uid;
  });

  const placeBuilt = (tile: PlacedTile) => {
    const empty = cells.find((cell) => !cell.tileUid && tileFits(tile, cell.kind));
    const target = empty ?? cells.find((cell) => {
      const occupant = tiles.find((item) => item.uid === cell.tileUid);
      return !!occupant?.printed && tileFits(tile, cell.kind);
    });
    if (!target) return;
    if (target.tileUid) target.coveredPrinted = true;
    target.tileUid = tile.uid;
    tiles.push(tile);
  };
  for (const tile of homeBuilt.filter((item) => item.kind === "shipyard")) placeBuilt(tile);
  for (const tile of homeBuilt.filter((item) => item.kind === "ship")) placeBuilt(tile);
  for (const tile of homeBuilt.filter((item) => item.kind === "industry")) placeBuilt(tile);

  player.cells = [...cells, ...extras];
  player.tiles = tiles;
}

export function ensureHomeIsland(state: GameState): boolean {
  if (state.phase === "lobby" || !Array.isArray(state.players)) return false;
  let changed = false;
  if (!Array.isArray(state.turnHistory)) {
    state.turnHistory = [];
    changed = true;
  }
  if (typeof state.canUndo !== "boolean") {
    state.canUndo = false;
    changed = true;
  }
  for (const player of state.players) {
    if (!homeIslandCurrent(player)) {
      repairHomeIsland(state, player);
      changed = true;
    }
    for (const card of player.played) {
      if (Array.isArray(card.goods)) continue;
      card.goods = [];
      changed = true;
    }
  }
  return changed;
}

function industryTile(state: GameState, defId: string, printed: boolean): PlacedTile {
  const def = INDUSTRY_BY_ID[defId];
  return {
    uid: uid(state, "t"),
    defId,
    kind: "industry",
    printed,
    workplaces: [
      { need: def.worker, cube: null },
      { need: def.worker, cube: null },
    ],
  };
}

function shipyardTile(state: GameState, defId: string, printed = false): PlacedTile {
  return {
    uid: uid(state, "t"),
    defId,
    kind: "shipyard",
    printed,
    workplaces: [],
    strength: SHIPYARD_BY_ID[defId].strength,
  };
}

function shipTile(state: GameState, defId: string, fromSupply: boolean): PlacedTile {
  const def = SHIP_BY_ID[defId];
  return {
    uid: uid(state, "t"),
    defId,
    kind: "ship",
    printed: !fromSupply,
    workplaces: [],
    shipKind: def.kind,
    tokens: def.strength,
    strength: def.strength,
  };
}

export function createLobby(playerCount: number, hostName: string, seed = Date.now(), turnLimitSec: number = DEFAULT_TURN_LIMIT_SEC): GameState {
  const count = Math.min(4, Math.max(2, playerCount));
  const state: GameState = {
    phase: "lobby",
    seed: seed >>> 0,
    seq: 0,
    playerCount: count,
    players: [],
    seats: Array.from({ length: count }, (_, seat) => ({
      seat,
      name: seat === 0 ? hostName : "",
      isBot: false,
      filled: seat === 0,
    })),
    hostSeat: 0,
    supply: emptySupply(),
    decks: { basic: [], advanced: [], newWorld: [], expedition: [] },
    discards: { basic: [], advanced: [], newWorld: [] },
    oldWorldDeck: [],
    newWorldDeck: [],
    objectives: [],
    current: 0,
    startSeat: 0,
    turn: 0,
    acted: false,
    extraActions: 0,
    turnHistory: [],
    canUndo: false,
    traded: [],
    sales: [],
    usedObjectives: [],
    removedTileThisExpand: false,
    endTriggeredBy: null,
    finalRound: false,
    turnsLeftInRound: 0,
    log: [`Комната создана. Мест: ${count}.`],
    chat: [],
    chatSeq: 0,
    turnLimitSec: normalizeTurnLimit(turnLimitSec),
    turnStartedAt: null,
    winnerSeats: [],
    scores: null,
    expeditionPicks: [],
    scoringReady: [],
  };
  return state;
}

function normalizeTurnLimit(seconds: number): number {
  return (TURN_LIMITS as readonly number[]).includes(seconds) ? seconds : DEFAULT_TURN_LIMIT_SEC;
}

export function ensureSocial(state: GameState): boolean {
  let changed = false;
  if (!Array.isArray(state.chat)) {
    state.chat = [];
    changed = true;
  }
  if (typeof state.chatSeq !== "number") {
    state.chatSeq = state.chat.reduce((max, item) => Math.max(max, item.id), 0);
    changed = true;
  }
  if (typeof state.turnLimitSec !== "number") {
    state.turnLimitSec = 0;
    changed = true;
  }
  if (state.turnStartedAt !== null && typeof state.turnStartedAt !== "number") {
    state.turnStartedAt = null;
    changed = true;
  }
  if (state.phase === "playing" && state.turnLimitSec > 0 && typeof state.turnStartedAt !== "number") {
    state.turnStartedAt = Date.now();
    changed = true;
  }
  if (state.phase !== "playing" && state.turnStartedAt !== null) {
    state.turnStartedAt = null;
    changed = true;
  }
  if (ensureScoring(state)) changed = true;
  return changed;
}

export function ensureScoring(state: GameState): boolean {
  let changed = false;
  if (!Array.isArray(state.expeditionPicks)) {
    state.expeditionPicks = state.players.map(() => null);
    changed = true;
  }
  if (state.expeditionPicks.length !== state.players.length) {
    state.expeditionPicks = state.players.map((_, seat) => state.expeditionPicks[seat] ?? null);
    changed = true;
  }
  if (!Array.isArray(state.scoringReady)) {
    state.scoringReady = state.players.map((_, seat) => Array.isArray(state.expeditionPicks[seat]));
    changed = true;
  }
  if (state.scoringReady.length !== state.players.length) {
    state.scoringReady = state.players.map((_, seat) => !!state.scoringReady[seat] || Array.isArray(state.expeditionPicks[seat]));
    changed = true;
  }
  return changed;
}

function seatName(state: GameState, seat: number) {
  return state.players[seat]?.name || state.seats[seat]?.name || "Игрок";
}

export function addChat(state: GameState, seat: number, text: string, now = Date.now()): ChatMessage {
  ensureSocial(state);
  if (!state.seats[seat]?.filled) throw new Error("Писать в чат могут только игроки за столом");
  return pushChat(state, { seat, name: seatName(state, seat) }, text, now);
}

function pushChat(state: GameState, author: Pick<ChatMessage, "seat" | "spectatorId" | "name">, text: string, now: number): ChatMessage {
  ensureSocial(state);
  const cleaned = text.replace(/\s+/g, " ").trim().slice(0, CHAT_TEXT_LIMIT);
  if (!cleaned) throw new Error("Пустое сообщение");
  state.chatSeq += 1;
  const message: ChatMessage = {
    id: state.chatSeq,
    ...author,
    text: cleaned,
    at: now,
  };
  state.chat.push(message);
  if (state.chat.length > CHAT_HISTORY_LIMIT) state.chat.shift();
  return message;
}

export const SPECTATOR_LIMIT = 20;

export function addSpectator(state: GameState, name: string): Spectator {
  const list = (state.spectators ??= []);
  if (list.length >= SPECTATOR_LIMIT) throw new Error("Зрителей уже слишком много");
  state.spectatorSeq = (state.spectatorSeq ?? 0) + 1;
  const spectator = { id: state.spectatorSeq, name: name.trim() || "Зритель" };
  list.push(spectator);
  note(state, `${spectator.name} смотрит партию`);
  return spectator;
}

export function removeSpectator(state: GameState, id: number) {
  state.spectators = (state.spectators ?? []).filter((item) => item.id !== id);
}

export function addSpectatorChat(state: GameState, id: number, text: string, now = Date.now()): ChatMessage {
  const spectator = state.spectators?.find((item) => item.id === id);
  if (!spectator) throw new Error("Вы не за этим столом");
  return pushChat(state, { seat: -1, spectatorId: id, name: spectator.name }, text, now);
}

export function setTurnLimit(state: GameState, seconds: number) {
  ensureSocial(state);
  if (state.phase !== "lobby") throw new Error("Таймер можно выбрать до начала партии");
  if (!(TURN_LIMITS as readonly number[]).includes(seconds)) throw new Error("Некорректный таймер");
  if (state.turnLimitSec === seconds) return;
  state.turnLimitSec = seconds;
  note(state, seconds ? `Таймер хода: ${seconds} с` : "Таймер хода выключен");
}

export function setConstructionRule(state: GameState, on: boolean) {
  if (state.phase !== "lobby") throw new Error("Правила можно выбрать до начала партии");
  if (!!state.constructionRule === on) return;
  state.constructionRule = on;
  note(state, on ? "Правило «Стройка» включено" : "Правило «Стройка» выключено");
}

export function turnExpired(state: GameState, now = Date.now()): boolean {
  ensureSocial(state);
  if (state.phase !== "playing" || !state.turnLimitSec || typeof state.turnStartedAt !== "number") return false;
  const current = state.players[state.current];
  if (!current || current.isBot) return false;
  return now >= state.turnStartedAt + state.turnLimitSec * 1000;
}

export function applyTimeout(state: GameState, now = Date.now()): GameState {
  if (!turnExpired(state, now)) throw new Error("Время хода ещё не вышло");
  const next = structuredClone(state);
  note(next, `${seatName(next, next.current)} не успел сходить`);
  return passTurn(next);
}

function passTurn(state: GameState): GameState {
  let next = state;
  const seat = next.current;
  if (!next.acted) next = applyAction(next, seat, { type: "festival" });
  if (next.phase === "playing" && next.current === seat) {
    next = applyAction(next, seat, { type: "endTurn" });
  }
  return next;
}

/** A seated player may move the table on when someone has not acted for ABSENT_AFTER_MS. */
export function canSkipAbsent(state: GameState, seat: number, now = Date.now()): boolean {
  if (typeof state.waitingSince !== "number" || now - state.waitingSince < ABSENT_AFTER_MS) return false;
  if (!state.seats[seat]?.filled) return false;
  if (state.phase === "playing") return seat !== state.current && !state.players[state.current]?.isBot;
  if (state.phase === "scoring") return !!state.scoringReady[seat];
  return false;
}

export function skipAbsent(state: GameState, seat: number, now = Date.now()): GameState {
  if (!canSkipAbsent(state, seat, now)) throw new Error("Пока нельзя пропустить игрока");
  const next = structuredClone(state);
  if (next.phase === "playing") {
    note(next, `${seatName(next, next.current)} не отвечает, ход пропущен`);
    return passTurn(next);
  }
  for (const p of next.players) {
    if (!next.scoringReady[p.seat]) commitExpeditionPicks(next, p, bestExpeditionPicks(next, p));
  }
  note(next, "Экспедиции отсутствующих посчитаны автоматически");
  finishGame(next);
  return next;
}

function keepLiveSocial(previous: GameState, live: GameState) {
  ensureSocial(previous);
  ensureSocial(live);
  previous.chat = live.chat;
  previous.chatSeq = live.chatSeq;
  previous.turnLimitSec = live.turnLimitSec;
  previous.turnStartedAt = live.turnStartedAt;
}

function emptySupply(): GameState["supply"] {
  return {
    industries: Object.fromEntries(INDUSTRIES.map((i) => [i.id, i.copies])),
    shipyards: Object.fromEntries(SHIPYARDS.map((i) => [i.id, i.copies])),
    ships: Object.fromEntries(SHIPS.map((i) => [i.id, i.copies])),
    gold: 86,
    trade: 77,
    explore: 53,
    cubes: { ...CUBE_SUPPLY },
  };
}

export function fillSeat(state: GameState, seat: number, name: string, isBot: boolean) {
  if (state.phase !== "lobby") throw new Error("Партия уже началась");
  if (!state.seats[seat] || state.seats[seat].filled) throw new Error("Место занято");
  state.seats[seat] = { seat, name, isBot, filled: true };
  note(state, `${name} занимает место ${seat + 1}`);
}

export function renameSeat(state: GameState, seat: number, name: string) {
  if (state.phase !== "lobby") throw new Error("Партия уже началась");
  const current = state.seats[seat];
  if (!current?.filled || current.isBot) throw new Error("Это место не занято игроком");
  if (current.name === name) return;
  state.seats[seat] = { ...current, name };
  note(state, `${current.name} меняет имя на ${name}`);
}

export function lobbyHumanSeats(state: GameState) {
  return state.seats.filter((seat) => seat.filled && !seat.isBot);
}

export function lobbyBotCount(state: GameState) {
  return state.seats.filter((seat) => seat.filled && seat.isBot).length;
}

export function lobbyMaxBots(state: GameState) {
  return Math.max(0, state.seats.length - lobbyHumanSeats(state).length);
}

export function setLobbyBotCount(state: GameState, count: number): Map<number, number> {
  if (state.phase !== "lobby") throw new Error("Ботов можно выбрать до начала партии");
  if (!Number.isInteger(count)) throw new Error("Некорректное число ботов");
  const humans = lobbyHumanSeats(state);
  const maxBots = lobbyMaxBots(state);
  if (count < 0 || count > maxBots) throw new Error("Некорректное число ботов");
  const map = new Map<number, number>();
  humans.forEach((human, index) => map.set(human.seat, index));
  const alreadyPacked = humans.every((human, index) => human.seat === index)
    && lobbyBotCount(state) === count
    && state.seats.slice(humans.length, humans.length + count).every((seat) => seat.filled && seat.isBot)
    && state.seats.slice(humans.length + count).every((seat) => !seat.filled);
  if (alreadyPacked) return map;

  const capacity = state.seats.length;
  const nextSeats: GameState["seats"] = Array.from({ length: capacity }, (_, seat) => ({
    seat,
    name: "",
    isBot: false,
    filled: false,
  }));
  humans.forEach((human, index) => {
    nextSeats[index] = { seat: index, name: human.name, isBot: false, filled: true };
  });
  for (let index = 0; index < count; index++) {
    const seat = humans.length + index;
    nextSeats[seat] = { seat, name: `Бот ${index + 1}`, isBot: true, filled: true };
  }
  state.seats = nextSeats;
  state.hostSeat = map.get(state.hostSeat) ?? 0;
  if (Array.isArray(state.chat)) {
    state.chat = state.chat.map((message) => ({
      ...message,
      seat: map.get(message.seat) ?? message.seat,
    }));
  }
  note(state, count ? `Ботов за столом: ${count}` : "Партия без ботов");
  return map;
}

/**
 * Frees a player's seat in the waiting room. The rest move up, because a game cannot start with a gap.
 * Returns the new seat number of every player who stays.
 */
export function leaveLobby(state: GameState, seat: number): Map<number, number> {
  if (state.phase !== "lobby") throw new Error("Партия уже началась");
  const leaving = state.seats[seat];
  if (!leaving?.filled || leaving.isBot) throw new Error("Это место не занято игроком");
  const staying = state.seats.filter((item) => item.filled && item.seat !== seat);
  // Humans go first, so the seat number of a new host is always 0.
  const ordered = [...staying.filter((item) => !item.isBot), ...staying.filter((item) => item.isBot)];
  const map = new Map<number, number>();
  ordered.forEach((item, index) => map.set(item.seat, index));
  state.seats = state.seats.map((_, index) => {
    const item = ordered[index];
    return item ? { ...item, seat: index } : { seat: index, name: "", isBot: false, filled: false };
  });
  state.hostSeat = map.get(state.hostSeat) ?? 0;
  if (Array.isArray(state.chat)) {
    // Old messages of the departed player must not pass to whoever takes the number next.
    state.chat = state.chat.map((message) => ({ ...message, seat: map.get(message.seat) ?? -1 }));
  }
  note(state, `${leaving.name} выходит из комнаты`);
  return map;
}

function closeLobbySeats(state: GameState) {
  let seenEmpty = false;
  for (const seat of state.seats) {
    if (!seat.filled) seenEmpty = true;
    else if (seenEmpty) throw new Error("Места стола собраны с пропуском");
  }
  const filled = state.seats.filter((seat) => seat.filled);
  if (filled.length < 2) throw new Error("Нужно хотя бы два игрока");
  state.seats = filled.map((seat, index) => ({ ...seat, seat: index }));
  state.playerCount = filled.length;
}

export function startGame(state: GameState, firstSeat?: number) {
  if (state.phase !== "lobby") throw new Error("Партия уже началась");
  closeLobbySeats(state);
  state.supply = emptySupply();
  state.decks.basic = shuffle(state, CARDS.filter((c) => c.deck === "basic").map((c) => c.id));
  state.decks.advanced = shuffle(state, CARDS.filter((c) => c.deck === "advanced").map((c) => c.id));
  state.decks.newWorld = shuffle(state, CARDS.filter((c) => c.deck === "newWorld").map((c) => c.id));
  state.decks.expedition = shuffle(state, EXPEDITIONS.map((c) => c.id));
  state.oldWorldDeck = shuffle(state, OLD_WORLD.map((c) => c.id));
  state.newWorldDeck = shuffle(state, NEW_WORLD.map((c) => c.id));
  state.objectives = shuffle(state, OBJECTIVES.map((c) => c.id)).slice(0, 5);
  state.players = state.seats.map((seat) => makePlayer(state, seat.seat, seat.name, seat.isBot));
  const heldBasic: string[] = [];
  const heldAdvanced: string[] = [];
  state.players.forEach((player) => {
    for (let i = 0; i < 7; i++) drawStartingCard(state, player, "basic", heldBasic);
    for (let i = 0; i < 2; i++) drawStartingCard(state, player, "advanced", heldAdvanced);
  });
  if (heldBasic.length) state.decks.basic = shuffle(state, [...heldBasic, ...state.decks.basic]);
  if (heldAdvanced.length) state.decks.advanced = shuffle(state, [...heldAdvanced, ...state.decks.advanced]);
  const rolled = Math.floor(rng(state) * state.players.length);
  const startSeat = firstSeat ?? rolled;
  if (!Number.isInteger(startSeat) || startSeat < 0 || startSeat >= state.players.length) {
    throw new Error("Некорректный первый игрок");
  }
  for (let offset = 0; offset < state.players.length; offset++) {
    const player = state.players[(startSeat + offset) % state.players.length];
    player.gold = offset;
    state.supply.gold -= offset;
  }
  state.phase = "playing";
  state.expeditionPicks = state.players.map(() => null);
  state.scoringReady = state.players.map(() => false);
  state.current = startSeat;
  state.startSeat = startSeat;
  state.turn = 1;
  beginTurn(state);
  note(state, `Партия началась. Первым ходит ${state.players[startSeat].name}.`);
}

function makePlayer(state: GameState, seat: number, name: string, isBot: boolean): PlayerState {
  const cells = homeLayout();
  const tiles: PlacedTile[] = [];
  PRINTED.forEach((def, index) => {
    const tile = industryTile(state, def.id, true);
    tiles.push(tile);
    const cell = cells.find((c) => c.id === HOME_PRINTED_AT[index]);
    if (cell) cell.tileUid = tile.uid;
  });
  const yard = shipyardTile(state, "yard1", true);
  tiles.push(yard);
  const yardCell = cells.find((c) => c.id === "h-coast-0");
  if (yardCell) yardCell.tileUid = yard.uid;
  const ships = ["trade1", "trade1", "explore1"];
  ships.forEach((shipId, index) => {
    const tile = shipTile(state, shipId, false);
    tiles.push(tile);
    const cell = cells.find((c) => c.id === `h-sea-${index}`);
    if (cell) cell.tileUid = tile.uid;
  });
  const home = zero();
  home.farmer = 4;
  home.worker = 3;
  home.artisan = 2;
  state.supply.cubes.farmer -= 4;
  state.supply.cubes.worker -= 3;
  state.supply.cubes.artisan -= 2;
  state.supply.trade -= 2;
  state.supply.explore -= 1;
  return {
    seat,
    name,
    isBot,
    gold: 0,
    home,
    exhausted: zero(),
    cells,
    tiles,
    hand: [],
    played: [],
    expeditions: [],
    oldWorld: [],
    newWorld: [],
    fireworks: false,
    freeGoods: [],
    bonusTrade: 0,
    bonusExplore: 0,
  };
}

function drawCard(state: GameState, player: PlayerState, deck: DeckId): boolean {
  const id = state.decks[deck].shift();
  if (!id) return false;
  player.hand.push(id);
  return true;
}

function cardGivesEngineers(id: string): boolean {
  const effect = CARD_BY_ID[id]?.effect;
  return effect?.type === "cubes" && (effect.cubes.engineer ?? 0) > 0;
}

function drawStartingCard(state: GameState, player: PlayerState, deck: DeckId, held: string[]): boolean {
  while (state.decks[deck].length > 0) {
    const id = state.decks[deck].shift();
    if (!id) break;
    if (cardGivesEngineers(id)) {
      held.push(id);
      continue;
    }
    player.hand.push(id);
    return true;
  }
  const fallback = held.shift();
  if (!fallback) return false;
  player.hand.push(fallback);
  return true;
}

function beginTurn(state: GameState) {
  state.acted = false;
  state.extraActions = 0;
  state.traded = [];
  state.usedObjectives = [];
  state.removedTileThisExpand = false;
  state.turnHistory = [];
  state.canUndo = false;
  for (const tile of state.players[state.current]?.tiles ?? []) delete tile.underConstruction;
  ensureSocial(state);
  state.turnStartedAt = state.phase === "playing" ? Date.now() : null;
  state.waitingSince = Date.now();
}

export function canTakeMainAction(state: GameState): boolean {
  return !state.acted || state.extraActions > 0;
}

function requireMainAction(state: GameState) {
  if (!canTakeMainAction(state)) throw new Error("Сначала закончите ход");
}

const TURN_HISTORY_LIMIT = 20;

/** Cards or islands taken from a deck are hidden information: undoing past them would let a player peek. */
function revealedFromDeck(before: GameState, after: GameState): boolean {
  const pairs = [
    [before.decks.basic, after.decks.basic],
    [before.decks.advanced, after.decks.advanced],
    [before.decks.newWorld, after.decks.newWorld],
    [before.decks.expedition, after.decks.expedition],
    [before.oldWorldDeck, after.oldWorldDeck],
    [before.newWorldDeck, after.newWorldDeck],
  ];
  return pairs.some(([was, now]) => was.length > 0 && was[0] !== now[0]);
}

function rememberTurn(state: GameState) {
  const snap = structuredClone(state);
  snap.turnHistory = [];
  snap.canUndo = false;
  state.turnHistory = [...(state.turnHistory ?? []), snap].slice(-TURN_HISTORY_LIMIT);
}

function player(state: GameState, seat = state.current): PlayerState {
  return state.players[seat];
}

function tileOf(p: PlayerState, tileUid: string): PlacedTile | undefined {
  return p.tiles.find((t) => t.uid === tileUid);
}

function placedTiles(p: PlayerState): PlacedTile[] {
  const uids = new Set(p.cells.map((cell) => cell.tileUid).filter((uid): uid is string => !!uid));
  return p.tiles.filter((tile) => uids.has(tile.uid));
}

function builtTileCount(p: PlayerState): number {
  return placedTiles(p).filter((tile) => !tile.printed).length;
}

export function cubeTotal(p: PlayerState, tier?: Tier): number {
  const tiers = tier ? [tier] : TIERS;
  let n = 0;
  for (const t of tiers) {
    n += p.home[t] + p.exhausted[t];
    for (const tile of placedTiles(p)) for (const wp of tile.workplaces) if (wp.cube === t) n += 1;
  }
  return n;
}

function tradeTokens(p: PlayerState): number {
  let n = placedTiles(p).filter((t) => t.kind === "ship" && t.shipKind === "trade").reduce((s, t) => s + (t.tokens ?? 0), 0);
  for (const card of p.played) n += card.tradeTokens;
  return n + p.bonusTrade;
}

function spendTrade(state: GameState, p: PlayerState, amount: number) {
  let left = amount;
  for (const card of p.played) {
    const use = Math.min(card.tradeTokens, left);
    card.tradeTokens -= use;
    left -= use;
  }
  for (const tile of placedTiles(p)) {
    if (tile.kind !== "ship" || tile.shipKind !== "trade") continue;
    const use = Math.min(tile.tokens ?? 0, left);
    tile.tokens = (tile.tokens ?? 0) - use;
    left -= use;
  }
  const bonus = Math.min(p.bonusTrade, left);
  p.bonusTrade -= bonus;
  left -= bonus;
  if (left > 0) throw new Error("Не хватает жетонов торговли");
  void state;
}

function spendExplore(p: PlayerState, amount: number) {
  let left = amount;
  for (const card of p.played) {
    const use = Math.min(card.exploreTokens, left);
    card.exploreTokens -= use;
    left -= use;
  }
  for (const tile of placedTiles(p)) {
    if (tile.kind !== "ship" || tile.shipKind !== "explore") continue;
    const use = Math.min(tile.tokens ?? 0, left);
    tile.tokens = (tile.tokens ?? 0) - use;
    left -= use;
  }
  const bonus = Math.min(p.bonusExplore, left);
  p.bonusExplore -= bonus;
  left -= bonus;
  if (left > 0) throw new Error("Не хватает жетонов исследования");
}

function payGold(state: GameState, p: PlayerState, amount: number) {
  if (p.gold < amount) throw new Error("Не хватает золота");
  p.gold -= amount;
  state.supply.gold += amount;
}

function gainGold(state: GameState, p: PlayerState, amount: number) {
  const got = Math.min(amount, state.supply.gold);
  p.gold += got;
  state.supply.gold -= got;
}

function recallOne(state: GameState, p: PlayerState, tier: Tier, from: "exhausted" | string) {
  const cost = RECALL_COST[tier];
  payGold(state, p, cost);
  if (from === "exhausted") {
    if (p.exhausted[tier] <= 0) throw new Error("Нет такого жителя в усталости");
    p.exhausted[tier] -= 1;
    p.home[tier] += 1;
    return;
  }
  const tile = tileOf(p, from);
  const wp = tile?.workplaces.find((w) => w.cube === tier);
  if (!wp) throw new Error("На этом месте нет такого жителя");
  wp.cube = null;
  p.home[tier] += 1;
}

function producers(state: GameState, good: GoodId, exceptSeat: number): { seat: number; tier: Tier; cost: number }[] {
  const found: { seat: number; tier: Tier; cost: number }[] = [];
  for (const other of state.players) {
    if (other.seat === exceptSeat) continue;
    for (const tile of placedTiles(other)) {
      if (tile.kind !== "industry" || tile.underConstruction) continue;
      const def = INDUSTRY_BY_ID[tile.defId];
      if (def.output === good) found.push({ seat: other.seat, tier: def.worker, cost: TRADE_COST[def.worker] });
    }
  }
  return found.sort((a, b) => a.cost - b.cost);
}

function exploreTokens(p: PlayerState): number {
  let n = placedTiles(p).filter((t) => t.kind === "ship" && t.shipKind === "explore").reduce((s, t) => s + (t.tokens ?? 0), 0);
  for (const card of p.played) n += card.exploreTokens;
  return n + p.bonusExplore;
}

export function islandProduces(p: PlayerState, good: GoodId): boolean {
  return placedTiles(p).some((tile) => tile.kind === "industry" && INDUSTRY_BY_ID[tile.defId]?.output === good);
}

function saleGold(tier: Tier): number {
  return tier === "engineer" ? 2 : 1;
}

export function goodBuyOffers(state: GameState, seat: number, good: GoodId): { fromSeat: number; cost: number; gold: number; name: string }[] {
  if (NEW_WORLD_GOODS.has(good) || state.traded.includes(good)) return [];
  const cheapest = new Map<number, { cost: number; tier: Tier }>();
  for (const option of producers(state, good, seat)) {
    const previous = cheapest.get(option.seat);
    if (!previous || option.cost < previous.cost) cheapest.set(option.seat, { cost: option.cost, tier: option.tier });
  }
  return [...cheapest.entries()]
    .map(([fromSeat, offer]) => ({ fromSeat, cost: offer.cost, gold: saleGold(offer.tier), name: player(state, fromSeat).name }))
    .sort((a, b) => a.cost - b.cost || a.fromSeat - b.fromSeat);
}

export function goodBuyOffer(state: GameState, seat: number, good: GoodId): { fromSeat: number; cost: number } | null {
  const option = goodBuyOffers(state, seat, good)[0];
  if (!option) return null;
  return { fromSeat: option.fromSeat, cost: option.cost };
}

export function tradeOfferCost(state: GameState, seat: number, good: GoodId, fromSeat: number): number | null {
  return goodBuyOffers(state, seat, good).find((offer) => offer.fromSeat === fromSeat)?.cost ?? null;
}

export function tradePower(state: GameState, seat: number): number {
  const p = player(state, seat);
  const trade = tradeTokens(p);
  if (!canConvert(state)) return trade;
  return trade + Math.floor(exploreTokens(p) / 2);
}

function ownNewWorld(p: PlayerState, good: GoodId): boolean {
  return p.newWorld.some((id) => NEW_WORLD_BY_ID[id].goods.includes(good));
}

function cardGoods(card: { goods?: GoodId[] }): GoodId[] {
  return card.goods ?? [];
}

function spendCardGood(p: PlayerState, good: GoodId): boolean {
  for (const card of p.played) {
    const list = cardGoods(card);
    const index = list.indexOf(good);
    if (index < 0) continue;
    list.splice(index, 1);
    card.goods = list;
    return true;
  }
  return false;
}

export function leftoverCardTokens(card: { tradeTokens: number; exploreTokens: number; goods?: GoodId[] }): boolean {
  return card.tradeTokens > 0 || card.exploreTokens > 0 || cardGoods(card).length > 0;
}

function hasObjectiveKind(state: GameState, type: ObjectiveKind["type"]): boolean {
  return state.objectives.some((id) => OBJECTIVE_BY_ID[id]?.kind.type === type);
}

function canConvert(state: GameState): boolean {
  return hasObjectiveKind(state, "exploreAsTrade");
}

export interface Need {
  goods: GoodId[];
  cubes: Partial<Record<Tier, number>>;
  trade: number;
  explore: number;
  expedition?: number;
  gold: number;
}

function countGoods(goods: GoodId[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const g of goods) map[g] = (map[g] ?? 0) + 1;
  return map;
}

export function planPayment(state: GameState, seat: number, need: Need, choice: PayChoice = {}): { ok: true; summary: string[] } | { ok: false; error: string } {
  const snap = structuredClone(state);
  try {
    applyPayment(snap, seat, need, choice, true);
    return { ok: true, summary: snap.log.slice(state.log.length) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Нельзя оплатить" };
  }
}

export function previewPayment(state: GameState, seat: number, need: Need, choice: PayChoice = {}): { ok: boolean; error?: string; player: PlayerState; summary: string[] } {
  const snap = structuredClone(state);
  try {
    applyPayment(snap, seat, need, choice, true);
    return { ok: true, player: snap.players.find((item) => item.seat === seat)!, summary: snap.log.slice(state.log.length) };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Нельзя оплатить",
      player: snap.players.find((item) => item.seat === seat)!,
      summary: snap.log.slice(state.log.length),
    };
  }
}

function mergeCubes(list: Array<Partial<Record<Tier, number>> | undefined>): Partial<Record<Tier, number>> {
  const cubes: Partial<Record<Tier, number>> = {};
  for (const item of list) {
    if (!item) continue;
    for (const tier of TIERS) {
      const count = item[tier] ?? 0;
      if (count) cubes[tier] = (cubes[tier] ?? 0) + count;
    }
  }
  return cubes;
}

export function actionNeed(state: GameState, action: GameAction): Need | null {
  if (action.type === "play") {
    const def = CARD_BY_ID[action.cardUid];
    if (!def) return null;
    return { goods: def.costGoods, cubes: def.costCubes, trade: def.costTrade ?? 0, explore: def.costExplore ?? 0, expedition: def.costExpedition ?? 0, gold: 0 };
  }
  if (action.type === "hire") {
    return { goods: hireCostGoods(action.tiers), cubes: hireCostCubes(action.tiers), trade: 0, explore: 0, gold: 0 };
  }
  if (action.type === "upgrade") {
    return { ...upgradeNeed(action.steps), trade: 0, explore: 0, gold: 0 };
  }
  if (action.type === "expandIndustry") {
    const def = INDUSTRY_BY_ID[action.industryId];
    return { goods: def?.cost ?? [], cubes: def?.costCubes ?? {}, trade: 0, explore: 0, gold: 0 };
  }
  if (action.type === "expandShipyard") {
    const def = SHIPYARD_BY_ID[action.shipyardId];
    return { goods: def?.cost ?? [], cubes: def?.costCubes ?? {}, trade: 0, explore: 0, gold: 0 };
  }
  if (action.type === "expandShips") {
    return {
      goods: action.ships.flatMap((ship) => SHIP_BY_ID[ship.shipId]?.cost ?? []),
      cubes: mergeCubes(action.ships.map((ship) => SHIP_BY_ID[ship.shipId]?.costCubes)),
      trade: 0,
      explore: 0,
      gold: 0,
    };
  }
  if (action.type === "objective" && OBJECTIVE_BY_ID[action.objectiveId]?.kind.type === "investorGold") {
    return { goods: [], cubes: { investor: 1 }, trade: 0, explore: 0, gold: 0 };
  }
  return null;
}

export function needsWorkerPay(need: Need | null): boolean {
  if (!need) return false;
  return need.goods.length > 0 || TIERS.some((tier) => (need.cubes[tier] ?? 0) > 0);
}

function applyPayment(state: GameState, seat: number, need: Need, choice: PayChoice, planning: boolean) {
  const p = player(state, seat);
  if (need.gold) payGold(state, p, need.gold);
  if ((choice.recalls ?? []).length > 0) throw new Error("Жителей можно вернуть только в конце смены");

  const goods = countGoods(need.goods);
  void planning;
  for (const good of Object.keys(goods)) {
    while ((goods[good] ?? 0) > 0 && spendCardGood(p, good)) {
      goods[good] -= 1;
      if (planning) note(state, `С карты: ${GOOD_NAME[good]}`);
    }
  }
  for (const good of [...p.freeGoods]) {
    if ((goods[good] ?? 0) > 0) {
      goods[good] -= 1;
      p.freeGoods = p.freeGoods.filter((item) => item !== good);
    }
  }
  for (const good of choice.newWorld ?? []) {
    if (!NEW_WORLD_GOODS.has(good) || !ownNewWorld(p, good)) throw new Error("Нет такого ресурса Нового Света");
    spendTrade(state, p, 1);
    goods[good] = (goods[good] ?? 0) - 1;
    if (planning) note(state, `Новый Свет: ${GOOD_NAME[good]}`);
  }

  const assigned = [...(choice.produce ?? [])];
  for (const [good, raw] of Object.entries(goods)) {
    let left = raw;
    if (left <= 0) continue;
    if (NEW_WORLD_GOODS.has(good)) {
      while (left > 0 && ownNewWorld(p, good) && tradeTokens(p) > 0) {
        spendTrade(state, p, 1);
        left -= 1;
        if (planning) note(state, `Новый Свет: ${GOOD_NAME[good]}`);
      }
      if (left > 0) throw new Error(`Нет ресурса ${GOOD_NAME[good]}`);
      continue;
    }
    if (choice.manual) {
      while (left > 0) {
        const index = assigned.findIndex((tileUid) => canProduce(p, tileUid, good));
        if (index < 0) break;
        produceOn(p, assigned[index], good);
        assigned.splice(index, 1);
        left -= 1;
        if (planning) note(state, `Произведено: ${GOOD_NAME[good]}`);
      }
    } else {
      while (left > 0) {
        const produced = produceOnce(p, good);
        if (!produced) break;
        left -= 1;
        if (planning) note(state, `Произведено: ${GOOD_NAME[good]}`);
      }
      while (left > 0) {
        const recalled = autoRecallFor(state, p, good);
        if (!recalled) break;
        const produced = produceOnce(p, good);
        if (!produced) break;
        left -= 1;
        if (planning) note(state, `Произведено после смены: ${GOOD_NAME[good]}`);
      }
    }
    while (left > 0) {
      const trade = (choice.trades ?? []).find((t) => t.good === good) ?? (choice.manual ? undefined : autoTrade(state, seat, good));
      if (!trade || state.traded.includes(good)) break;
      const options = producers(state, good, seat).filter((o) => o.seat === trade.fromSeat);
      if (options.length === 0) throw new Error("Этот игрок не производит ресурс");
      const cost = options[0].cost;
      const gold = saleGold(options[0].tier);
      spendFlexibleTrade(state, p, cost);
      state.traded.push(good);
      gainGold(state, player(state, trade.fromSeat), gold);
      left -= 1;
      if (!planning) {
        state.sales = [...(state.sales ?? []), {
          id: (state.sales?.length ?? 0) + 1,
          buyerSeat: seat,
          sellerSeat: trade.fromSeat,
          good,
          gold,
        }];
      }
      note(state, `${p.name} покупает ${GOOD_NAME[good]} у ${player(state, trade.fromSeat).name}`);
    }
    if (left > 0) throw new Error(choice.manual ? `Назначьте производство: ${GOOD_NAME[good]}` : `Не хватает: ${GOOD_NAME[good]}`);
  }
  if (choice.manual && assigned.length > 0) throw new Error("Лишнее назначение рабочего");

  for (const tier of TIERS) {
    let left = need.cubes[tier] ?? 0;
    while (left > 0 && p.home[tier] > 0) {
      p.home[tier] -= 1;
      p.exhausted[tier] += 1;
      left -= 1;
    }
    if (!choice.manual) {
      while (left > 0) {
        const from = findCubeSource(p, tier);
        if (!from) break;
        recallOne(state, p, tier, from);
        p.home[tier] -= 1;
        p.exhausted[tier] += 1;
        left -= 1;
      }
    }
    if (left > 0) throw new Error(`Не хватает жителей: ${TIER_LABEL[tier]}`);
  }

  if (need.explore) spendExplore(p, need.explore);
  if (need.expedition) spendExplore(p, need.expedition);
  if (need.trade) spendFlexibleTrade(state, p, need.trade);
}

function spendFlexibleTrade(state: GameState, p: PlayerState, amount: number) {
  const have = tradeTokens(p);
  if (have >= amount) {
    spendTrade(state, p, amount);
    return;
  }
  if (!canConvert(state)) throw new Error("Не хватает жетонов торговли");
  const missing = amount - have;
  if (have > 0) spendTrade(state, p, have);
  spendExplore(p, missing * 2);
}

function canProduce(p: PlayerState, tileUid: string, good: GoodId): boolean {
  const tile = tileOf(p, tileUid);
  if (!tile || tile.kind !== "industry") return false;
  if (!p.cells.some((cell) => cell.tileUid === tile.uid)) return false;
  const def = INDUSTRY_BY_ID[tile.defId];
  if (!def || def.output !== good) return false;
  const wp = tile.workplaces.find((w) => w.cube === null);
  return !!wp && p.home[wp.need] > 0;
}

function produceOn(p: PlayerState, tileUid: string, good: GoodId) {
  if (!canProduce(p, tileUid, good)) throw new Error("Этого рабочего нельзя назначить");
  const tile = tileOf(p, tileUid)!;
  const wp = tile.workplaces.find((w) => w.cube === null)!;
  p.home[wp.need] -= 1;
  wp.cube = wp.need;
}

function produceOnce(p: PlayerState, good: GoodId): boolean {
  for (const tile of placedTiles(p)) {
    if (tile.kind !== "industry") continue;
    const def = INDUSTRY_BY_ID[tile.defId];
    if (def.output !== good) continue;
    const wp = tile.workplaces.find((w) => w.cube === null);
    if (!wp) continue;
    if (p.home[wp.need] <= 0) continue;
    p.home[wp.need] -= 1;
    wp.cube = wp.need;
    return true;
  }
  return false;
}

function autoRecallFor(state: GameState, p: PlayerState, good: GoodId): boolean {
  for (const tile of placedTiles(p)) {
    if (tile.kind !== "industry" || INDUSTRY_BY_ID[tile.defId].output !== good) continue;
    const wp = tile.workplaces.find((w) => w.cube);
    if (!wp?.cube) continue;
    if (p.gold < RECALL_COST[wp.cube]) continue;
    try {
      recallOne(state, p, wp.cube, tile.uid);
      return true;
    } catch {
      return false;
    }
  }
  for (const tier of TIERS) {
    if (p.exhausted[tier] > 0 && p.gold >= RECALL_COST[tier]) {
      const useful = placedTiles(p).some((tile) => tile.kind === "industry" && INDUSTRY_BY_ID[tile.defId].output === good && tile.workplaces.some((w) => w.need === tier && w.cube === null));
      if (!useful) continue;
      recallOne(state, p, tier, "exhausted");
      return true;
    }
  }
  return false;
}

function findCubeSource(p: PlayerState, tier: Tier): "exhausted" | string | null {
  if (p.exhausted[tier] > 0) return "exhausted";
  for (const tile of placedTiles(p)) if (tile.workplaces.some((w) => w.cube === tier)) return tile.uid;
  return null;
}

function autoTrade(state: GameState, seat: number, good: GoodId): { good: string; fromSeat: number } | null {
  const option = producers(state, good, seat)[0];
  if (!option) return null;
  return { good, fromSeat: option.seat };
}

function requireTurn(state: GameState, seat: number) {
  if (state.phase !== "playing") throw new Error("Партия не идёт");
  if (state.current !== seat) throw new Error("Сейчас ход другого игрока");
}

function finishMain(state: GameState) {
  if (state.acted && state.extraActions > 0) {
    state.extraActions -= 1;
    note(state, "Дополнительное действие");
  }
  state.acted = true;
  state.removedTileThisExpand = false;
}

/** Adds the running turn to its player's total and stops the clock. */
export function bankTurnTime(state: GameState, now = Date.now()) {
  const current = state.players[state.current];
  if (current && typeof state.turnStartedAt === "number") {
    current.timeMs = (current.timeMs ?? 0) + Math.max(0, now - state.turnStartedAt);
  }
  state.turnStartedAt = null;
}

function endTurn(state: GameState) {
  bankTurnTime(state);
  if (state.endTriggeredBy !== null) {
    state.turnsLeftInRound -= 1;
    if (state.turnsLeftInRound <= 0) {
      if (!state.finalRound) {
        state.finalRound = true;
        state.turnsLeftInRound = state.players.length;
        note(state, "Последний круг");
      } else {
        beginScoring(state);
        return;
      }
    }
  }
  state.current = (state.current + 1) % state.players.length;
  state.turn += 1;
  beginTurn(state);
}

function triggerEnd(state: GameState, p: PlayerState) {
  if (state.endTriggeredBy !== null || p.hand.length > 0) return;
  state.endTriggeredBy = p.seat;
  p.fireworks = true;
  const remaining = state.players.length - 1 - ((p.seat - state.startSeat + state.players.length) % state.players.length);
  state.turnsLeftInRound = remaining + 1;
  note(state, `${p.name} остаётся без карт и получает жетон фейерверка`);
}

export function applyAction(state: GameState, seat: number, action: GameAction): GameState {
  const next = structuredClone(state);
  next.turnHistory = next.turnHistory ?? [];
  ensureSocial(next);
  if (action.type === "scoreExpeditions") {
    scoreExpeditions(next, seat, action.picks);
    return next;
  }
  requireTurn(next, seat);
  if (action.type === "undo") {
    const previous = next.turnHistory.pop();
    if (!previous) throw new Error("Нечего отменять");
    previous.turnHistory = next.turnHistory;
    previous.canUndo = previous.turnHistory.length > 0;
    keepLiveSocial(previous, next);
    previous.waitingSince = Date.now();
    note(previous, `${player(previous, seat).name} отменяет действие`);
    return previous;
  }
  rememberTurn(next);
  const p = player(next);
  switch (action.type) {
    case "endTurn":
      if (!next.acted) throw new Error("Сначала выполните действие");
      note(next, `${p.name} заканчивает ход`);
      endTurn(next);
      break;
    case "shiftEnd":
      if (action.cubes.length === 0) throw new Error("Выберите жителей, которых вернуть");
      for (const cube of action.cubes) recallOne(next, p, cube.tier, cube.from);
      note(next, `${p.name} завершает смену`);
      break;
    case "activate":
      activateCard(next, p, action.cardUid, action.choice);
      break;
    case "objective":
      applyObjective(next, p, action.objectiveId, action.cardUid, action.pay);
      break;
    case "festival":
      requireMainAction(next);
      festival(next, p);
      note(next, `${p.name} устраивает фестиваль`);
      finishMain(next);
      break;
    case "swap":
      requireMainAction(next);
      swapCards(next, p, action.cardUids);
      finishMain(next);
      break;
    case "play":
      requireMainAction(next);
      playCard(next, p, action.cardUid, action.pay, action.choice);
      finishMain(next);
      break;
    case "hire":
      requireMainAction(next);
      hire(next, p, action.tiers, action.pay);
      finishMain(next);
      break;
    case "upgrade":
      requireMainAction(next);
      upgrade(next, p, action.steps, action.pay);
      finishMain(next);
      break;
    case "expandIndustry":
      requireMainAction(next);
      expandIndustry(next, p, action);
      finishMain(next);
      break;
    case "expandShipyard":
      requireMainAction(next);
      expandShipyard(next, p, action);
      finishMain(next);
      break;
    case "expandShips":
      requireMainAction(next);
      expandShips(next, p, action);
      finishMain(next);
      break;
    case "oldWorld":
      requireMainAction(next);
      openOldWorld(next, p, action.pay, action.place);
      finishMain(next);
      break;
    case "newWorld":
      requireMainAction(next);
      openNewWorld(next, p, action.pay ?? {});
      finishMain(next);
      break;
    case "expedition":
      requireMainAction(next);
      takeExpedition(next, p);
      finishMain(next);
      break;
    default:
      throw new Error("Неизвестное действие");
  }
  if (next.phase === "playing") {
    triggerEnd(next, p);
    next.waitingSince = Date.now();
  }
  if (revealedFromDeck(state, next)) next.turnHistory = [];
  next.canUndo = (next.turnHistory?.length ?? 0) > 0;
  return next;
}

function festival(state: GameState, p: PlayerState) {
  for (const tier of TIERS) {
    p.home[tier] += p.exhausted[tier];
    p.exhausted[tier] = 0;
  }
  for (const tile of placedTiles(p)) {
    for (const wp of tile.workplaces) {
      if (wp.cube) {
        p.home[wp.cube] += 1;
        wp.cube = null;
      }
    }
    if (tile.kind === "ship") tile.tokens = tile.strength ?? 0;
  }
  for (const card of p.played) {
    card.tradeTokens = 0;
    card.exploreTokens = 0;
    card.goods = [];
  }
  p.bonusTrade = 0;
  p.bonusExplore = 0;
  p.freeGoods = [];
}

function swapCards(state: GameState, p: PlayerState, cardUids: string[]) {
  if (cardUids.length < 1 || cardUids.length > 3) throw new Error("Можно обменять от 1 до 3 карт");
  for (const id of cardUids) {
    const index = p.hand.indexOf(id);
    if (index < 0) throw new Error("Карты нет на руке");
    const def = CARD_BY_ID[id];
    if (!def) throw new Error("Нет такой карты");
    if (state.decks[def.deck].length === 0) throw new Error("Колода пуста, обмен невозможен");
    p.hand.splice(index, 1);
    state.decks[def.deck].push(id);
    drawCard(state, p, def.deck);
  }
  note(state, `${p.name} меняет карты`);
}

function playCard(state: GameState, p: PlayerState, cardUid: string, pay: PayChoice, choice?: EffectChoice) {
  const index = p.hand.indexOf(cardUid);
  if (index < 0) throw new Error("Карты нет на руке");
  const def = CARD_BY_ID[cardUid];
  if (!def) throw new Error("Нет такой карты");
  applyPayment(state, p.seat, {
    goods: def.costGoods,
    cubes: def.costCubes,
    trade: def.costTrade ?? 0,
    explore: def.costExplore ?? 0,
    expedition: def.costExpedition ?? 0,
    gold: 0,
  }, pay, false);
  p.hand.splice(index, 1);
  const playedUid = uid(state, "c");
  p.played.push({
    uid: playedUid,
    defId: def.id,
    activated: false,
    tradeTokens: 0,
    exploreTokens: 0,
    goods: [],
  });
  note(state, `${p.name} разыгрывает «${def.name}»`);
  if (activatesOnPlay(def.effect)) activateCard(state, p, playedUid, choice);
}

function activatesOnPlay(effect: CardEffect): boolean {
  return effect.type === "tokens" || effect.type === "goldTrade" || effect.type === "expedition" || effect.type === "tuck";
}

function gainCubes(state: GameState, p: PlayerState, cubes: Partial<Record<Tier, number>>) {
  for (const tier of TIERS) {
    const n = cubes[tier] ?? 0;
    for (let i = 0; i < n; i++) {
      if (state.supply.cubes[tier] <= 0) throw new Error("В запасе нет таких жителей");
      state.supply.cubes[tier] -= 1;
      p.home[tier] += 1;
      const deck = DECK_FOR_TIER[tier];
      if (!drawCard(state, p, deck)) payGold(state, p, EMPTY_DECK_GOLD[deck]);
    }
  }
}

function activateCard(state: GameState, p: PlayerState, cardUid: string, choice?: EffectChoice) {
  const card = p.played.find((c) => c.uid === cardUid);
  if (!card || card.activated) throw new Error("Эту карту нельзя активировать");
  const def = CARD_BY_ID[card.defId];
  const effect = def.effect;
  if (effect.type === "cubes") gainCubes(state, p, effect.cubes);
  if (effect.type === "tokens") {
    card.tradeTokens += effect.trade ?? 0;
    card.exploreTokens += effect.explore ?? 0;
    note(state, `${p.name} кладёт жетоны на «${def.name}». Их можно потратить до фестиваля`);
  }
  if (effect.type === "gold") gainGold(state, p, effect.amount);
  if (effect.type === "goldTrade") {
    gainGold(state, p, effect.gold);
    card.tradeTokens += effect.trade;
    note(state, `${p.name} кладёт жетоны торговли на «${def.name}». Их можно потратить до фестиваля`);
  }
  if (effect.type === "expedition") {
    for (let i = 0; i < effect.count; i++) {
      const id = state.decks.expedition.shift();
      if (id) p.expeditions.push(id);
    }
  }
  if (effect.type === "newWorld") {
    const good = choice?.newWorldGood;
    if (!good || !effect.goods.includes(good)) throw new Error("Выберите ресурс Нового Света");
    card.activated = true;
    card.goods = [...cardGoods(card), good];
    note(state, `${p.name} кладёт ${GOOD_NAME[good]} на «${def.name}». Жетон можно потратить до фестиваля`);
    return;
  }
  if (effect.type === "upgrade") {
    const steps = choice?.upgrade ?? [];
    if (steps.length > effect.count) throw new Error("Слишком много улучшений");
    for (const step of steps) {
      if (!effect.tiers.includes(step.tier)) throw new Error("Этот житель нельзя улучшить эффектом");
    }
    for (const step of resolveUpgrades(p, steps)) {
      upgradeOne(state, p, step.tier, step.from);
    }
  }
  if (effect.type === "extraAction") state.extraActions += 1;
  if (effect.type === "tuck") {
    const ids = choice?.tuck ?? [];
    if (ids.length > effect.count) throw new Error(`Можно убрать не больше ${effect.count} карт`);
    for (const id of ids) {
      const index = p.hand.indexOf(id);
      if (index < 0) throw new Error("Карты нет на руке");
      p.hand.splice(index, 1);
      state.decks[CARD_BY_ID[id].deck].push(id);
    }
  }
  card.activated = true;
  note(state, `${p.name} активирует «${def.name}»`);
}

function hire(state: GameState, p: PlayerState, tiers: Tier[], pay: PayChoice) {
  if (tiers.length < 1 || tiers.length > 3) throw new Error("Можно нанять от 1 до 3 жителей");
  applyPayment(state, p.seat, { goods: hireCostGoods(tiers), cubes: hireCostCubes(tiers), trade: 0, explore: 0, gold: 0 }, pay, false);
  for (const tier of tiers) gainCubes(state, p, { [tier]: 1 });
  note(state, `${p.name} нанимает жителей`);
}

function upgradeOne(state: GameState, p: PlayerState, tier: Tier, from: "home" | string) {
  const next = NEXT[tier];
  if (!next) throw new Error("Инвестора нельзя улучшить");
  if (state.supply.cubes[next] <= 0) throw new Error("В запасе нет жителей следующей ступени");
  if (from === "home") {
    if (p.home[tier] <= 0) throw new Error("Нет жителя для улучшения");
    p.home[tier] -= 1;
    p.home[next] += 1;
  } else if (from === "exhausted-slot") {
    if (p.exhausted[tier] <= 0) throw new Error("Нет жителя для улучшения");
    p.exhausted[tier] -= 1;
    p.exhausted[next] += 1;
  } else {
    const tile = tileOf(p, from);
    if (!tile || !p.cells.some((cell) => cell.tileUid === tile.uid)) throw new Error("Нет жителя для улучшения");
    const wp = tile.workplaces.find((w) => w.cube === tier);
    if (!wp) throw new Error("Нет жителя для улучшения");
    wp.cube = next;
  }
  state.supply.cubes[tier] += 1;
  state.supply.cubes[next] -= 1;
}

function workplacePicks(p: PlayerState, steps: UpgradeStep[]) {
  const used = new Map<string, Set<number>>();
  return steps.flatMap((step) => {
    if (!step.from || step.from === "home" || step.from === "exhausted-slot") return [];
    const tile = tileOf(p, step.from);
    if (!tile) return [];
    const taken = used.get(tile.uid) ?? new Set<number>();
    const index = tile.workplaces.findIndex((place, placeIndex) => place.cube === step.tier && !taken.has(placeIndex));
    if (index < 0) return [];
    taken.add(index);
    used.set(tile.uid, taken);
    return [{ tileUid: step.from, index }];
  });
}

function resolveUpgrades(p: PlayerState, steps: UpgradeStep[]) {
  const plan = planUpgrades(p, steps.map((step) => step.tier), workplacePicks(p, steps), p.isBot);
  if (plan.status === "impossible") throw new Error(plan.error);
  if (plan.status === "need-workplace") throw new Error("Укажите жителя на рабочем месте");
  return plan.steps;
}

function upgradeNeed(steps: { tier: Tier }[]): { goods: GoodId[]; cubes: Partial<Record<Tier, number>> } {
  const goods: GoodId[] = [];
  const cubeCosts: Array<Partial<Record<Tier, number>> | undefined> = [];
  for (const step of steps) {
    const next = NEXT[step.tier];
    if (!next) continue;
    const key = `${step.tier}>${next}`;
    goods.push(...(UPGRADE_COST[key] ?? []));
    cubeCosts.push(UPGRADE_CUBE_COST[key]);
  }
  return { goods, cubes: mergeCubes(cubeCosts) };
}

function upgrade(state: GameState, p: PlayerState, steps: UpgradeStep[], pay: PayChoice) {
  if (steps.length < 1 || steps.length > 3) throw new Error("Можно сделать от 1 до 3 улучшений");
  if (steps.some((step) => !NEXT[step.tier])) throw new Error("Инвестора нельзя улучшить");
  const need = upgradeNeed(steps);
  applyPayment(state, p.seat, { goods: need.goods, cubes: need.cubes, trade: 0, explore: 0, gold: 0 }, pay, false);
  for (const step of resolveUpgrades(p, steps)) {
    upgradeOne(state, p, step.tier, step.from);
  }
  note(state, `${p.name} улучшает жителей`);
}

function cellOf(p: PlayerState, cellId: string): Cell {
  const cell = p.cells.find((c) => c.id === cellId);
  if (!cell) throw new Error("Нет такой клетки");
  return cell;
}

function removeBuilt(state: GameState, p: PlayerState, removeUid?: string) {
  if (!removeUid) return;
  const tile = tileOf(p, removeUid);
  if (!tile || tile.printed) throw new Error("Можно снять только построенный жетон");
  for (const wp of tile.workplaces) {
    if (wp.cube) {
      p.exhausted[wp.cube] += 1;
      wp.cube = null;
    }
  }
  p.tiles = p.tiles.filter((t) => t.uid !== removeUid);
  for (const cell of p.cells) if (cell.tileUid === removeUid) cell.tileUid = null;
  if (tile.kind === "industry") state.supply.industries[tile.defId] += 1;
  if (tile.kind === "shipyard") state.supply.shipyards[tile.defId] += 1;
  if (tile.kind === "ship") {
    state.supply.ships[tile.defId] += 1;
    returnShipTokens(state, tile);
  }
}

function returnShipTokens(state: GameState, ship: PlacedTile) {
  if (ship.shipKind === "trade") state.supply.trade += ship.tokens ?? 0;
  if (ship.shipKind === "explore") state.supply.explore += ship.tokens ?? 0;
}

function placeOver(state: GameState, p: PlayerState, cell: Cell, tile: PlacedTile) {
  if (cell.tileUid) {
    const old = tileOf(p, cell.tileUid);
    if (old && !old.printed) {
      for (const wp of old.workplaces) if (wp.cube) p.exhausted[wp.cube] += 1;
      p.tiles = p.tiles.filter((t) => t.uid !== old.uid);
      if (old.kind === "industry") state.supply.industries[old.defId] += 1;
      if (old.kind === "shipyard") state.supply.shipyards[old.defId] += 1;
      if (old.kind === "ship") {
        state.supply.ships[old.defId] += 1;
        returnShipTokens(state, old);
      }
    } else if (old?.printed) {
      for (const wp of old.workplaces) if (wp.cube) {
        p.exhausted[wp.cube] += 1;
        wp.cube = null;
      }
      cell.coveredPrinted = true;
    }
  }
  p.tiles.push(tile);
  cell.tileUid = tile.uid;
}

function hasIndustry(p: PlayerState, industryId: string): boolean {
  return placedTiles(p).some((t) => t.kind === "industry" && t.defId === industryId);
}

function expandIndustry(state: GameState, p: PlayerState, action: Extract<GameAction, { type: "expandIndustry" }>) {
  removeBuilt(state, p, action.removeUid);
  const def = INDUSTRY_BY_ID[action.industryId];
  if (!def || def.printed) throw new Error("Нет такой промышленности");
  if ((state.supply.industries[def.id] ?? 0) <= 0) throw new Error("Этот жетон закончился");
  if (hasIndustry(p, def.id)) throw new Error("Такая промышленность уже есть");
  if (action.construction && !state.constructionRule) throw new Error("Правило «Стройка» выключено");
  const cell = cellOf(p, action.cellId);
  if (cell.kind === "sea") throw new Error("Промышленность ставится на сушу");
  applyPayment(state, p.seat, { goods: def.cost, cubes: def.costCubes ?? {}, trade: 0, explore: 0, gold: 0 }, action.pay, false);
  state.supply.industries[def.id] -= 1;
  const tile = industryTile(state, def.id, false);
  if (action.construction) tile.underConstruction = true;
  placeOver(state, p, cell, tile);
  note(state, `${p.name} строит ${def.name}${action.construction ? " и кладёт жетон «Стройка»" : ""}`);
}

function expandShipyard(state: GameState, p: PlayerState, action: Extract<GameAction, { type: "expandShipyard" }>) {
  removeBuilt(state, p, action.removeUid);
  const def = SHIPYARD_BY_ID[action.shipyardId];
  if (!def) throw new Error("Нет такой верфи");
  if ((state.supply.shipyards[def.id] ?? 0) <= 0) throw new Error("Верфи закончились");
  const cell = cellOf(p, action.cellId);
  if (cell.kind !== "coast") throw new Error("Верфь ставится на побережье");
  applyPayment(state, p.seat, { goods: def.cost, cubes: def.costCubes ?? {}, trade: 0, explore: 0, gold: 0 }, action.pay, false);
  state.supply.shipyards[def.id] -= 1;
  placeOver(state, p, cell, shipyardTile(state, def.id));
  note(state, `${p.name} строит ${def.name}`);
}

function expandShips(state: GameState, p: PlayerState, action: Extract<GameAction, { type: "expandShips" }>) {
  removeBuilt(state, p, action.removeUid);
  const yards = placedTiles(p).filter((t) => t.kind === "shipyard").map((t) => t.strength ?? 0).sort((a, b) => b - a);
  if (action.ships.length < 1 || action.ships.length > yards.length) throw new Error("Не хватает верфей");
  const strengths = action.ships.map((s) => {
    const def = SHIP_BY_ID[s.shipId];
    if (!def) throw new Error("Нет такого корабля");
    return def.strength;
  }).sort((a, b) => b - a);
  strengths.forEach((strength, index) => {
    if (strength > yards[index]) throw new Error("Верфь не может построить этот корабль");
  });
  const goods: string[] = [];
  const cubeCosts: Array<Partial<Record<Tier, number>> | undefined> = [];
  if (new Set(action.ships.map((ship) => ship.cellId)).size !== action.ships.length) {
    throw new Error("Каждому кораблю нужна своя клетка");
  }
  for (const ship of action.ships) {
    const def = SHIP_BY_ID[ship.shipId];
    if (!def) throw new Error("Нет такого корабля");
    if ((state.supply.ships[def.id] ?? 0) <= 0) throw new Error("Такие корабли закончились");
    const cell = cellOf(p, ship.cellId);
    if (cell.kind !== "sea" || cell.tileUid) throw new Error("Корабль ставится на свободное море");
    goods.push(...def.cost);
    cubeCosts.push(def.costCubes);
  }
  applyPayment(state, p.seat, { goods, cubes: mergeCubes(cubeCosts), trade: 0, explore: 0, gold: 0 }, action.pay, false);
  for (const ship of action.ships) {
    const def = SHIP_BY_ID[ship.shipId];
    if (!def) throw new Error("Нет такого корабля");
    state.supply.ships[def.id] -= 1;
    if (def.kind === "trade") state.supply.trade -= def.strength;
    else state.supply.explore -= def.strength;
    const cell = cellOf(p, ship.cellId);
    placeOver(state, p, cell, shipTile(state, def.id, true));
  }
  note(state, `${p.name} строит корабли`);
}

function exploreCost(count: number): number {
  return count + 1;
}

function addOldWorldCells(state: GameState, p: PlayerState) {
  const n = p.oldWorld.length;
  for (let i = 0; i < 2; i++) p.cells.push({ id: `o${n}-sea-${i}`, kind: "sea", tileUid: null, coveredPrinted: false });
  for (let i = 0; i < 2; i++) p.cells.push({ id: `o${n}-coast-${i}`, kind: "coast", tileUid: null, coveredPrinted: false });
  for (let i = 0; i < 2; i++) p.cells.push({ id: `o${n}-land-${i}`, kind: "land", tileUid: null, coveredPrinted: false });
  void state;
}

function printOnOldWorld(p: PlayerState, cellId: string, tile: PlacedTile) {
  const cell = cellOf(p, cellId);
  p.tiles.push(tile);
  cell.tileUid = tile.uid;
}

function openOldWorld(state: GameState, p: PlayerState, pay: PayChoice, place?: { industryCell?: string; shipCell?: string; upgrade?: UpgradeStep[] }) {
  if (p.oldWorld.length >= 4) throw new Error("Больше четырёх островов Старого Света нельзя");
  if (state.oldWorldDeck.length === 0) throw new Error("Острова закончились");
  applyPayment(state, p.seat, { goods: [], cubes: {}, trade: 0, explore: exploreCost(p.oldWorld.length), gold: 0 }, pay, false);
  const id = state.oldWorldDeck.shift()!;
  p.oldWorld.push(id);
  addOldWorldCells(state, p);
  const island = p.oldWorld.length;
  const bonus = OLD_WORLD_BY_ID[id].bonus;
  if (bonus.type === "tokens") {
    p.bonusTrade += bonus.trade ?? 0;
    p.bonusExplore += bonus.explore ?? 0;
  }
  if (bonus.type === "gold") gainGold(state, p, bonus.amount);
  if (bonus.type === "expedition") {
    for (let i = 0; i < bonus.count; i++) {
      const card = state.decks.expedition.shift();
      if (card) p.expeditions.push(card);
    }
  }
  if (bonus.type === "cubes") gainCubes(state, p, bonus.cubes);
  if (bonus.type === "industry") {
    printOnOldWorld(p, `o${island}-land-0`, industryTile(state, bonus.industryId, true));
  }
  if (bonus.type === "shipyard") {
    printOnOldWorld(p, `o${island}-coast-0`, shipyardTile(state, bonus.shipyardId, true));
  }
  if (bonus.type === "ship") {
    const def = SHIP_BY_ID[bonus.shipId];
    if (def.kind === "trade") state.supply.trade -= def.strength;
    else state.supply.explore -= def.strength;
    printOnOldWorld(p, `o${island}-sea-0`, shipTile(state, bonus.shipId, false));
  }
  if (bonus.type === "upgrade") {
    for (const step of resolveUpgrades(p, place?.upgrade ?? [])) upgradeOne(state, p, step.tier, step.from);
  }
  note(state, `${p.name} открывает ${OLD_WORLD_BY_ID[id].name}`);
}

function openNewWorld(state: GameState, p: PlayerState, pay: PayChoice) {
  if (p.newWorld.length >= 4) throw new Error("Больше четырёх островов Нового Света нельзя");
  if (state.newWorldDeck.length === 0) throw new Error("Острова закончились");
  applyPayment(state, p.seat, { goods: [], cubes: {}, trade: 0, explore: exploreCost(p.newWorld.length), gold: 0 }, pay, false);
  const id = state.newWorldDeck.shift()!;
  p.newWorld.push(id);
  for (let i = 0; i < 3; i++) drawCard(state, p, "newWorld");
  note(state, `${p.name} открывает ${NEW_WORLD_BY_ID[id].name}`);
}

function takeExpedition(state: GameState, p: PlayerState) {
  applyPayment(state, p.seat, { goods: [], cubes: {}, trade: 0, explore: 2, gold: 0 }, {}, false);
  for (let i = 0; i < 3; i++) {
    const id = state.decks.expedition.shift();
    if (id) p.expeditions.push(id);
  }
  note(state, `${p.name} отправляет экспедицию`);
}

function applyObjective(state: GameState, p: PlayerState, objectiveId: string, cardUid?: string, pay: PayChoice = {}) {
  if (!state.objectives.includes(objectiveId)) throw new Error("Этого задания нет в партии");
  const def = OBJECTIVE_BY_ID[objectiveId];
  if (!def) throw new Error("Этого задания нет в партии");
  if (!def.effect) throw new Error("Это задание не даёт действия");
  if (state.usedObjectives.includes(objectiveId)) throw new Error("Уже использовано в этот ход");
  if (def.kind.type === "extraAction") {
    applyPayment(state, p.seat, { goods: [], cubes: {}, trade: 0, explore: 3, gold: 3 }, {}, false);
    state.extraActions += 1;
  } else if (def.kind.type === "investorGold") {
    applyPayment(state, p.seat, { goods: [], cubes: { investor: 1 }, trade: 0, explore: 0, gold: 0 }, pay, false);
    gainGold(state, p, 5);
  } else if (def.kind.type === "tuck") {
    if (!cardUid || !p.hand.includes(cardUid)) throw new Error("Выберите карту");
    applyPayment(state, p.seat, { goods: [], cubes: {}, trade: 0, explore: 2, gold: 0 }, {}, false);
    p.hand.splice(p.hand.indexOf(cardUid), 1);
    state.decks[CARD_BY_ID[cardUid].deck].push(cardUid);
  } else {
    throw new Error("Этот эффект постоянный");
  }
  state.usedObjectives.push(objectiveId);
  note(state, `${p.name} использует задание «${def.name}»`);
}

function metric(p: PlayerState, metricName: string): number {
  if (metricName === "cubes") return cubeTotal(p);
  if (metricName === "engineers") return cubeTotal(p, "engineer");
  if (metricName === "investors") return cubeTotal(p, "investor");
  if (metricName === "tradeTokens") return placedTiles(p).filter((t) => t.shipKind === "trade").reduce((s, t) => s + (t.strength ?? 0), 0);
  if (metricName === "expeditions") return p.expeditions.length;
  return 0;
}

export function expeditionFillNeed(ids: string[]): Record<Tier, number> {
  const need = zero();
  for (const id of ids) {
    const card = EXPEDITION_BY_ID[id];
    if (!card) continue;
    need[card.animalTier] += 1;
    need[card.artifactTier] += 1;
  }
  return need;
}

function majorityMetricLabel(metricName: string): string {
  if (metricName === "engineers") return "инженеры";
  if (metricName === "investors") return "инвесторы";
  if (metricName === "expeditions") return "экспедиции";
  if (metricName === "tradeTokens") return "торговый флот";
  return "население";
}

function cardParts(p: PlayerState): ScorePart[] {
  return p.played.map((card) => {
    const def = CARD_BY_ID[card.defId];
    const points = def?.points ?? 0;
    return {
      key: card.uid,
      label: def?.name ?? card.defId,
      detail: `${points} ПО`,
      points,
    };
  });
}

function expeditionPickKey(pick: ExpeditionPick): string {
  return `${pick.index}:${pick.half}`;
}

function expeditionBonus(state: GameState, half: ExpeditionHalf): number {
  if (half === "animal") return hasObjectiveKind(state, "zoo") ? 1 : 0;
  return hasObjectiveKind(state, "museum") ? 1 : 0;
}

function expeditionHalfInfo(p: PlayerState, pick: ExpeditionPick) {
  const card = EXPEDITION_BY_ID[p.expeditions[pick.index] ?? ""];
  if (!card) return null;
  if (pick.half === "animal") {
    return { card, label: card.animal, tier: card.animalTier, points: card.animalPoints };
  }
  return { card, label: card.artifact, tier: card.artifactTier, points: card.artifactPoints };
}

function greedyExpeditionPicks(p: PlayerState): ExpeditionPick[] {
  const pool = zero();
  for (const tier of TIERS) pool[tier] = cubeTotal(p, tier);
  const picks: ExpeditionPick[] = [];
  p.expeditions.forEach((id, index) => {
    const card = EXPEDITION_BY_ID[id];
    if (!card) return;
    if (pool[card.animalTier] > 0) {
      pool[card.animalTier] -= 1;
      picks.push({ index, half: "animal" });
    }
    if (pool[card.artifactTier] > 0) {
      pool[card.artifactTier] -= 1;
      picks.push({ index, half: "artifact" });
    }
  });
  return picks;
}

export function bestExpeditionPicks(state: GameState, p: PlayerState): ExpeditionPick[] {
  const picks: ExpeditionPick[] = [];
  for (const tier of TIERS) {
    const slots: { pick: ExpeditionPick; value: number }[] = [];
    p.expeditions.forEach((id, index) => {
      const card = EXPEDITION_BY_ID[id];
      if (!card) return;
      if (card.animalTier === tier) {
        slots.push({
          pick: { index, half: "animal" },
          value: card.animalPoints + expeditionBonus(state, "animal"),
        });
      }
      if (card.artifactTier === tier) {
        slots.push({
          pick: { index, half: "artifact" },
          value: card.artifactPoints + expeditionBonus(state, "artifact"),
        });
      }
    });
    slots.sort((a, b) => b.value - a.value || a.pick.index - b.pick.index || a.pick.half.localeCompare(b.pick.half));
    const take = Math.min(cubeTotal(p, tier), slots.length);
    for (let i = 0; i < take; i++) picks.push(slots[i].pick);
  }
  picks.sort((a, b) => a.index - b.index || a.half.localeCompare(b.half));
  return picks;
}

function assignmentPicks(state: GameState, p: PlayerState): ExpeditionPick[] {
  const stored = state.expeditionPicks?.[p.seat];
  if (Array.isArray(stored)) return stored;
  if (state.phase === "finished") return greedyExpeditionPicks(p);
  return bestExpeditionPicks(state, p);
}

export function validateExpeditionPicks(state: GameState, p: PlayerState, raw: ExpeditionPick[]): ExpeditionPick[] {
  if (!Array.isArray(raw)) throw new Error("Выберите пункты карт экспедиций");
  const seen = new Set<string>();
  const used = zero();
  const picks: ExpeditionPick[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") throw new Error("Некорректный выбор экспедиции");
    const index = Number(item.index);
    const half = item.half;
    if (!Number.isInteger(index) || index < 0 || index >= p.expeditions.length) throw new Error("Нет такой карты экспедиции");
    if (half !== "animal" && half !== "artifact") throw new Error("Нужно выбрать животное или артефакт");
    const pick = { index, half };
    const key = expeditionPickKey(pick);
    if (seen.has(key)) throw new Error("Этот пункт экспедиции уже выбран");
    const info = expeditionHalfInfo(p, pick);
    if (!info) throw new Error("Карта экспедиции недоступна");
    used[info.tier] += 1;
    if (used[info.tier] > cubeTotal(p, info.tier)) {
      throw new Error(`Не хватает жителей: ${TIER_LABEL[info.tier]}`);
    }
    seen.add(key);
    picks.push(pick);
  }
  picks.sort((a, b) => a.index - b.index || a.half.localeCompare(b.half));
  return picks;
}

function expeditionParts(state: GameState, p: PlayerState): ScorePart[] {
  const zoo = expeditionBonus(state, "animal");
  const museum = expeditionBonus(state, "artifact");
  const chosen = new Set(assignmentPicks(state, p).map(expeditionPickKey));
  const pool = zero();
  for (const tier of TIERS) pool[tier] = cubeTotal(p, tier);
  const parts: ScorePart[] = [];
  p.expeditions.forEach((id, index) => {
    const card = EXPEDITION_BY_ID[id];
    if (!card) return;
    for (const half of ["animal", "artifact"] as ExpeditionHalf[]) {
      const info = expeditionHalfInfo(p, { index, half });
      if (!info) continue;
      const selected = chosen.has(`${index}:${half}`);
      const ready = selected && pool[info.tier] > 0;
      if (ready) pool[info.tier] -= 1;
      const bonus = half === "animal" ? zoo : museum;
      const bonusLabel = half === "animal" ? "зоопарк" : "музей";
      parts.push({
        key: `${id}-${index}-${half}`,
        label: info.label,
        detail: ready
          ? `${TIER_LABEL[info.tier]}: ${info.points}${bonus ? ` + ${bonusLabel} ${bonus}` : ""}`
          : selected
            ? `нет свободного жителя: ${TIER_LABEL[info.tier]}`
            : "не активировано",
        points: ready ? info.points + bonus : 0,
      });
    }
  });
  return parts;
}

function objectiveParts(state: GameState, p: PlayerState): ScorePart[] {
  const parts: ScorePart[] = [];
  for (const id of state.objectives) {
    const def = OBJECTIVE_BY_ID[id];
    const kind = def?.kind;
    if (!def || !kind) continue;
    if (kind.type === "industryPoints") {
      const built = kind.industryIds.filter((industryId) => hasIndustry(p, industryId));
      const names = built.map((industryId) => INDUSTRY_BY_ID[industryId]?.name ?? industryId);
      parts.push({
        key: id,
        label: def.name,
        detail: built.length ? `${names.join(", ")} × ${kind.points}` : "нет подходящих производств",
        points: built.length * kind.points,
      });
    }
    if (kind.type === "fewOldWorld") {
      const scored = p.oldWorld.length <= 1;
      parts.push({
        key: id,
        label: def.name,
        detail: `островов Старого Света: ${p.oldWorld.length}${scored ? "" : ", нужно не больше одного"}`,
        points: scored ? kind.points : 0,
      });
    }
    if (kind.type === "newWorldPoints") {
      parts.push({
        key: id,
        label: def.name,
        detail: `${p.newWorld.length} × ${kind.points}`,
        points: kind.points * p.newWorld.length,
      });
    }
    if (kind.type === "handPenalty") {
      parts.push({
        key: id,
        label: def.name,
        detail: `${p.hand.length} карт на руке × −${kind.points}`,
        points: -kind.points * p.hand.length,
      });
    }
    if (kind.type === "majority") {
      const values = state.players.map((other) => metric(other, kind.metric)).sort((a, b) => b - a);
      const mine = metric(p, kind.metric);
      const best = values[0];
      const second = values.find((v) => v < best) ?? -1;
      let points = 0;
      let place = "без места";
      if (mine === best && best > 0) {
        points += kind.first;
        place = "первое место";
      } else if (mine === second && second > 0) {
        points += kind.second;
        place = "второе место";
      }
      const tiedBest = state.players.filter((other) => metric(other, kind.metric) === best).length;
      if (tiedBest > 1 && mine === best) {
        points += kind.second;
        place = "ничья за первое, плюс очки второго места";
      }
      parts.push({
        key: id,
        label: def.name,
        detail: `${majorityMetricLabel(kind.metric)}: ${mine}. ${place}`,
        points,
      });
    }
    if (kind.type === "zoo" || kind.type === "museum") {
      parts.push({
        key: id,
        label: def.name,
        detail: kind.type === "zoo"
          ? "каждое засчитанное животное даёт ещё 1 очко в экспедициях"
          : "каждый засчитанный артефакт даёт ещё 1 очко в экспедициях",
        points: 0,
      });
    }
  }
  return parts;
}

function sumParts(parts: ScorePart[]): number {
  return parts.reduce((sum, part) => sum + part.points, 0);
}

export function buildScores(state: GameState): ScoreLine[] {
  const scores: ScoreLine[] = state.players.map((p) => {
    const cardsList = cardParts(p);
    const expeditionList = expeditionParts(state, p);
    const objectiveList = objectiveParts(state, p);
    const cards = sumParts(cardsList);
    const expeditions = sumParts(expeditionList);
    const gold = Math.floor(p.gold / 3);
    const fireworks = p.fireworks ? 7 : 0;
    const objectives = sumParts(objectiveList);
    return {
      seat: p.seat,
      name: p.name,
      cards,
      expeditions,
      gold,
      fireworks,
      objectives,
      total: cards + expeditions + gold + fireworks + objectives,
      buildings: builtTileCount(p),
      hand: p.hand.length,
      goldLeft: p.gold,
      cardParts: cardsList,
      expeditionParts: expeditionList,
      objectiveParts: objectiveList,
    };
  });
  scores.sort((a, b) => b.total - a.total || b.buildings - a.buildings || a.hand - b.hand);
  return scores;
}

function commitExpeditionPicks(state: GameState, p: PlayerState, picks: ExpeditionPick[]) {
  ensureScoring(state);
  state.expeditionPicks[p.seat] = picks;
  state.scoringReady[p.seat] = true;
}

function beginScoring(state: GameState) {
  ensureScoring(state);
  state.phase = "scoring";
  state.turnStartedAt = null;
  state.waitingSince = Date.now();
  state.scores = null;
  state.winnerSeats = [];
  state.expeditionPicks = state.players.map(() => null);
  state.scoringReady = state.players.map(() => false);
  note(state, "Игроки выбирают, какие пункты экспедиций активировать");
  for (const p of state.players) {
    if (p.isBot) commitExpeditionPicks(state, p, bestExpeditionPicks(state, p));
    else if (p.expeditions.length === 0) commitExpeditionPicks(state, p, []);
  }
  if (state.scoringReady.every(Boolean)) finishGame(state);
}

function scoreExpeditions(state: GameState, seat: number, picks: ExpeditionPick[]) {
  if (state.phase !== "scoring") throw new Error("Сейчас нельзя выбирать экспедиции");
  const p = state.players[seat];
  if (!p) throw new Error("Игрок не найден");
  const next = validateExpeditionPicks(state, p, picks);
  const already = !!state.scoringReady[seat];
  commitExpeditionPicks(state, p, next);
  note(state, already ? `${p.name} меняет выбор экспедиций` : `${p.name} выбирает пункты экспедиций`);
  if (state.scoringReady.every(Boolean)) finishGame(state);
}

function finishGame(state: GameState) {
  const scores = buildScores(state);
  const top = scores[0];
  state.scores = scores;
  state.winnerSeats = scores.filter((s) => s.total === top.total && s.buildings === top.buildings && s.hand === top.hand).map((s) => s.seat);
  state.phase = "finished";
  state.turnStartedAt = null;
  note(state, "Партия окончена");
}

export function viewFor(state: GameState, seat: number | null) {
  ensureSocial(state);
  const copy = structuredClone(state);
  copy.seed = 0;
  if (copy.phase === "lobby") return copy;
  ensureScoring(copy);
  copy.decks = {
    basic: copy.decks.basic.map(() => "x"),
    advanced: copy.decks.advanced.map(() => "x"),
    newWorld: copy.decks.newWorld.map(() => "x"),
    expedition: copy.decks.expedition.map(() => "x"),
  };
  copy.oldWorldDeck = copy.oldWorldDeck.map(() => "x");
  copy.newWorldDeck = copy.newWorldDeck.map(() => "x");
  const historyLength = state.turnHistory?.length ?? 0;
  copy.turnHistory = [];
  copy.canUndo = seat !== null && seat === state.current && state.phase === "playing" && historyLength > 0;
  for (const p of copy.players) {
    if (seat === null || p.seat !== seat) {
      p.hand = p.hand.map((id) => hideHandCard(id));
      if (copy.phase !== "finished") p.expeditions = p.expeditions.map(() => "hidden");
      if (copy.phase === "scoring") copy.expeditionPicks[p.seat] = null;
    }
  }
  if (copy.phase === "finished") {
    copy.scores = buildScores(copy);
    const top = copy.scores[0];
    if (top) {
      copy.winnerSeats = copy.scores
        .filter((line) => line.total === top.total && line.buildings === top.buildings && line.hand === top.hand)
        .map((line) => line.seat);
    }
  }
  return copy;
}
