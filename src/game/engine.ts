import {
  CARD_BY_ID,
  CARDS,
  CUBE_SUPPLY,
  DECK_FOR_TIER,
  EMPTY_DECK_GOLD,
  EXPEDITION_BY_ID,
  EXPEDITIONS,
  GOOD_NAME,
  HIRE_COST,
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
} from "./data";
import type {
  Cell,
  DeckId,
  EffectChoice,
  GameAction,
  GameState,
  GoodId,
  PayChoice,
  PlacedTile,
  ObjectiveKind,
  PlayerState,
  ScoreLine,
  Tier,
} from "./types";
import { TIER_LABEL, TIERS } from "./types";

const NEXT: Record<Tier, Tier | null> = {
  farmer: "worker",
  worker: "artisan",
  artisan: "engineer",
  engineer: "investor",
  investor: null,
};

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
    if (homeIslandCurrent(player)) continue;
    repairHomeIsland(state, player);
    changed = true;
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

export function createLobby(playerCount: number, hostName: string, seed = Date.now()): GameState {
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
    usedObjectives: [],
    removedTileThisExpand: false,
    endTriggeredBy: null,
    finalRound: false,
    turnsLeftInRound: 0,
    log: [`Комната создана. Мест: ${count}.`],
    winnerSeats: [],
    scores: null,
  };
  return state;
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

export function startGame(state: GameState) {
  if (state.phase !== "lobby") throw new Error("Партия уже началась");
  for (const seat of state.seats) {
    if (!seat.filled) {
      seat.filled = true;
      seat.isBot = true;
      seat.name = `Бот ${seat.seat + 1}`;
    }
  }
  state.supply = emptySupply();
  state.decks.basic = shuffle(state, CARDS.filter((c) => c.deck === "basic").map((c) => c.id));
  state.decks.advanced = shuffle(state, CARDS.filter((c) => c.deck === "advanced").map((c) => c.id));
  state.decks.newWorld = shuffle(state, CARDS.filter((c) => c.deck === "newWorld").map((c) => c.id));
  state.decks.expedition = shuffle(state, EXPEDITIONS.map((c) => c.id));
  state.oldWorldDeck = shuffle(state, OLD_WORLD.map((c) => c.id));
  state.newWorldDeck = shuffle(state, NEW_WORLD.map((c) => c.id));
  state.objectives = shuffle(state, OBJECTIVES.map((c) => c.id)).slice(0, 5);
  state.players = state.seats.map((seat) => makePlayer(state, seat.seat, seat.name, seat.isBot));
  state.players.forEach((player, index) => {
    player.gold = index;
    state.supply.gold -= index;
    for (let i = 0; i < 7; i++) drawCard(state, player, "basic");
    for (let i = 0; i < 2; i++) drawCard(state, player, "advanced");
  });
  state.phase = "playing";
  state.current = 0;
  state.startSeat = 0;
  state.turn = 1;
  beginTurn(state);
  note(state, "Партия началась");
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

function beginTurn(state: GameState) {
  state.acted = false;
  state.extraActions = 0;
  state.traded = [];
  state.usedObjectives = [];
  state.removedTileThisExpand = false;
  state.turnHistory = [];
  state.canUndo = false;
}

export function canTakeMainAction(state: GameState): boolean {
  return !state.acted || state.extraActions > 0;
}

function requireMainAction(state: GameState) {
  if (!canTakeMainAction(state)) throw new Error("Сначала закончите ход");
}

function rememberTurn(state: GameState) {
  const snap = structuredClone(state);
  snap.turnHistory = [];
  snap.canUndo = false;
  state.turnHistory = [...(state.turnHistory ?? []), snap];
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
      if (tile.kind !== "industry") continue;
      const def = INDUSTRY_BY_ID[tile.defId];
      if (def.output === good) found.push({ seat: other.seat, tier: def.worker, cost: TRADE_COST[def.worker] });
    }
  }
  return found.sort((a, b) => a.cost - b.cost);
}

