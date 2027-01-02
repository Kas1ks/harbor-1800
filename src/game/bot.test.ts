import { chooseBotAction, runBots, withConstruction } from "./bot";
import { CARD_BY_ID, INDUSTRIES, PRINTED } from "./data";
import { applyAction, createLobby, fillSeat, startGame } from "./engine";
import type { GameState, PlayerState } from "./types";
import { assert, finish } from "./assert";

function fresh(seed: number): GameState {
  const lobby = createLobby(2, "Хост", seed);
  fillSeat(lobby, 1, "Гость", false);
  startGame(lobby, 0);
  return lobby;
}

function playerOf(state: GameState): PlayerState {
  return state.players[state.current];
}

function fillCoast(player: PlayerState) {
  for (const cell of player.cells) {
    if (cell.kind === "coast" && !cell.tileUid) {
      const uid = `fill-${cell.id}`;
      player.tiles.push({
        uid,
        defId: "print_timber",
        kind: "industry",
        printed: true,
        workplaces: [{ need: "farmer", cube: null }],
      });
      cell.tileUid = uid;
    }
  }
}

const tuckState = fresh(41);
{
  const player = playerOf(tuckState);
  player.played.push({
    uid: "tuck-card",
    defId: "a0",
    activated: false,
    tradeTokens: 0,
    exploreTokens: 0,
  });
  player.hand = ["a15", "b0", "b2"];
  const action = chooseBotAction(tuckState);
  assert(action.type === "activate" && action.cardUid === "tuck-card", "бот сначала активирует карту");
  assert(action.type === "activate" && action.choice?.tuck?.includes("b0") && action.choice.tuck.includes("b2"), "бот убирает слабые карты");
  assert(action.type === "activate" && !action.choice?.tuck?.includes("a15"), "бот оставляет дорогую карту");
}

const playTuckState = fresh(45);
{
  const player = playerOf(playTuckState);
  player.hand = ["a0", "a15", "b0", "b2"];
  player.freeGoods = [...(CARD_BY_ID.a0?.costGoods ?? [])];
  const action = chooseBotAction(playTuckState);
  assert(action.type === "play" && action.cardUid === "a0", "бот разыгрывает карту сброса");
  assert(action.type === "play" && action.choice?.tuck?.includes("b0") === true && action.choice.tuck.includes("b2"), "бот сбрасывает слабые карты вместе с розыгрышем");
  assert(action.type === "play" && !action.choice?.tuck?.includes("a15"), "бот не сбрасывает дорогую карту при розыгрыше");
}

const newWorldState = fresh(42);
{
  const player = playerOf(newWorldState);
  player.played.push({
    uid: "colony-card",
    defId: "a3",
    activated: false,
    tradeTokens: 0,
    exploreTokens: 0,
  });
  player.hand = ["b4"];
  const action = chooseBotAction(newWorldState);
  assert(action.type === "activate" && action.choice?.newWorldGood === "cotton", "бот берёт хлопок под хлопковую ткань");
}

const swapState = fresh(43);
{
  const player = playerOf(swapState);
  player.hand = ["a0", "b2"];
  player.home.farmer = 12;
  player.home.artisan = 12;
  player.home.worker = 8;
  for (const id of Object.keys(swapState.supply.industries)) swapState.supply.industries[id] = 0;
  for (const id of Object.keys(swapState.supply.ships)) swapState.supply.ships[id] = 0;
  for (const id of Object.keys(swapState.supply.shipyards)) swapState.supply.shipyards[id] = 0;
  for (const tile of player.tiles) if (tile.shipKind === "explore") tile.tokens = 0;
  const action = chooseBotAction(swapState);
  assert(action.type === "swap" && action.cardUids[0] === "b2", "бот меняет самую слабую карту");
}

const explorePlay = fresh(44);
{
  const player = playerOf(explorePlay);
  player.hand = ["b0", "a0"];
  const exploreShip = player.tiles.find((tile) => tile.shipKind === "explore");
  if (exploreShip) exploreShip.tokens = 2;
  const action = chooseBotAction(explorePlay);
  assert(!(action.type === "play" && action.cardUid === "b0"), "бот не тратит исследование на пирата, если нужен остров");
}

