import { CARD_BY_ID, OLD_WORLD_BY_ID } from "./data";
import { applyAction, createLobby, cubeTotal, ensureHomeIsland, fillSeat, planPayment, startGame } from "./engine";
import { runBots } from "./bot";
import type { GameState } from "./types";

function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
}

function fresh(seed: number): GameState {
  const lobby = createLobby(2, "Хост", seed);
  fillSeat(lobby, 1, "Гость", false);
  startGame(lobby);
  return lobby;
}

function throws(fn: () => void, message: string) {
  try {
    fn();
  } catch {
    return;
  }
  throw new Error(message);
}

const lobby = fresh(7);
assert(lobby.phase === "playing", "игра должна начаться");
assert(lobby.players[0].hand.length === 9, "стартовая рука 9 карт");
assert(lobby.players[0].home.farmer === 4, "4 фермера");

const timberPlan = planPayment(lobby, 0, { goods: ["timber"], cubes: {}, trade: 0, explore: 0, gold: 0 });
assert(timberPlan.ok, "древесину можно произвести");
assert(lobby.players[0].cells.length === 20, "домашний остров: 10 суши, 5 берега и 5 моря");
assert(lobby.players[0].tiles.filter((tile) => tile.kind === "industry" && tile.printed).length === 10, "на старте 10 печатных производств");
assert(lobby.players[0].tiles.some((tile) => tile.kind === "shipyard" && tile.defId === "yard1" && tile.printed), "стартовая верфь силы 1");
assert(lobby.players[0].cells.filter((cell) => cell.kind === "sea" && cell.tileUid).length === 3, "на старте три корабля");

const stale = fresh(21);
const oldPlayer = stale.players[0];
oldPlayer.cells = [
  { id: "h-land-0", kind: "land", tileUid: "old-timber", coveredPrinted: false },
  { id: "h-land-1", kind: "land", tileUid: "old-bread", coveredPrinted: false },
  { id: "h-coast-0", kind: "coast", tileUid: "old-yard", coveredPrinted: false },
  { id: "h-sea-0", kind: "sea", tileUid: "old-trade", coveredPrinted: false },
];
oldPlayer.tiles = [
  { uid: "old-timber", defId: "print_timber", kind: "industry", printed: true, workplaces: [{ need: "farmer", cube: "farmer" }, { need: "farmer", cube: null }] },
  { uid: "old-bread", defId: "bread", kind: "industry", printed: false, workplaces: [{ need: "worker", cube: null }, { need: "worker", cube: null }] },
  { uid: "old-yard", defId: "yard1", kind: "shipyard", printed: false, workplaces: [], strength: 1 },
  { uid: "old-trade", defId: "trade1", kind: "ship", printed: true, workplaces: [], shipKind: "trade", tokens: 2, strength: 1 },
];
oldPlayer.home.farmer = 3;
assert(ensureHomeIsland(stale), "старый домашний остров перестраивается");
assert(oldPlayer.cells.filter((cell) => cell.id.startsWith("h-")).length === 20, "после перестройки снова 20 домашних клеток");
assert(oldPlayer.tiles.filter((tile) => tile.printed && tile.kind === "industry").length === 10, "печатные производства возвращаются");
assert(oldPlayer.tiles.some((tile) => tile.defId === "bread" && !tile.printed), "построенный хлеб остаётся");
assert(oldPlayer.tiles.some((tile) => tile.defId === "yard1" && !tile.printed), "построенная верфь остаётся");
assert(oldPlayer.tiles.some((tile) => tile.uid === "old-trade" && tile.tokens === 2), "стартовый корабль сохраняет жетоны");
assert(oldPlayer.home.farmer === 4, "жители с прежних печатных построек возвращаются домой");
assert(!ensureHomeIsland(stale), "повторная перестройка не нужна");

const grainPlan = planPayment(lobby, 0, { goods: ["grain"], cubes: {}, trade: 0, explore: 0, gold: 0 });
assert(grainPlan.ok, "зерно можно произвести на стартовой ферме");

const expeditionPlan = planPayment(lobby, 0, { goods: [], cubes: {}, trade: 0, explore: 0, expedition: 1, gold: 0 });
assert(expeditionPlan.ok, "жетон экспедиции можно оплатить жетоном исследования");