function ownNewWorld(p: PlayerState, good: GoodId): boolean {
  return p.newWorld.some((id) => NEW_WORLD_BY_ID[id].goods.includes(good));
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

export function actionNeed(state: GameState, action: GameAction): Need | null {
  if (action.type === "play") {
    const def = CARD_BY_ID[action.cardUid];
    if (!def) return null;
    return { goods: def.costGoods, cubes: def.costCubes, trade: def.costTrade ?? 0, explore: def.costExplore ?? 0, expedition: def.costExpedition ?? 0, gold: 0 };
  }
  if (action.type === "hire") {
    return { goods: action.tiers.flatMap((tier) => HIRE_COST[tier]), cubes: {}, trade: 0, explore: 0, gold: 0 };
  }
  if (action.type === "upgrade") {
    const goods: GoodId[] = [];
    for (const step of action.steps) {
      const next = NEXT[step.tier];
      if (next) goods.push(...(UPGRADE_COST[`${step.tier}>${next}`] ?? []));
    }
    return { goods, cubes: {}, trade: 0, explore: 0, gold: 0 };
  }
  if (action.type === "expandIndustry") {
    return { goods: INDUSTRY_BY_ID[action.industryId]?.cost ?? [], cubes: {}, trade: 0, explore: 0, gold: 0 };
  }
  if (action.type === "expandShipyard") {
    return { goods: SHIPYARD_BY_ID[action.shipyardId]?.cost ?? [], cubes: {}, trade: 0, explore: 0, gold: 0 };
  }
  if (action.type === "expandShips") {
    return { goods: action.ships.flatMap((ship) => SHIP_BY_ID[ship.shipId]?.cost ?? []), cubes: {}, trade: 0, explore: 0, gold: 0 };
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
  for (const recall of choice.recalls ?? []) recallOne(state, p, recall.tier, recall.from);

  const goods = countGoods(need.goods);
  void planning;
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
      spendFlexibleTrade(state, p, cost);
      state.traded.push(good);
      gainGold(state, player(state, trade.fromSeat), 1);
      left -= 1;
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

function endTurn(state: GameState) {
  const p = player(state);
  for (const card of p.played) {
    if (card.sameTurnOnly && !card.activated) card.activated = true;
  }
  if (state.endTriggeredBy !== null) {
    state.turnsLeftInRound -= 1;
    if (state.turnsLeftInRound <= 0) {
      if (!state.finalRound) {
        state.finalRound = true;
        state.turnsLeftInRound = state.players.length;
        note(state, "Последний раунд");
      } else {
        finishGame(state);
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
  note(state, `${p.name} разыгрывает последнюю карту и получает фейерверк`);
}

export function applyAction(state: GameState, seat: number, action: GameAction): GameState {
  const next = structuredClone(state);
  next.turnHistory = next.turnHistory ?? [];
  requireTurn(next, seat);
  if (action.type === "undo") {
    const previous = next.turnHistory.pop();
    if (!previous) throw new Error("Нечего отменять");
    previous.turnHistory = next.turnHistory;
    previous.canUndo = previous.turnHistory.length > 0;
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
      playCard(next, p, action.cardUid, action.pay);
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
    if (state.decks[def.deck].length === 0) throw new Error("Колода пуста, обмен невозможен");
    p.hand.splice(index, 1);
    state.decks[def.deck].push(id);
    drawCard(state, p, def.deck);
  }
  note(state, `${p.name} меняет карты`);
}

function playCard(state: GameState, p: PlayerState, cardUid: string, pay: PayChoice) {
  const index = p.hand.indexOf(cardUid);
  if (index < 0) throw new Error("Карты нет на руке");
  const def = CARD_BY_ID[cardUid];
  applyPayment(state, p.seat, {
    goods: def.costGoods,
    cubes: def.costCubes,
    trade: def.costTrade ?? 0,
    explore: def.costExplore ?? 0,
    expedition: def.costExpedition ?? 0,
    gold: 0,
  }, pay, false);
  p.hand.splice(index, 1);
  p.played.push({
    uid: uid(state, "c"),
    defId: def.id,
    activated: false,
    tradeTokens: 0,
    exploreTokens: 0,
    sameTurnOnly: def.effect.type === "extraAction" || def.effect.type === "tuck",
  });
  note(state, `${p.name} разыгрывает «${def.name}»`);
  triggerEnd(state, p);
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
  }
  if (effect.type === "gold") gainGold(state, p, effect.amount);
  if (effect.type === "goldTrade") {
    gainGold(state, p, effect.gold);
    card.tradeTokens += effect.trade;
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
    note(state, `${p.name} получает ${GOOD_NAME[good]} до конца оплаты следующего действия`);
    card.activated = true;
    p.freeGoods.push(good);
    note(state, `${p.name} получает ${GOOD_NAME[good]}`);
    return;
  }
  if (effect.type === "upgrade") {
    const steps = choice?.upgrade ?? [];
    if (steps.length > effect.count) throw new Error("Слишком много улучшений");
    for (const step of steps) {
      if (!effect.tiers.includes(step.tier)) throw new Error("Этот житель нельзя улучшить эффектом");
      upgradeOne(state, p, step.tier, step.from);
    }
  }
  if (effect.type === "extraAction") state.extraActions += 1;
  if (effect.type === "tuck") {
    const ids = choice?.tuck ?? [];
    if (ids.length > effect.count) throw new Error("Можно убрать не больше двух карт");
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
  applyPayment(state, p.seat, { goods: tiers.flatMap((tier) => HIRE_COST[tier]), cubes: {}, trade: 0, explore: 0, gold: 0 }, pay, false);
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
    const wp = tile?.workplaces.find((w) => w.cube === tier);
    if (!wp) throw new Error("Нет жителя для улучшения");
    wp.cube = next;
  }
  state.supply.cubes[tier] += 1;
  state.supply.cubes[next] -= 1;
}

function upgrade(state: GameState, p: PlayerState, steps: { tier: Tier; from: "home" | string }[], pay: PayChoice) {
  if (steps.length < 1 || steps.length > 3) throw new Error("Можно сделать от 1 до 3 улучшений");
  const goods: GoodId[] = [];
  for (const step of steps) {
    const next = NEXT[step.tier];
    if (!next) throw new Error("Инвестора нельзя улучшить");
    goods.push(...(UPGRADE_COST[`${step.tier}>${next}`] ?? []));
  }
  applyPayment(state, p.seat, { goods, cubes: {}, trade: 0, explore: 0, gold: 0 }, pay, false);
  for (const step of steps) {
    const next = NEXT[step.tier];
    if (!next) throw new Error("Инвестора нельзя улучшить");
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
  if (tile.kind === "ship") state.supply.ships[tile.defId] += 1;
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
        state.supply.trade += old.shipKind === "trade" ? old.tokens ?? 0 : 0;
        state.supply.explore += old.shipKind === "explore" ? old.tokens ?? 0 : 0;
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
  const cell = cellOf(p, action.cellId);
  if (cell.kind === "sea") throw new Error("Промышленность ставится на сушу");
  applyPayment(state, p.seat, { goods: def.cost, cubes: {}, trade: 0, explore: 0, gold: 0 }, action.pay, false);
  state.supply.industries[def.id] -= 1;
  placeOver(state, p, cell, industryTile(state, def.id, false));
  note(state, `${p.name} строит ${def.name}`);
}

function expandShipyard(state: GameState, p: PlayerState, action: Extract<GameAction, { type: "expandShipyard" }>) {
  removeBuilt(state, p, action.removeUid);
  const def = SHIPYARD_BY_ID[action.shipyardId];
  if (!def) throw new Error("Нет такой верфи");
  if ((state.supply.shipyards[def.id] ?? 0) <= 0) throw new Error("Верфи закончились");
  const cell = cellOf(p, action.cellId);
  if (cell.kind !== "coast") throw new Error("Верфь ставится на побережье");
  applyPayment(state, p.seat, { goods: def.cost, cubes: {}, trade: 0, explore: 0, gold: 0 }, action.pay, false);
  state.supply.shipyards[def.id] -= 1;
  placeOver(state, p, cell, shipyardTile(state, def.id));
  note(state, `${p.name} строит ${def.name}`);
}

function expandShips(state: GameState, p: PlayerState, action: Extract<GameAction, { type: "expandShips" }>) {
  removeBuilt(state, p, action.removeUid);
  const yards = placedTiles(p).filter((t) => t.kind === "shipyard").map((t) => t.strength ?? 0).sort((a, b) => b - a);
  if (action.ships.length < 1 || action.ships.length > yards.length) throw new Error("Не хватает верфей");
  const strengths = action.ships.map((s) => SHIP_BY_ID[s.shipId].strength).sort((a, b) => b - a);
  strengths.forEach((strength, index) => {
    if (strength > yards[index]) throw new Error("Верфь не может построить этот корабль");
  });
  const goods: string[] = [];
  for (const ship of action.ships) {
    const def = SHIP_BY_ID[ship.shipId];
    if ((state.supply.ships[def.id] ?? 0) <= 0) throw new Error("Такие корабли закончились");
    const cell = cellOf(p, ship.cellId);
    if (cell.kind !== "sea" || cell.tileUid) throw new Error("Корабль ставится на свободное море");
    goods.push(...def.cost);
  }
  applyPayment(state, p.seat, { goods, cubes: {}, trade: 0, explore: 0, gold: 0 }, action.pay, false);
  for (const ship of action.ships) {
    const def = SHIP_BY_ID[ship.shipId];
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

function openOldWorld(state: GameState, p: PlayerState, pay: PayChoice, place?: { industryCell?: string; shipCell?: string; upgrade?: { tier: Tier; from: "home" | string }[] }) {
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
    for (const step of place?.upgrade ?? []) upgradeOne(state, p, step.tier, step.from);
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

function expeditionScore(state: GameState, p: PlayerState): number {
  const zoo = hasObjectiveKind(state, "zoo") ? 1 : 0;
  const museum = hasObjectiveKind(state, "museum") ? 1 : 0;
  const pool = zero();
  for (const tier of TIERS) pool[tier] = cubeTotal(p, tier);
  let score = 0;
  for (const id of p.expeditions) {
    const card = EXPEDITION_BY_ID[id];
    if (pool[card.animalTier] > 0) {
      pool[card.animalTier] -= 1;
      score += card.animalPoints + zoo;
    }
    if (pool[card.artifactTier] > 0) {
      pool[card.artifactTier] -= 1;
      score += card.artifactPoints + museum;
    }
  }
  return score;
}

function objectiveScore(state: GameState, p: PlayerState): number {
  let score = 0;
  for (const id of state.objectives) {
    const kind = OBJECTIVE_BY_ID[id]?.kind;
    if (!kind) continue;
    if (kind.type === "industryPoints") {
      for (const industryId of kind.industryIds) {
        if (hasIndustry(p, industryId)) score += kind.points;
      }
    }
    if (kind.type === "fewOldWorld" && p.oldWorld.length <= 1) score += kind.points;
    if (kind.type === "newWorldPoints") score += kind.points * p.newWorld.length;
    if (kind.type === "handPenalty") score -= kind.points * p.hand.length;
    if (kind.type === "majority") {
      const values = state.players.map((other) => metric(other, kind.metric)).sort((a, b) => b - a);
      const mine = metric(p, kind.metric);
      const best = values[0];
      const second = values.find((v) => v < best) ?? -1;
      if (mine === best && best > 0) score += kind.first;
      else if (mine === second && second > 0) score += kind.second;
      const tiedBest = state.players.filter((other) => metric(other, kind.metric) === best).length;
      if (tiedBest > 1 && mine === best) score += kind.second;
    }
  }
  return score;
}

function finishGame(state: GameState) {
  const scores: ScoreLine[] = state.players.map((p) => {
    const cards = p.played.reduce((s, c) => s + (CARD_BY_ID[c.defId]?.points ?? 0), 0);
    const expeditions = expeditionScore(state, p);
    const gold = Math.floor(p.gold / 3);
    const fireworks = p.fireworks ? 7 : 0;
    const objectives = objectiveScore(state, p);
    const buildings = p.tiles.length;
    return {
      seat: p.seat,
      name: p.name,
      cards,
      expeditions,
      gold,
      fireworks,
      objectives,
      total: cards + expeditions + gold + fireworks + objectives,
      buildings,
      hand: p.hand.length,
    };
  });
  scores.sort((a, b) => b.total - a.total || b.buildings - a.buildings || a.hand - b.hand);
  const top = scores[0];
  state.scores = scores;
  state.winnerSeats = scores.filter((s) => s.total === top.total && s.buildings === top.buildings && s.hand === top.hand).map((s) => s.seat);
  state.phase = "finished";
  note(state, "Партия окончена");
}

export function viewFor(state: GameState, seat: number | null) {
  const copy = structuredClone(state);
  if (copy.phase === "lobby") return copy;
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
      p.hand = p.hand.map(() => "hidden");
      if (copy.phase !== "finished") p.expeditions = p.expeditions.map(() => "hidden");
    }
  }
  return copy;
}