const exploreShipState = fresh(45);
{
  const player = playerOf(exploreShipState);
  player.hand = ["a0"];
  player.freeGoods = ["sails", "timber", "weapons"];
  for (const id of Object.keys(exploreShipState.supply.industries)) exploreShipState.supply.industries[id] = 0;
  const action = chooseBotAction(exploreShipState);
  assert(action.type === "expandShips" && action.ships[0]?.shipId.startsWith("explore"), "бот строит исследовательский корабль");
}

const upgradeState = fresh(46);
{
  const player = playerOf(upgradeState);
  player.hand = ["a0"];
  player.home.artisan = 0;
  player.exhausted.artisan = 0;
  player.freeGoods = ["coal", "goods"];
  for (const tile of player.tiles) {
    if (tile.shipKind === "explore") tile.tokens = 0;
  }
  for (const id of Object.keys(upgradeState.supply.industries)) upgradeState.supply.industries[id] = 0;
  for (const id of Object.keys(upgradeState.supply.ships)) upgradeState.supply.ships[id] = 0;
  for (const id of Object.keys(upgradeState.supply.shipyards)) upgradeState.supply.shipyards[id] = 0;
  const exploreShip = player.tiles.find((tile) => tile.shipKind === "explore");
  if (exploreShip) exploreShip.tokens = 0;
  const action = chooseBotAction(upgradeState);
  assert(action.type === "upgrade" && action.steps[0]?.tier === "worker", "бот улучшает рабочего в ремесленника");
}

const workplaceBotUpgrade = fresh(48);
{
  const player = playerOf(workplaceBotUpgrade);
  player.hand = ["a0"];
  player.home.worker = 0;
  player.exhausted.worker = 0;
  player.home.artisan = 0;
  player.exhausted.artisan = 0;
  player.freeGoods = ["coal", "goods"];
  const timber = player.tiles.find((tile) => tile.defId === "print_timber");
  assert(timber, "для улучшения с работы нужна лесопилка");
  timber!.workplaces[0].cube = "worker";
  timber!.workplaces[1].cube = "worker";
  const grain = player.tiles.find((tile) => tile.defId === "print_grain");
  if (grain) grain.workplaces[0].cube = "worker";
  for (const id of Object.keys(workplaceBotUpgrade.supply.industries)) workplaceBotUpgrade.supply.industries[id] = 0;
  for (const id of Object.keys(workplaceBotUpgrade.supply.ships)) workplaceBotUpgrade.supply.ships[id] = 0;
  for (const id of Object.keys(workplaceBotUpgrade.supply.shipyards)) workplaceBotUpgrade.supply.shipyards[id] = 0;
  const exploreShip = player.tiles.find((tile) => tile.shipKind === "explore");
  if (exploreShip) exploreShip.tokens = 0;
  const action = chooseBotAction(workplaceBotUpgrade);
  assert(
    action.type === "upgrade" && action.steps[0]?.tier === "worker",
    "бот улучшает рабочего, который уже стоит на работе",
  );
}

const coverState = fresh(47);
{
  const player = playerOf(coverState);
  player.hand = ["b2"];
  player.freeGoods = ["grain", "coal"];
  fillCoast(player);
  const action = chooseBotAction(coverState);
  assert(action.type === "expandIndustry" && action.industryId === "bread", "бот строит нужное производство");
  const cell = player.cells.find((item) => item.id === (action.type === "expandIndustry" ? action.cellId : ""));
  assert(!!cell?.tileUid, "при полной суше бот ставит жетон поверх слабой клетки");
}

const bots = createLobby(3, "Хост", 11);
fillSeat(bots, 1, "Бот 1", true);
fillSeat(bots, 2, "Бот 2", true);
startGame(bots);
bots.players.forEach((p) => {
  p.isBot = true;
});
const after = runBots(bots, 40);
assert(after.turn > bots.turn, "улучшенные боты делают ходы");
assert(after.players.every((p) => p.hand.length + p.played.length >= 9), "карты не пропадают");

const extraState = fresh(51);
{
  extraState.objectives = ["extra", "zoo", "museum", "rush", "people"];
  extraState.players[0].gold = 3;
  extraState.supply.gold = Math.max(0, extraState.supply.gold);
  extraState.players[0].hand = ["b2"];
  extraState.players[0].freeGoods = ["bread", "soap"];
  const exploreShip = extraState.players[0].tiles.find((tile) => tile.shipKind === "explore");
  if (exploreShip) exploreShip.tokens = 3;
  const action = chooseBotAction(extraState);
  assert(action.type === "objective" && action.objectiveId === "extra", "бот берёт дополнительное действие с задания");
}