throws(
  () => applyAction(lobby, 0, { type: "expandIndustry", industryId: "bread", cellId: "h-coast-1", pay: { manual: true, produce: [] } }),
  "ручная оплата без назначения не проходит",
);
const grainTile = lobby.players[0].tiles.find((tile) => tile.defId === "print_grain")!;
const coalTile = lobby.players[0].tiles.find((tile) => tile.defId === "print_coal")!;
const built = applyAction(lobby, 0, { type: "expandIndustry", industryId: "bread", cellId: "h-coast-1", pay: { manual: true, produce: [grainTile.uid, coalTile.uid] } });
assert(built.players[0].tiles.find((tile) => tile.uid === grainTile.uid)?.workplaces.some((place) => place.cube === "farmer"), "зерно произведено назначенным фермером");
assert(built.players[0].tiles.find((tile) => tile.uid === coalTile.uid)?.workplaces.some((place) => place.cube === "artisan"), "уголь произведён назначенным ремесленником");
assert(built.players[0].tiles.some((t) => t.defId === "bread"), "хлеб построен");
assert(built.current === 0 && built.acted, "строительство оставляет ход открытым");
const undone = applyAction(built, 0, { type: "undo" });
assert(!undone.players[0].tiles.some((t) => t.defId === "bread"), "отмена возвращает хлеб");
assert(undone.players[0].home.farmer === 4, "отмена возвращает назначенных рабочих");
const rebuilt = applyAction(undone, 0, { type: "expandIndustry", industryId: "bread", cellId: "h-coast-1", pay: { manual: true, produce: [grainTile.uid, coalTile.uid] } });
const ended = applyAction(rebuilt, 0, { type: "endTurn" });
assert(ended.current === 1, "ход заканчивается кнопкой");
throws(() => applyAction(ended, 0, { type: "undo" }), "после конца хода отмена недоступна");

let ships = fresh(9);
ships = applyAction(ships, 0, { type: "expandShips", ships: [{ shipId: "trade1", cellId: "h-sea-3" }], pay: {} });
assert(ships.players[0].tiles.some((tile) => tile.defId === "trade1" && tile.kind === "ship" && tile.printed === false), "корабль построен на стартовой верфи");

throws(
  () => applyAction(fresh(8), 0, { type: "expandShips", ships: [{ shipId: "trade2", cellId: "h-sea-3" }], pay: {} }),
  "стартовая верфь не строит корабль силы 2",
);

let twoShips = fresh(10);
throws(
  () => applyAction(twoShips, 0, {
    type: "expandShips",
    ships: [
      { shipId: "trade1", cellId: "h-sea-3" },
      { shipId: "trade1", cellId: "h-sea-4" },
    ],
    pay: {},
  }),
  "кораблей не больше числа верфей",
);
twoShips = applyAction(twoShips, 0, { type: "expandShipyard", shipyardId: "yard1", cellId: "h-coast-1", pay: {} });
twoShips = applyAction(twoShips, 0, { type: "endTurn" });
twoShips = applyAction(twoShips, 1, { type: "festival" });
twoShips = applyAction(twoShips, 1, { type: "endTurn" });
twoShips = applyAction(twoShips, 0, {
  type: "expandShips",
  ships: [
    { shipId: "trade1", cellId: "h-sea-3" },
    { shipId: "trade1", cellId: "h-sea-4" },
  ],
  pay: {},
});
assert(twoShips.players[0].tiles.filter((tile) => tile.kind === "ship" && !tile.printed).length === 2, "две верфи строят два корабля");

const play = fresh(12);
const cardUid = play.players[0].hand[0];
play.players[0].freeGoods = [...CARD_BY_ID[cardUid].costGoods];
const afterPlay = applyAction(play, 0, { type: "play", cardUid, pay: {} });
assert(afterPlay.players[0].played.length === 1, "карта населения сыграна");
assert(!afterPlay.players[0].hand.includes(cardUid), "сыгранная карта ушла с руки");

const swap = fresh(13);
const three = swap.players[0].hand.slice(0, 3);
const afterSwap = applyAction(swap, 0, { type: "swap", cardUids: three });
assert(afterSwap.players[0].hand.length === 9, "обмен сохраняет размер руки");
throws(() => applyAction(fresh(14), 0, { type: "swap", cardUids: fresh(14).players[0].hand.slice(0, 4) }), "менять можно не больше 3 карт");

const hired = applyAction(fresh(15), 0, { type: "hire", tiers: ["farmer", "farmer"], pay: {} });
assert(cubeTotal(hired.players[0], "farmer") === 6, "за действие можно купить несколько рабочих");
throws(() => applyAction(fresh(16), 0, { type: "hire", tiers: ["farmer", "farmer", "farmer", "farmer"], pay: {} }), "купить можно не больше 3 рабочих");

const upgraded = applyAction(fresh(17), 0, { type: "upgrade", steps: [{ tier: "farmer", from: "home" }, { tier: "farmer", from: "home" }], pay: {} });
assert(upgraded.players[0].home.farmer === 2 && upgraded.players[0].home.worker === 5, "за действие можно улучшить несколько рабочих");
throws(
  () => applyAction(fresh(18), 0, {
    type: "upgrade",
    steps: [
      { tier: "farmer", from: "home" },
      { tier: "farmer", from: "home" },
      { tier: "farmer", from: "home" },
      { tier: "farmer", from: "home" },
    ],
    pay: {},
  }),
  "улучшить можно не больше 3 рабочих",
);

function openOldWorldIsland(islandId: string): GameState {
  const state = fresh(19);
  state.oldWorldDeck = [islandId, ...state.oldWorldDeck.filter((id) => id !== islandId)];
  return applyAction(state, 0, { type: "oldWorld", pay: {} });
}

const oldWorld = applyAction(fresh(19), 0, { type: "oldWorld", pay: {} });
assert(oldWorld.players[0].oldWorld.length === 1, "первая экспедиция в Старый Свет открывает остров");
assert(oldWorld.players[0].cells.length > 20, "Старый Свет добавляет клетки");
assert(oldWorld.players[0].cells.filter((cell) => cell.id.startsWith("o1-")).length === 6, "остров Старого Света даёт 6 клеток");

const printedCoal = openOldWorldIsland("ow3");
{
  const player = printedCoal.players[0];
  const cell = player.cells.find((item) => item.id === "o1-land-0");
  const tile = player.tiles.find((item) => item.uid === cell?.tileUid);
  assert(OLD_WORLD_BY_ID.ow3.bonus.type === "industry", "остров угля даёт производство");
  assert(tile?.printed && tile.defId === "coal", "уголь Старого Света пропечатан на острове");
  assert(tile?.workplaces.every((wp) => wp.need === "worker"), "печатный уголь Старого Света для синих рабочих");
  assert(!player.cells.some((item) => item.id.startsWith("h-") && item.tileUid === tile?.uid), "печатный уголь не ставится на домашний остров");
}

const printedYard = openOldWorldIsland("ow2");
{
  const player = printedYard.players[0];
  const cell = player.cells.find((item) => item.id === "o1-coast-0");
  const tile = player.tiles.find((item) => item.uid === cell?.tileUid);
  assert(tile?.printed && tile.defId === "yard1", "верфь Старого Света пропечатана на острове");
}

const printedShip = openOldWorldIsland("ow4");
{
  const player = printedShip.players[0];
  const cell = player.cells.find((item) => item.id === "o1-sea-0");
  const tile = player.tiles.find((item) => item.uid === cell?.tileUid);
  assert(tile?.printed && tile.defId === "trade1", "корабль Старого Света пропечатан на острове");
  assert((tile?.tokens ?? 0) === 1, "печатный торговый корабль сразу даёт жетон торговли");
}

const newWorld = applyAction(fresh(20), 0, { type: "newWorld" });
assert(newWorld.players[0].newWorld.length === 1, "первая экспедиция в Новый Свет открывает остров");
assert(newWorld.players[0].hand.length === 12, "Новый Свет даёт 3 карты");

let secondOld = fresh(21);
secondOld = applyAction(secondOld, 0, { type: "oldWorld", pay: {} });
secondOld = applyAction(secondOld, 0, { type: "endTurn" });
secondOld = applyAction(secondOld, 1, { type: "festival" });
secondOld = applyAction(secondOld, 1, { type: "endTurn" });
throws(() => applyAction(secondOld, 0, { type: "oldWorld", pay: {} }), "вторая экспедиция в Старый Свет стоит на 1 жетон больше");

const cards = fresh(23);
const exploreShip = cards.players[0].tiles.find((tile) => tile.shipKind === "explore");
assert(exploreShip, "стартовый исследовательский корабль на месте");
exploreShip!.tokens = 2;
const afterCards = applyAction(cards, 0, { type: "expedition" });
assert(afterCards.players[0].expeditions.length === 3, "за 2 жетона берутся 3 карты экспедиций");

const festivalState = fresh(22);
festivalState.players[0].home.farmer -= 1;
festivalState.players[0].exhausted.farmer += 1;
const afterFestival = applyAction(festivalState, 0, { type: "festival" });
assert(afterFestival.players[0].exhausted.farmer === 0 && afterFestival.players[0].home.farmer === 4, "фестиваль возвращает жителей");
assert(afterFestival.current === 0 && afterFestival.acted, "фестиваль ждёт конца хода");
throws(() => applyAction(afterFestival, 0, { type: "festival" }), "второе основное действие без конца хода нельзя");

const bots = createLobby(3, "Хост", 11);
startGame(bots);
bots.players.forEach((p) => {
  p.isBot = true;
});
const after = runBots(bots, 30);
assert(after.turn > bots.turn, "боты делают ходы");
assert(after.players.every((p) => p.hand.length + p.played.length >= 9), "карты не пропадают");
console.log("ok", after.turn, after.players.map((p) => `${p.played.length}/${p.hand.length}`).join(" "));