const editorState = fresh(52);
{
  editorState.objectives = ["editor", "zoo", "museum", "people", "fleet"];
  editorState.players[0].hand = ["a15", "b0", "b2", "b5"];
  const exploreShip = editorState.players[0].tiles.find((tile) => tile.shipKind === "explore");
  if (exploreShip) exploreShip.tokens = 2;
  const action = chooseBotAction(editorState);
  assert(action.type === "objective" && action.objectiveId === "editor" && action.cardUid !== "a15", "бот убирает слабую карту заданием редактора");
}

const homeState = fresh(53);
{
  homeState.objectives = ["home", "zoo", "museum", "rush", "people"];
  homeState.players[0].oldWorld = ["ow1"];
  homeState.players[0].hand = ["a0"];
  const exploreShip = homeState.players[0].tiles.find((tile) => tile.shipKind === "explore");
  if (exploreShip) exploreShip.tokens = 3;
  for (const id of Object.keys(homeState.supply.industries)) homeState.supply.industries[id] = 0;
  const action = chooseBotAction(homeState);
  assert(action.type !== "oldWorld", "при задании родного берега бот не открывает второй остров Старого Света");
}

const replaceState = fresh(54);
{
  const player = playerOf(replaceState);
  player.hand = ["a0"];
  player.freeGoods = ["sails", "timber"];
  player.home.farmer = 12;
  player.home.worker = 8;
  player.home.artisan = 12;
  for (const cell of player.cells) {
    if (cell.kind === "sea" && !cell.tileUid) {
      const uid = `sea-${cell.id}`;
      player.tiles.push({
        uid,
        defId: "trade1",
        kind: "ship",
        printed: false,
        workplaces: [],
        shipKind: "trade",
        tokens: 1,
        strength: 1,
      });
      cell.tileUid = uid;
    }
  }
  for (const id of Object.keys(replaceState.supply.industries)) replaceState.supply.industries[id] = 0;
  for (const tile of player.tiles) if (tile.shipKind === "explore") tile.tokens = 0;
  const action = chooseBotAction(replaceState);
  assert(!(action.type === "expandShips" && action.ships[0]?.shipId === "trade1" && action.removeUid), "бот не меняет торговый корабль на такой же");
}

function lastShop(rule: boolean, rivalTrade: number) {
  const state = fresh(49);
  state.constructionRule = rule;
  const shop = INDUSTRIES.find((item) => !item.printed && !item.costCubes && item.cost.length > 0 && !PRINTED.some((printed) => printed.output === item.output))!;
  playerOf(state).freeGoods = [...shop.cost];
  const rival = state.players[1];
  rival.bonusTrade = rivalTrade;
  for (const tile of rival.tiles) if (tile.shipKind === "trade") tile.tokens = 0;
  return withConstruction(state, { type: "expandIndustry", industryId: shop.id, cellId: "h-coast-1", pay: {} });
}

const closing = lastShop(true, 9);
assert(closing.type === "expandIndustry" && closing.construction === true, "бот закрывает здание, если соперник мог бы купить");
const noBuyer = lastShop(true, 0);
assert(noBuyer.type === "expandIndustry" && !noBuyer.construction, "без покупателя бот жетон не кладёт");
const ruleOff = lastShop(false, 9);
assert(ruleOff.type === "expandIndustry" && !ruleOff.construction, "при выключенном правиле бот жетон не кладёт");

const played = applyAction(fresh(48), 0, { type: "festival" });
assert(played.acted, "контрольный ход движка проходит");

const hiddenA = fresh(70);
hiddenA.players[1].expeditions = ["e0", "e1"];
hiddenA.players[1].home.artisan = 3;
hiddenA.players[1].home.engineer = 3;
const hiddenActionA = chooseBotAction(hiddenA);
const hiddenB = structuredClone(hiddenA);
hiddenB.players[1].expeditions = ["e20", "e21"];
const hiddenActionB = chooseBotAction(hiddenB);
assert(JSON.stringify(hiddenActionA) === JSON.stringify(hiddenActionB), "бот не опирается на скрытые карты экспедиций соперника");

finish(`bot ${after.turn} ${after.players.map((p) => `${p.played.length}/${p.hand.length}`).join(" ")}`);
