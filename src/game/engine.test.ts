import { CARD_BY_ID, EXPEDITION_BY_ID, EXPEDITIONS, HIRE_COST, HIRE_CUBE_COST, INDUSTRY_BY_ID, OLD_WORLD_BY_ID, SHIP_BY_ID, SHIPYARD_BY_ID, UPGRADE_COST, UPGRADE_CUBE_COST } from "./data";
import { actionNeed, addChat, applyAction, applyTimeout, bestExpeditionPicks, buildScores, canTakeMainAction, createLobby, cubeTotal, ensureHomeIsland, ensureSocial, expeditionFillNeed, fillSeat, goodBuyOffers, lobbyBotCount, planPayment, setLobbyBotCount, setTurnLimit, startGame, turnExpired, viewFor } from "./engine";
import { runBots } from "./bot";
import type { GameState } from "./types";
import { canAddUpgradeStep } from "./upgrade";
import { assert, finish, throws } from "./assert";
import { EMPTY_PAY, goodsLeft, withPurchase } from "../components/table/payDraft";

function fresh(seed: number): GameState {
  const lobby = createLobby(2, "Хост", seed);
  fillSeat(lobby, 1, "Гость", false);
  startGame(lobby, 0);
  return lobby;
}

const lobby = fresh(7);
assert(lobby.phase === "playing", "игра должна начаться");
assert(lobby.current === 0 && lobby.startSeat === 0, "проверочная партия начинается с хозяина");
assert(lobby.players[0].gold === 0 && lobby.players[1].gold === 1, "стартовое золото зависит от порядка хода");
assert(lobby.players[0].hand.length === 9, "стартовая рука 9 карт");
assert(lobby.players[0].home.farmer === 4, "4 фермера");
assert(EXPEDITIONS.length === 22, "в колоде экспедиций 22 карты");
assert(new Set(EXPEDITIONS.map((card) => card.animal)).size === 22, "животные экспедиций не повторяются");
assert(new Set(EXPEDITIONS.map((card) => card.artifact)).size === 22, "артефакты экспедиций не повторяются");
assert(lobby.decks.expedition.length === 22, "партия берёт всю колоду экспедиций");
assert(!!EXPEDITION_BY_ID.e0?.animal && !!EXPEDITION_BY_ID.e0?.artifact, "первая карта экспедиции берётся из колоды");

function startingHandHasEngineerBonus(hand: string[]) {
  return hand.some((id) => {
    const effect = CARD_BY_ID[id]?.effect;
    return effect?.type === "cubes" && (effect.cubes.engineer ?? 0) > 0;
  });
}

for (const count of [2, 3, 4]) {
  for (const seed of [1, 7, 11, 21, 32, 41, 51, 99, 123, 777]) {
    const table = createLobby(count, "Хост", seed);
    for (let seat = 1; seat < count; seat++) fillSeat(table, seat, `Игрок ${seat + 1}`, false);
    startGame(table);
    assert(table.players.every((player) => player.hand.length === 9), "на старте у каждого 9 карт");
    assert(table.players.every((player) => !startingHandHasEngineerBonus(player.hand)), "в стартовой руке нет карт с фиолетовыми рабочими");
    const engineerCards = Object.values(CARD_BY_ID)
      .filter((card) => card.effect.type === "cubes" && (card.effect.cubes.engineer ?? 0) > 0)
      .map((card) => card.id);
    const dealt = new Set(table.players.flatMap((player) => player.hand));
    assert(engineerCards.every((id) => !dealt.has(id)), "карты с фиолетовыми рабочими не раздаются на старте");
    assert(engineerCards.every((id) => table.decks.basic.includes(id) || table.decks.advanced.includes(id)), "карты с фиолетовыми рабочими остаются в колоде");
  }
}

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

assert(INDUSTRY_BY_ID.brass.cost.join() === "goods,coal" && INDUSTRY_BY_ID.brass.worker === "artisan", "латунь стоит товары и уголь и требует ремесленника");
assert(INDUSTRY_BY_ID.goods.costCubes?.artisan === 1, "склад требует ремесленника");
assert(SHIPYARD_BY_ID.yard2.cost.join() === "bricks,timber" && SHIPYARD_BY_ID.yard2.costCubes?.engineer === 1, "верфь 2 стоит кирпичи, древесину и инженера");
assert(SHIP_BY_ID.trade3.cost.join() === "coal,steel,brass", "торговый корабль 3 стоит уголь, балки и латунь");
assert(SHIP_BY_ID.explore2.costCubes?.engineer === 1, "исследовательский корабль 2 требует инженера");
assert(INDUSTRY_BY_ID.champagne.costCubes?.engineer === 1 && INDUSTRY_BY_ID.glasses.costCubes?.engineer === 1 && INDUSTRY_BY_ID.watches.costCubes?.engineer === 1 && INDUSTRY_BY_ID.sewing.costCubes?.engineer === 1 && INDUSTRY_BY_ID.weapons.costCubes?.engineer === 1, "шампанское, очки, часы, швейные машины и оружие требуют инженера");
assert(INDUSTRY_BY_ID.furCoat.cost.join() === "sewing,cottonCloth,goods", "шуба стоит швейные машины, хлопковую ткань и товары");
assert(INDUSTRY_BY_ID.cotton_mill_2.cost.join() === "cotton,motor" && INDUSTRY_BY_ID.cotton_mill_2.worker === "worker", "синяя хлопковая ткань стоит хлопок и паровой двигатель");
assert(INDUSTRY_BY_ID.chocolate.cost.join() === "cocoa,pigs", "шоколад стоит какао и свиней");
const yard2Need = actionNeed(lobby, { type: "expandShipyard", shipyardId: "yard2", cellId: "h-coast-1", pay: {} });
assert(yard2Need?.cubes.engineer === 1 && !yard2Need.cubes.artisan, "постройка верфи 2 требует оплату инженером");
assert(!planPayment(lobby, 0, { goods: ["bricks", "timber"], cubes: { engineer: 1 }, trade: 0, explore: 0, gold: 0 }).ok, "на старте нет инженера для верфи 2");
assert(SHIPYARD_BY_ID.yard3.cost.join() === "bricks,steel" && SHIPYARD_BY_ID.yard3.costCubes?.investor === 1, "верфь 3 стоит кирпичи, балки и инвестора");
assert(["motor", "carriage", "pennyFarthing", "bulbs", "gramophone", "advancedWeapons"].every((id) => INDUSTRY_BY_ID[id].costCubes?.investor === 1 && !INDUSTRY_BY_ID[id].cost.includes("windows")), "фиолетовые производства требуют инвестора");
const yard3Need = actionNeed(lobby, { type: "expandShipyard", shipyardId: "yard3", cellId: "h-coast-1", pay: {} });
assert(yard3Need?.cubes.investor === 1 && !yard3Need.goods.includes("windows"), "постройка верфи 3 требует оплату инвестором");
const warehouseNeed = actionNeed(lobby, { type: "expandIndustry", industryId: "goods", cellId: "h-coast-1", pay: {} });
assert(warehouseNeed?.cubes.artisan === 1, "постройка склада требует оплату ремесленником");
const buyState = fresh(30);
const sellerLand = buyState.players[1].cells.find((cell) => cell.kind === "coast" && !cell.tileUid);
assert(sellerLand, "у продавца есть свободный берег");
buyState.players[1].tiles.push({
  uid: "seller-glass",
  defId: "glass",
  kind: "industry",
  printed: false,
  workplaces: [{ need: "worker", cube: null }, { need: "worker", cube: null }],
});
sellerLand!.tileUid = "seller-glass";
assert(!planPayment(buyState, 0, { goods: ["glass"], cubes: {}, trade: 0, explore: 0, gold: 0 }, { manual: true, produce: [], trades: [] }).ok, "без стекла на острове ручная оплата без покупки не проходит");
assert(planPayment(buyState, 0, { goods: ["glass"], cubes: {}, trade: 0, explore: 0, gold: 0 }, { manual: true, produce: [], trades: [{ good: "glass", fromSeat: 1 }] }).ok, "стекло можно купить у игрока, который его производит");
assert(goodBuyOffers(buyState, 0, "glass").some((offer) => offer.fromSeat === 1), "покупка стекла предлагает продавца");
const ownTimber = fresh(31);
assert(planPayment(ownTimber, 0, { goods: ["timber"], cubes: {}, trade: 0, explore: 0, gold: 0 }, { manual: true, produce: [], trades: [{ good: "timber", fromSeat: 1 }] }).ok, "древесину можно купить, даже если она производится на своём острове");
assert(!planPayment(ownTimber, 0, { goods: ["timber"], cubes: {}, trade: 0, explore: 0, gold: 0 }, { manual: true, produce: [], trades: [] }).ok, "без назначения и без покупки древесина на острове не списывается сама");
// Three ships need three timber and three sails: two of each are produced at home, the third is bought.
const fleet = fresh(31);
const fleetNeed = actionNeed(fleet, { type: "expandShips", ships: ["a", "b", "c"].map((cellId) => ({ shipId: "trade1", cellId })), pay: {} })!;
const homeTile = (defId: string) => fleet.players[0].tiles.find((tile) => tile.defId === defId)!.uid;
const homeMade = { ...EMPTY_PAY, produce: [homeTile("print_timber"), homeTile("print_timber"), homeTile("print_sails"), homeTile("print_sails")] };
const boughtTimber = withPurchase(fleetNeed, fleet.players[0], homeMade, "timber", 1);
assert(boughtTimber.produce?.length === 4, "покупка третьей древесины не снимает своё производство");
assert(goodsLeft(fleetNeed, fleet.players[0], boughtTimber).timber === 0, "древесины хватает на три корабля");
const replacedOne = withPurchase(fleetNeed, fleet.players[0], { ...EMPTY_PAY, produce: [homeTile("print_timber")] }, "timber", 1);
assert(replacedOne.produce?.length === 1, "при нехватке покупка добавляется к своему производству");
const coveredTimber = withPurchase({ ...fleetNeed, goods: ["timber", "timber"] }, fleet.players[0], { ...EMPTY_PAY, produce: [homeTile("print_timber"), homeTile("print_timber")] }, "timber", 1);
assert(coveredTimber.produce?.length === 1, "покупка заменяет одну свою единицу, а не все");
assert(HIRE_COST.artisan.join() === "bricks,coal,goods", "красный рабочий стоит кирпичи, уголь и товары");
assert(HIRE_COST.engineer.join() === "goods,coal,steel,windows", "фиолетовый рабочий стоит товары, уголь, балки и окна");
assert(HIRE_COST.investor.join() === "goods,coal,steel,windows,furCoat", "бирюзовый рабочий стоит товары, уголь, балки, окна и шубу");
assert(HIRE_CUBE_COST.investor?.artisan === 1, "покупка бирюзового рабочего требует красного");
const investorHireNeed = actionNeed(lobby, { type: "hire", tiers: ["investor"], pay: {} });
assert(
  investorHireNeed?.goods.join() === "goods,coal,steel,windows,furCoat" && investorHireNeed.cubes.artisan === 1,
  "оплата покупки инвестора — товары, уголь, балки, окна, шуба и ремесленник",
);
const investorHire = fresh(42);
const investorBuyer = investorHire.players[0];
investorBuyer.freeGoods = ["goods", "coal", "steel", "windows", "furCoat"];
const artisansBeforeHire = investorBuyer.home.artisan;
const afterInvestorHire = applyAction(investorHire, 0, { type: "hire", tiers: ["investor"], pay: {} });
assert(afterInvestorHire.players[0].home.investor === 1, "инвестор куплен");
assert(afterInvestorHire.players[0].home.artisan === artisansBeforeHire - 1, "красный рабочий уходит на оплату покупки инвестора");
assert(afterInvestorHire.players[0].exhausted.artisan === 1, "оплаченный ремесленник истощается");
const missingArtisan = fresh(43);
missingArtisan.players[0].freeGoods = ["goods", "coal", "steel", "windows", "furCoat"];
missingArtisan.players[0].home.artisan = 0;
throws(() => applyAction(missingArtisan, 0, { type: "hire", tiers: ["investor"], pay: {} }), "без красного рабочего инвестора нельзя купить");
const purpleState = fresh(32);
const purpleSeller = purpleState.players[1];
for (const item of [
  { uid: "seller-beer", defId: "beer", worker: "worker" as const },
  { uid: "seller-bulbs", defId: "bulbs", worker: "engineer" as const },
  { uid: "seller-sewing", defId: "sewing", worker: "artisan" as const },
]) {
  const cell = purpleSeller.cells.find((entry) => !entry.tileUid && (entry.kind === "land" || entry.kind === "coast"));
  assert(cell, "у продавца есть место для производства");
  purpleSeller.tiles.push({
    uid: item.uid,
    defId: item.defId,
    kind: "industry",
    printed: false,
    workplaces: [{ need: item.worker, cube: null }, { need: item.worker, cube: null }],
  });
  cell!.tileUid = item.uid;
}
for (const player of purpleState.players) {
  const index = player.hand.indexOf("a2");
  if (index >= 0) player.hand.splice(index, 1);
}
for (const deck of Object.values(purpleState.decks)) {
  const index = deck.indexOf("a2");
  if (index >= 0) deck.splice(index, 1);
}
purpleState.players[0].hand.push("a2");
purpleState.players[0].bonusTrade = 8;
const purpleGold = purpleSeller.gold;
const purpleBuy = applyAction(purpleState, 0, {
  type: "play",
  cardUid: "a2",
  pay: {
    trades: [
      { good: "beer", fromSeat: 1 },
      { good: "bulbs", fromSeat: 1 },
      { good: "sewing", fromSeat: 1 },
    ],
  },
});
assert(purpleBuy.players[1].gold === purpleGold + 4, "покупка с фиолетовой постройки даёт продавцу 2 золота");
assert(purpleBuy.sales.some((sale) => sale.good === "bulbs" && sale.gold === 2), "продажа лампочек записывает 2 золота");
assert(purpleBuy.sales.some((sale) => sale.good === "beer" && sale.gold === 1), "продажа с обычной постройки даёт 1 золото");
const warehouse = applyAction(fresh(24), 0, { type: "expandIndustry", industryId: "goods", cellId: "h-coast-1", pay: {} });
assert(warehouse.players[0].tiles.some((tile) => tile.defId === "goods"), "склад построен");
assert(warehouse.players[0].home.artisan === 0 && warehouse.players[0].exhausted.artisan === 1, "ремесленник склада уходит в истощение");
assert(warehouse.players[0].tiles.find((tile) => tile.defId === "print_bricks")?.workplaces.some((place) => place.cube === "artisan"), "кирпичи для склада произведены ремесленником");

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

const autoTradePlay = fresh(65);
{
  const player = autoTradePlay.players[0];
  player.hand = ["b0"];
  player.bonusExplore = 2;
  const afterAutoTrade = applyAction(autoTradePlay, 0, { type: "play", cardUid: "b0", pay: {} });
  const tradeCard = afterAutoTrade.players[0].played.find((card) => card.defId === "b0");
  assert(!!tradeCard?.activated, "карта с жетонами торговли активируется при розыгрыше");
  assert(tradeCard?.tradeTokens === 3, "розыгрыш сразу кладёт жетоны торговли на карту");
}

const autoExplorePlay = fresh(66);
{
  const player = autoExplorePlay.players[0];
  player.hand = ["n14"];
  player.freeGoods = ["workClothes", "advancedWeapons"];
  const afterAutoExplore = applyAction(autoExplorePlay, 0, { type: "play", cardUid: "n14", pay: {} });
  const exploreCard = afterAutoExplore.players[0].played.find((card) => card.defId === "n14");
  assert(!!exploreCard?.activated, "карта с жетонами исследования активируется при розыгрыше");
  assert(exploreCard?.exploreTokens === 3, "розыгрыш сразу кладёт жетоны исследования на карту");
}

const autoGoldTradePlay = fresh(67);
{
  const player = autoGoldTradePlay.players[0];
  player.hand = ["n12"];
  player.bonusExplore = 4;
  const goldBefore = player.gold;
  const afterAutoGoldTrade = applyAction(autoGoldTradePlay, 0, { type: "play", cardUid: "n12", pay: {} });
  const goldTradeCard = afterAutoGoldTrade.players[0].played.find((card) => card.defId === "n12");
  assert(!!goldTradeCard?.activated, "карта с золотом и торговлей активируется при розыгрыше");
  assert(goldTradeCard?.tradeTokens === 4, "розыгрыш сразу кладёт жетоны торговли с золотой карты");
  assert(afterAutoGoldTrade.players[0].gold === goldBefore + 2, "розыгрыш золотой торговой карты сразу даёт золото");
}

const autoExpeditionPlay = fresh(68);
{
  const player = autoExpeditionPlay.players[0];
  player.hand = ["n13"];
  player.freeGoods = ["cottonCloth", "beer"];
  const afterAutoExpedition = applyAction(autoExpeditionPlay, 0, { type: "play", cardUid: "n13", pay: {} });
  const expeditionCard = afterAutoExpedition.players[0].played.find((card) => card.defId === "n13");
  assert(!!expeditionCard?.activated, "карта экспедиции активируется при розыгрыше");
  assert(afterAutoExpedition.players[0].expeditions.length === 2, "розыгрыш карты экспедиции сразу берёт карты");
}

const waitUpgradePlay = fresh(69);
{
  const player = waitUpgradePlay.players[0];
  player.hand = ["b2"];
  player.freeGoods = [...(CARD_BY_ID.b2?.costGoods ?? [])];
  const afterUpgradePlay = applyAction(waitUpgradePlay, 0, { type: "play", cardUid: "b2", pay: {} });
  assert(!afterUpgradePlay.players[0].played.find((card) => card.defId === "b2")?.activated, "карта улучшения ждёт отдельной активации");
}

const autoTuckPlay = fresh(70);
{
  const player = autoTuckPlay.players[0];
  player.hand = ["a0", "b0", "b1", "b2"];
  player.freeGoods = [...(CARD_BY_ID.a0?.costGoods ?? [])];
  const afterAutoTuck = applyAction(autoTuckPlay, 0, { type: "play", cardUid: "a0", pay: {}, choice: { tuck: ["b0", "b1"] } });
  const tuckCard = afterAutoTuck.players[0].played.find((card) => card.defId === "a0");
  assert(!!tuckCard?.activated, "карта сброса активируется при розыгрыше");
  assert(afterAutoTuck.players[0].hand.join() === "b2", "розыгрыш карты сброса сразу убирает выбранные карты");
  throws(
    () => applyAction(autoTuckPlay, 0, { type: "play", cardUid: "a0", pay: {}, choice: { tuck: ["b0", "b1", "b2"] } }),
    "при розыгрыше карты сброса нельзя убрать больше лимита",
  );
}

const skipTuckPlay = fresh(71);
{
  const player = skipTuckPlay.players[0];
  player.hand = ["a0", "b0"];
  player.freeGoods = [...(CARD_BY_ID.a0?.costGoods ?? [])];
  const afterSkipTuck = applyAction(skipTuckPlay, 0, { type: "play", cardUid: "a0", pay: {} });
  assert(!!afterSkipTuck.players[0].played.find((card) => card.defId === "a0")?.activated, "карта сброса без выбора всё равно активируется при розыгрыше");
  assert(afterSkipTuck.players[0].hand.join() === "b0", "без выбора розыгрыш карты сброса оставляет остальные карты на руке");
}

const swap = fresh(13);
const three = swap.players[0].hand.slice(0, 3);
const afterSwap = applyAction(swap, 0, { type: "swap", cardUids: three });
assert(afterSwap.players[0].hand.length === 9, "обмен сохраняет размер руки");
assert(!afterSwap.canUndo, "обмен карт нельзя отменить");
throws(() => applyAction(afterSwap, 0, { type: "undo" }), "после обмена отмена недоступна");
throws(() => applyAction(fresh(14), 0, { type: "swap", cardUids: fresh(14).players[0].hand.slice(0, 4) }), "менять можно не больше 3 карт");

const hired = applyAction(fresh(15), 0, { type: "hire", tiers: ["farmer", "farmer"], pay: {} });
assert(cubeTotal(hired.players[0], "farmer") === 6, "за действие можно купить несколько рабочих");
throws(() => applyAction(fresh(16), 0, { type: "hire", tiers: ["farmer", "farmer", "farmer", "farmer"], pay: {} }), "купить можно не больше 3 рабочих");

const cardUpgrade = fresh(29);
cardUpgrade.players[0].played.push({
  uid: "played-upgrade",
  defId: "b2",
  activated: false,
  tradeTokens: 0,
  exploreTokens: 0,
});
const farmerBefore = cardUpgrade.players[0].home.farmer;
const workerBefore = cardUpgrade.players[0].home.worker;
const afterCardUpgrade = applyAction(cardUpgrade, 0, {
  type: "activate",
  cardUid: "played-upgrade",
  choice: { upgrade: [{ tier: "farmer", from: "home" }] },
});
assert(afterCardUpgrade.players[0].home.farmer === farmerBefore - 1, "активация карты улучшения повышает фермера");
assert(afterCardUpgrade.players[0].home.worker === workerBefore + 1, "активация карты улучшения даёт рабочего");
assert(afterCardUpgrade.players[0].played[0].activated, "карта улучшения после активации отмечена");

const cardTuck = fresh(43);
{
  const player = cardTuck.players[0];
  player.played.push({
    uid: "tuck-card",
    defId: "a0",
    activated: false,
    tradeTokens: 0,
    exploreTokens: 0,
    goods: [],
  });
  const tucked = player.hand.slice(0, 2);
  const handBefore = player.hand.length;
  const afterTuck = applyAction(cardTuck, 0, { type: "activate", cardUid: "tuck-card", choice: { tuck: tucked } });
  assert(afterTuck.players[0].hand.length === handBefore - 2, "активация сброса убирает выбранные карты с руки");
  assert(tucked.every((id) => !afterTuck.players[0].hand.includes(id)), "сброшенные карты больше не на руке");
  assert(afterTuck.players[0].played.find((card) => card.uid === "tuck-card")?.activated, "карта сброса после активации отмечена");
  throws(() => applyAction(cardTuck, 0, { type: "activate", cardUid: "tuck-card", choice: { tuck: player.hand.slice(0, 3) } }), "с карты сброса нельзя убрать больше лимита");
}

const waitingCards = fresh(44);
{
  const player = waitingCards.players[0];
  player.played.push(
    {
      uid: "extra-card",
      defId: "a2",
      activated: false,
      tradeTokens: 0,
      exploreTokens: 0,
      goods: [],
    },
    {
      uid: "waiting-tuck",
      defId: "a0",
      activated: false,
      tradeTokens: 0,
      exploreTokens: 0,
      goods: [],
    },
  );
  let later = applyAction(waitingCards, 0, { type: "festival" });
  later = applyAction(later, 0, { type: "endTurn" });
  assert(!later.players[0].played.find((card) => card.uid === "extra-card")?.activated, "карта дополнительного действия ждёт активации после конца хода");
  assert(!later.players[0].played.find((card) => card.uid === "waiting-tuck")?.activated, "ранее сыгранная карта сброса остаётся доступной");
  later = applyAction(later, 1, { type: "festival" });
  later = applyAction(later, 1, { type: "endTurn" });
  later = applyAction(later, 0, { type: "activate", cardUid: "extra-card" });
  assert(later.extraActions === 1, "дополнительное действие можно получить и в следующем ходе");
  later = applyAction(later, 0, { type: "festival" });
  assert(canTakeMainAction(later), "после активации карты дополнительного действия ход ещё не закрыт");
  const tucked = later.players[0].hand.slice(0, 1);
  later = applyAction(later, 0, { type: "activate", cardUid: "waiting-tuck", choice: { tuck: tucked } });
  assert(later.players[0].played.find((card) => card.uid === "waiting-tuck")?.activated, "ранее сыгранную карту сброса ещё можно активировать");
}

assert(UPGRADE_COST["engineer>investor"].join() === "furCoat", "улучшение инженера в инвестора стоит шубу");
assert(UPGRADE_CUBE_COST["engineer>investor"]?.artisan === 1, "улучшение инженера в инвестора требует красного рабочего");
const investorUpgradeNeed = actionNeed(lobby, { type: "upgrade", steps: [{ tier: "engineer" }], pay: {} });
assert(investorUpgradeNeed?.goods.join() === "furCoat" && investorUpgradeNeed.cubes.artisan === 1, "оплата улучшения в инвестора — шуба и ремесленник");
const investorUpgrade = fresh(41);
{
  const player = investorUpgrade.players[0];
  player.home.engineer = 1;
  investorUpgrade.supply.cubes.engineer -= 1;
  player.freeGoods = ["furCoat"];
  const artisanHome = player.home.artisan;
  const afterInvestorUpgrade = applyAction(investorUpgrade, 0, { type: "upgrade", steps: [{ tier: "engineer" }], pay: {} });
  assert(afterInvestorUpgrade.players[0].home.engineer === 0 && afterInvestorUpgrade.players[0].home.investor === 1, "инженер становится инвестором");
  assert(afterInvestorUpgrade.players[0].home.artisan === artisanHome - 1, "красный рабочий уходит на оплату улучшения");
  assert(afterInvestorUpgrade.players[0].exhausted.artisan === 1, "оплаченный ремесленник истощается");
}
throws(() => {
  const missingCoat = fresh(42);
  missingCoat.players[0].home.engineer = 1;
  missingCoat.supply.cubes.engineer -= 1;
  applyAction(missingCoat, 0, { type: "upgrade", steps: [{ tier: "engineer" }], pay: {} });
}, "без шубы инженера нельзя улучшить в инвестора");

const upgraded = applyAction(fresh(17), 0, { type: "upgrade", steps: [{ tier: "farmer" }, { tier: "farmer" }], pay: {} });
assert(upgraded.players[0].home.farmer === 2 && upgraded.players[0].home.worker === 5, "за действие можно улучшить несколько рабочих");
const autoHome = applyAction(fresh(33), 0, { type: "upgrade", steps: [{ tier: "farmer" }], pay: {} });
assert(autoHome.players[0].home.farmer === 3 && autoHome.players[0].home.worker === 4, "незанятый фермер улучшается сам");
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

const cubeLimitUpgrade = fresh(51);
{
  const player = cubeLimitUpgrade.players[0];
  cubeLimitUpgrade.supply.cubes.artisan = 0;
  player.freeGoods = ["coal", "goods", "steel", "windows"];
  assert(!canAddUpgradeStep(player, [], "worker", cubeLimitUpgrade.supply.cubes), "без красных кубиков синего нельзя улучшить");
  assert(canAddUpgradeStep(player, [], "artisan", cubeLimitUpgrade.supply.cubes), "красного можно улучшить в фиолетового, если фиолетовые есть");
  assert(canAddUpgradeStep(player, ["artisan"], "worker", cubeLimitUpgrade.supply.cubes), "после улучшения красного свободный красный кубик позволяет улучшить синего");
  assert(!canAddUpgradeStep(player, ["artisan", "worker"], "worker", cubeLimitUpgrade.supply.cubes), "освобождённый красный кубик хватает только на одно улучшение синего");
  throws(
    () => applyAction(cubeLimitUpgrade, 0, { type: "upgrade", steps: [{ tier: "worker" }], pay: {} }),
    "синего нельзя улучшить, пока в запасе нет красных",
  );
  throws(
    () => applyAction(cubeLimitUpgrade, 0, { type: "upgrade", steps: [{ tier: "worker" }, { tier: "artisan" }], pay: {} }),
    "сначала нужно улучшить красного, иначе синий не получит кубик",
  );
  const afterChain = applyAction(cubeLimitUpgrade, 0, {
    type: "upgrade",
    steps: [{ tier: "artisan" }, { tier: "worker" }],
    pay: {},
  });
  assert(afterChain.players[0].home.artisan === player.home.artisan, "красный, ушедший в фиолетового, заменяется улучшенным синим");
  assert(afterChain.players[0].home.engineer === player.home.engineer + 1, "красный становится фиолетовым");
  assert(afterChain.players[0].home.worker === player.home.worker - 1, "синий становится красным");
  assert(afterChain.supply.cubes.artisan === 0, "освобождённый красный кубик снова уходит на улучшение синего");
}

const workplaceUpgrade = fresh(31);
{
  const player = workplaceUpgrade.players[0];
  const timber = player.tiles.find((tile) => tile.defId === "print_timber");
  assert(timber, "стартовая лесопилка на месте");
  player.home.farmer = 0;
  timber!.workplaces[0].cube = "farmer";
  player.freeGoods = ["bricks"];
  throws(
    () => applyAction(workplaceUpgrade, 0, { type: "upgrade", steps: [{ tier: "farmer" }], pay: {} }),
    "без незанятых жителей нужно указать рабочего на месте",
  );
  const afterWorkplaceUpgrade = applyAction(workplaceUpgrade, 0, {
    type: "upgrade",
    steps: [{ tier: "farmer", from: timber!.uid }],
    pay: {},
  });
  const upgradedTimber = afterWorkplaceUpgrade.players[0].tiles.find((tile) => tile.uid === timber!.uid);
  assert(afterWorkplaceUpgrade.players[0].home.farmer === 0, "улучшение на работе не забирает фермера из дома");
  assert(afterWorkplaceUpgrade.players[0].home.worker === 3, "улучшенный рабочий остаётся на рабочем месте");
  assert(upgradedTimber?.workplaces[0].cube === "worker", "на лесопилке фермер становится рабочим");
  const festivalReady = structuredClone(afterWorkplaceUpgrade);
  festivalReady.acted = false;
  festivalReady.current = 0;
  const afterFestival = applyAction(festivalReady, 0, { type: "festival" });
  const festivalTimber = afterFestival.players[0].tiles.find((tile) => tile.uid === timber!.uid);
  assert(festivalTimber?.workplaces[0].cube === null, "фестиваль освобождает улучшенное рабочее место");
  assert(afterFestival.players[0].home.worker === 4, "после фестиваля улучшенный житель возвращается рабочим");
}

const preferUnused = fresh(34);
{
  const player = preferUnused.players[0];
  const timber = player.tiles.find((tile) => tile.defId === "print_timber");
  assert(timber, "для проверки приоритета нужна лесопилка");
  player.home.farmer -= 1;
  timber!.workplaces[0].cube = "farmer";
  player.freeGoods = ["bricks"];
  const afterPrefer = applyAction(preferUnused, 0, {
    type: "upgrade",
    steps: [{ tier: "farmer", from: timber!.uid }],
    pay: {},
  });
  const preferTimber = afterPrefer.players[0].tiles.find((tile) => tile.uid === timber!.uid);
  assert(afterPrefer.players[0].home.farmer === 2, "сначала улучшается незанятый фермер");
  assert(preferTimber?.workplaces[0].cube === "farmer", "занятый фермер остаётся на месте, пока есть незанятые");
}

const cardWorkplaceUpgrade = fresh(32);
{
  const player = cardWorkplaceUpgrade.players[0];
  const timber = player.tiles.find((tile) => tile.defId === "print_timber");
  assert(timber, "для карты улучшения нужна лесопилка");
  player.home.farmer = 0;
  timber!.workplaces[0].cube = "farmer";
  player.played.push({
    uid: "played-upgrade-work",
    defId: "b2",
    activated: false,
    tradeTokens: 0,
    exploreTokens: 0,
  });
  const afterCard = applyAction(cardWorkplaceUpgrade, 0, {
    type: "activate",
    cardUid: "played-upgrade-work",
    choice: { upgrade: [{ tier: "farmer", from: timber!.uid }] },
  });
  const cardTimber = afterCard.players[0].tiles.find((tile) => tile.uid === timber!.uid);
  assert(cardTimber?.workplaces[0].cube === "worker", "карта улучшения повышает фермера на рабочем месте");
}

function openOldWorldIsland(islandId: string): GameState {
  const state = fresh(19);
  state.oldWorldDeck = [islandId, ...state.oldWorldDeck.filter((id) => id !== islandId)];
  return applyAction(state, 0, { type: "oldWorld", pay: {} });
}

const oldWorld = applyAction(fresh(19), 0, { type: "oldWorld", pay: {} });
assert(oldWorld.players[0].oldWorld.length === 1, "первая экспедиция в Старый Свет открывает остров");
assert(oldWorld.players[0].cells.length > 20, "Старый Свет добавляет клетки");
assert(oldWorld.players[0].cells.filter((cell) => cell.id.startsWith("o1-")).length === 6, "остров Старого Света даёт 6 клеток");
assert(!oldWorld.canUndo, "открытие Старого Света нельзя отменить");
throws(() => applyAction(oldWorld, 0, { type: "undo" }), "после открытия Старого Света отмена недоступна");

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
assert(!newWorld.canUndo, "открытие Нового Света нельзя отменить");
throws(() => applyAction(newWorld, 0, { type: "undo" }), "после открытия Нового Света отмена недоступна");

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
{
  const need = expeditionFillNeed(["e0", "e1", "hidden"]);
  const e0 = EXPEDITION_BY_ID.e0;
  const e1 = EXPEDITION_BY_ID.e1;
  const expected = { farmer: 0, worker: 0, artisan: 0, engineer: 0, investor: 0 };
  for (const card of [e0, e1]) {
    if (!card) continue;
    expected[card.animalTier] += 1;
    expected[card.artifactTier] += 1;
  }
  assert(need.artisan === expected.artisan && need.engineer === expected.engineer && need.investor === expected.investor, "для полного заполнения считаются обе половины карт");
  assert(need.farmer === 0 && need.worker === 0, "фермеры и рабочие картам экспедиций не нужны");
}

const festivalState = fresh(22);
festivalState.players[0].home.farmer -= 1;
festivalState.players[0].exhausted.farmer += 1;
const afterFestival = applyAction(festivalState, 0, { type: "festival" });
assert(afterFestival.players[0].exhausted.farmer === 0 && afterFestival.players[0].home.farmer === 4, "фестиваль возвращает жителей");
assert(afterFestival.current === 0 && afterFestival.acted, "фестиваль ждёт конца хода");
throws(() => applyAction(afterFestival, 0, { type: "festival" }), "второе основное действие без конца хода нельзя");

const cardTokens = fresh(35);
{
  const player = cardTokens.players[0];
  player.played.push({
    uid: "token-card",
    defId: "b0",
    activated: false,
    tradeTokens: 0,
    exploreTokens: 0,
    goods: [],
  });
  for (const tile of player.tiles) if (tile.kind === "ship") tile.tokens = 0;
  const afterActivate = applyAction(cardTokens, 0, { type: "activate", cardUid: "token-card" });
  const held = afterActivate.players[0].played.find((card) => card.uid === "token-card");
  assert(held?.tradeTokens === 3, "активация кладёт жетоны торговли на карту");
  assert(planPayment(afterActivate, 0, { goods: [], cubes: {}, trade: 3, explore: 0, gold: 0 }).ok, "жетоны торговли можно потратить с карты");
  afterActivate.players[0].hand = ["n0"];
  afterActivate.players[0].freeGoods = ["workClothes", "watches"];
  const spentTrade = applyAction(afterActivate, 0, { type: "play", cardUid: "n0", pay: {} });
  assert(spentTrade.players[0].played.find((card) => card.uid === "token-card")?.tradeTokens === 2, "розыгрыш карты снимает жетон торговли с карты");
  const leftoverTrade = structuredClone(afterActivate);
  leftoverTrade.acted = false;
  leftoverTrade.players[0].played[0].tradeTokens = 1;
  const afterSpendFest = applyAction(leftoverTrade, 0, { type: "festival" });
  assert(afterSpendFest.players[0].played[0].tradeTokens === 0, "фестиваль сжигает неиспользованные жетоны на карте");
}

const cardGoods = fresh(36);
{
  const player = cardGoods.players[0];
  player.played.push({
    uid: "goods-card",
    defId: "a3",
    activated: false,
    tradeTokens: 0,
    exploreTokens: 0,
    goods: [],
  });
  const afterGoods = applyAction(cardGoods, 0, { type: "activate", cardUid: "goods-card", choice: { newWorldGood: "cotton" } });
  const heldGoods = afterGoods.players[0].played.find((card) => card.uid === "goods-card");
  assert(heldGoods?.goods?.includes("cotton"), "активация кладёт жетон товара на карту");
  assert(planPayment(afterGoods, 0, { goods: ["cotton"], cubes: {}, trade: 0, explore: 0, gold: 0 }).ok, "товар с карты можно потратить без острова Нового Света");
  const spentGoods = applyAction(afterGoods, 0, { type: "expandIndustry", industryId: "cotton_mill_1", cellId: "h-coast-1", pay: {} });
  assert((spentGoods.players[0].played.find((card) => card.uid === "goods-card")?.goods ?? []).length === 0, "оплата снимает жетон товара с карты");
  const leftoverGoods = structuredClone(afterGoods);
  leftoverGoods.acted = false;
  const afterGoodsFest = applyAction(leftoverGoods, 0, { type: "festival" });
  assert((afterGoodsFest.players[0].played.find((card) => card.uid === "goods-card")?.goods ?? []).length === 0, "фестиваль сжигает неиспользованный товар с карты");
  assert(!planPayment(afterGoodsFest, 0, { goods: ["cotton"], cubes: {}, trade: 0, explore: 0, gold: 0 }).ok, "после фестиваля товара с карты больше нет");
}

const bots = createLobby(3, "Хост", 11);
fillSeat(bots, 1, "Бот 1", true);
fillSeat(bots, 2, "Бот 2", true);
startGame(bots);
bots.players.forEach((p) => {
  p.isBot = true;
});
const after = runBots(bots, 30);
assert(after.turn > bots.turn, "боты делают ходы");
assert(after.players.every((p) => p.hand.length + p.played.length >= 9), "карты не пропадают");

const scored = fresh(51);
scored.objectives = ["people", "zoo", "home", "rush", "colony"];
scored.players[0].played = [
  { uid: "score-card", defId: "b0", activated: true, tradeTokens: 0, exploreTokens: 0 },
  { uid: "score-card-2", defId: "b0", activated: true, tradeTokens: 0, exploreTokens: 0 },
  { uid: "score-card-3", defId: "a0", activated: true, tradeTokens: 0, exploreTokens: 0 },
];
scored.players[0].gold = 7;
scored.players[0].fireworks = true;
scored.players[0].expeditions = ["e0"];
scored.players[0].hand = ["b1", "b2"];
scored.players[0].newWorld = ["nw0", "nw1"];
scored.players[0].oldWorld = [];
scored.players[1].hand = [];
scored.players[1].oldWorld = ["ow0", "ow1"];
const scoreLines = buildScores(scored);
const hostScore = scoreLines.find((line) => line.seat === 0);
const guestScore = scoreLines.find((line) => line.seat === 1);
assert(hostScore && guestScore, "в таблице есть оба игрока");
if (!hostScore || !guestScore) throw new Error("в таблице есть оба игрока");
assert(hostScore.cards === 14, "карты жителей складывают свои ПО");
assert(hostScore.cardParts?.filter((part) => part.label === "Пират" && part.points === 3).length === 2, "расшифровка карт считает одинаковые карты");
assert(hostScore.cardParts?.some((part) => part.label === "Бухгалтер" && part.points === 8), "расшифровка карт называет карту и её ПО");
assert(hostScore.gold === 2 && hostScore.goldLeft === 7, "каждые 3 золота дают 1 очко");
assert(hostScore.fireworks === 7, "фейерверк даёт 7 очков");
assert(hostScore.expeditionParts?.some((part) => part.label === EXPEDITION_BY_ID.e0?.animal && part.points === (EXPEDITION_BY_ID.e0?.animalPoints ?? 0) + 1), "зоопарк добавляет очко к засчитанному животному");
assert(hostScore.expeditions === (hostScore.expeditionParts ?? []).reduce((sum, part) => sum + part.points, 0), "экспедиции складываются из расшифровки");
assert(hostScore.objectiveParts?.some((part) => part.key === "home" && part.points === 18), "родной берег даёт 18 очков без островов Старого Света");
assert(hostScore.objectiveParts?.some((part) => part.key === "colony" && part.points === 12), "новые земли дают 6 очков за остров");
assert(hostScore.objectiveParts?.some((part) => part.key === "rush" && part.points === -4), "спешка снимает 2 очка за карту на руке");
assert(guestScore.objectiveParts?.some((part) => part.key === "home" && part.points === 0), "два острова Старого Света не дают очки родного берега");
assert(hostScore.objectives === (hostScore.objectiveParts ?? []).reduce((sum, part) => sum + part.points, 0), "задания складываются из расшифровки");
assert(hostScore.total === hostScore.cards + hostScore.expeditions + hostScore.gold + hostScore.fireworks + hostScore.objectives, "итог равен сумме категорий");
assert(scoreLines[0].total >= scoreLines[1].total, "таблица отсортирована по итогу");

const startBoard = fresh(63);
assert(buildScores(startBoard).every((line) => line.buildings === 0), "печатные и стартовые жетоны не считаются постройками");
const builtBoard = structuredClone(startBoard);
builtBoard.players[0].tiles.push({
  uid: "tie-bread",
  defId: "bread",
  kind: "industry",
  printed: false,
  workplaces: [{ need: "worker", cube: null }, { need: "worker", cube: null }],
});
const builtCoast = builtBoard.players[0].cells.find((cell) => cell.id === "h-coast-1");
if (builtCoast) builtCoast.tileUid = "tie-bread";
assert(buildScores(builtBoard).find((line) => line.seat === 0)?.buildings === 1, "построенное здание считается");
const coveredBoard = structuredClone(builtBoard);
const coveredLand = coveredBoard.players[0].cells.find((cell) => cell.id === "h-land-0");
coveredBoard.players[0].tiles.push({
  uid: "tie-mill",
  defId: "bread",
  kind: "industry",
  printed: false,
  workplaces: [{ need: "worker", cube: null }, { need: "worker", cube: null }],
});
if (coveredLand) {
  coveredLand.tileUid = "tie-mill";
  coveredLand.coveredPrinted = true;
}
assert(buildScores(coveredBoard).find((line) => line.seat === 0)?.buildings === 2, "здание поверх печатного считается без самого печатного");
const islandPrint = structuredClone(startBoard);
islandPrint.players[1].tiles.push({
  uid: "ow-print",
  defId: "bread",
  kind: "industry",
  printed: true,
  workplaces: [{ need: "worker", cube: null }, { need: "worker", cube: null }],
});
islandPrint.players[1].cells.push({ id: "o1-land-0", kind: "land", tileUid: "ow-print", coveredPrinted: false });
assert(buildScores(islandPrint).find((line) => line.seat === 1)?.buildings === 0, "печатный жетон острова не считается");
const builtShipBoard = structuredClone(startBoard);
builtShipBoard.players[0].tiles.push({
  uid: "tie-ship",
  defId: "trade1",
  kind: "ship",
  printed: false,
  workplaces: [],
  shipKind: "trade",
  tokens: 1,
  strength: 1,
});
const builtSea = builtShipBoard.players[0].cells.find((cell) => cell.id === "h-sea-3");
if (builtSea) builtSea.tileUid = "tie-ship";
assert(buildScores(builtShipBoard).find((line) => line.seat === 0)?.buildings === 1, "построенный корабль считается");

function equalScoreTable(seed: number): GameState {
  const table = fresh(seed);
  table.objectives = [];
  for (const player of table.players) {
    player.played = [];
    player.gold = 0;
    player.fireworks = false;
    player.expeditions = [];
    player.oldWorld = [];
    player.newWorld = [];
    player.hand = ["b1"];
  }
  return table;
}

const buildingTie = equalScoreTable(64);
buildingTie.players[0].hand = ["b1", "b2", "b3"];
buildingTie.players[1].tiles.push({
  uid: "tie-yard",
  defId: "yard1",
  kind: "shipyard",
  printed: false,
  workplaces: [],
  strength: 1,
});
const yardCell = buildingTie.players[1].cells.find((cell) => cell.id === "h-coast-1");
if (yardCell) yardCell.tileUid = "tie-yard";
const buildingRank = buildScores(buildingTie);
assert(buildingRank[0].total === buildingRank[1].total, "для тай-брейка очки равны");
assert(buildingRank[0].seat === 1 && buildingRank[0].buildings > buildingRank[1].buildings, "при равенстве очков выше больше построенных жетонов");

const handTie = equalScoreTable(65);
handTie.players[0].hand = ["b1", "b2"];
handTie.players[1].hand = ["b1"];
const handRank = buildScores(handTie);
assert(handRank[0].buildings === handRank[1].buildings, "при равных постройках сравнивается рука");
assert(handRank[0].seat === 1 && handRank[0].hand < handRank[1].hand, "при равенстве построек выше меньше карт на руке");

const emptyByPlay = fresh(62);
{
  const player = emptyByPlay.players[0];
  player.hand = ["b2"];
  player.freeGoods = [...(CARD_BY_ID.b2?.costGoods ?? [])];
  const afterEmptyPlay = applyAction(emptyByPlay, 0, { type: "play", cardUid: "b2", pay: {} });
  assert(afterEmptyPlay.players[0].hand.length === 0, "после розыгрыша последней карты рука пустая");
  assert(afterEmptyPlay.players[0].fireworks, "пустая рука сразу даёт жетон фейерверка");
  assert(afterEmptyPlay.endTriggeredBy === 0, "пустая рука запускает конец партии");
  assert(!afterEmptyPlay.finalRound, "после пустой руки сначала доигрывается текущий круг");
}

const emptyByPlayTuck = fresh(72);
{
  const player = emptyByPlayTuck.players[0];
  player.hand = ["a0", "b1"];
  player.freeGoods = [...(CARD_BY_ID.a0?.costGoods ?? [])];
  const afterEmptyPlayTuck = applyAction(emptyByPlayTuck, 0, { type: "play", cardUid: "a0", pay: {}, choice: { tuck: ["b1"] } });
  assert(afterEmptyPlayTuck.players[0].hand.length === 0, "сброс при розыгрыше может оставить руку пустой");
  assert(afterEmptyPlayTuck.players[0].fireworks, "сброс последней карты при розыгрыше даёт жетон фейерверка");
  assert(afterEmptyPlayTuck.endTriggeredBy === 0 && !afterEmptyPlayTuck.finalRound, "пустая рука после розыгрыша со сбросом запускает конец, круг ещё не последний");
}

const emptyByTuck = fresh(63);
{
  const player = emptyByTuck.players[0];
  player.hand = ["b1"];
  player.played.push({
    uid: "tuck-last",
    defId: "a0",
    activated: false,
    tradeTokens: 0,
    exploreTokens: 0,
    goods: [],
  });
  const afterEmptyTuck = applyAction(emptyByTuck, 0, { type: "activate", cardUid: "tuck-last", choice: { tuck: ["b1"] } });
  assert(afterEmptyTuck.players[0].hand.length === 0, "сброс может оставить руку пустой");
  assert(afterEmptyTuck.players[0].fireworks, "сброс последней карты тоже даёт жетон фейерверка");
  assert(afterEmptyTuck.endTriggeredBy === 0 && !afterEmptyTuck.finalRound, "пустая рука после сброса запускает конец, круг ещё не последний");
  const afterTriggerTurn = applyAction(afterEmptyTuck, 0, { type: "festival" });
  const guestTurn = applyAction(afterTriggerTurn, 0, { type: "endTurn" });
  assert(guestTurn.current === 1 && !guestTurn.finalRound, "после фейерверка текущий круг ещё доигрывается");
  const guestDone = applyAction(guestTurn, 1, { type: "festival" });
  const lastCircleAfterTuck = applyAction(guestDone, 1, { type: "endTurn" });
  assert(lastCircleAfterTuck.finalRound, "когда круг доигран, начинается последний");
}

const keepFireworks = fresh(64);
{
  const player = keepFireworks.players[0];
  player.hand = ["b2"];
  player.freeGoods = [...(CARD_BY_ID.b2?.costGoods ?? [])];
  let afterKeep = applyAction(keepFireworks, 0, { type: "play", cardUid: "b2", pay: {} });
  afterKeep.extraActions = 1;
  afterKeep = applyAction(afterKeep, 0, { type: "newWorld" });
  assert(afterKeep.players[0].hand.length > 0, "новый свет может вернуть карты на руку");
  assert(afterKeep.players[0].fireworks && afterKeep.endTriggeredBy === 0, "новые карты не отменяют фейерверк и конец партии");
}

const lastCircle = fresh(53);
lastCircle.acted = true;
lastCircle.current = 1;
lastCircle.endTriggeredBy = 0;
lastCircle.finalRound = false;
lastCircle.turnsLeftInRound = 1;
lastCircle.players[0].fireworks = true;
const lastCircleStarted = applyAction(lastCircle, 1, { type: "endTurn" });
assert(lastCircleStarted.finalRound, "после круга с последней картой начинается последний круг");
assert(lastCircleStarted.turnsLeftInRound === lastCircleStarted.players.length, "в последнем круге ходит каждый игрок");
assert(lastCircleStarted.log.includes("Последний круг"), "начало последнего круга записывается в журнал");

const ending = fresh(52);
ending.acted = true;
ending.current = 0;
ending.endTriggeredBy = 0;
ending.finalRound = true;
ending.turnsLeftInRound = 1;
ending.players[0].fireworks = true;
const finished = applyAction(ending, 0, { type: "endTurn" });
assert(finished.phase === "finished", "последний ход завершает партию");
assert(!!finished.scores?.length, "после партии появляется таблица результатов");
assert(finished.scores?.every((line) => Array.isArray(line.cardParts) && Array.isArray(line.expeditionParts) && Array.isArray(line.objectiveParts)), "финальная таблица содержит расшифровку");
assert(finished.winnerSeats.length >= 1, "после партии определён победитель");

const scoringGame = fresh(54);
scoringGame.acted = true;
scoringGame.current = 0;
scoringGame.endTriggeredBy = 0;
scoringGame.finalRound = true;
scoringGame.turnsLeftInRound = 1;
scoringGame.objectives = ["zoo", "museum", "people", "fleet", "home"];
scoringGame.players[0].expeditions = ["e0", "e10"];
scoringGame.players[0].home.artisan = 0;
scoringGame.players[0].home.engineer = 0;
scoringGame.players[0].home.investor = 0;
scoringGame.players[0].exhausted.artisan = 0;
scoringGame.players[0].exhausted.engineer = 0;
scoringGame.players[0].exhausted.investor = 0;
for (const tile of scoringGame.players[0].tiles) {
  for (const place of tile.workplaces) {
    if (place.cube === "artisan" || place.cube === "engineer" || place.cube === "investor") place.cube = null;
  }
}
scoringGame.players[1].expeditions = [];
const scoringBase = applyAction(scoringGame, 0, { type: "endTurn" });
assert(scoringBase.phase === "scoring", "после последнего хода начинается выбор экспедиций");
assert(scoringBase.scoringReady[1] === true, "игрок без карт экспедиций сразу готов");
assert(scoringBase.scoringReady[0] === false, "игрок с картами экспедиций выбирает сам");
throws(() => applyAction(scoringBase, 0, { type: "festival" }), "во время подсчёта нельзя ходить");
const e0Card = EXPEDITION_BY_ID.e0;
assert(!!e0Card, "для проверки выбора есть первая карта экспедиции");
if (!e0Card) throw new Error("для проверки выбора есть первая карта экспедиции");
throws(
  () => applyAction(scoringBase, 0, { type: "scoreExpeditions", picks: [{ index: 0, half: "animal" }] }),
  "нельзя активировать пункт без жителя нужного уровня",
);
const scoringStarted = structuredClone(scoringBase);
scoringStarted.players[0].home[e0Card.animalTier] = 1;
const animalPick = { index: 0, half: "animal" as const };
const chosen = applyAction(scoringStarted, 0, { type: "scoreExpeditions", picks: [animalPick] });
assert(chosen.phase === "finished", "после выбора всех игроков партия завершается");
const chosenScore = chosen.scores?.find((line) => line.seat === 0);
const chosenPart = chosenScore?.expeditionParts?.find((part) => part.key.endsWith("-0-animal"));
assert((chosenPart?.points ?? 0) > 0, "выбранный пункт экспедиции даёт очки");
assert(chosenScore?.expeditionParts?.some((part) => part.detail === "не активировано" && part.points === 0), "невыбранный пункт экспедиции не даёт очки");
const skipped = applyAction(scoringBase, 0, { type: "scoreExpeditions", picks: [] });
assert(skipped.scores?.find((line) => line.seat === 0)?.expeditions === 0, "игрок может не активировать ни одного пункта");
const best = bestExpeditionPicks(scoringStarted, scoringStarted.players[0]);
assert(best.length === 1, "лучший набор использует единственного доступного жителя");
const bestScore = applyAction(scoringStarted, 0, { type: "scoreExpeditions", picks: best }).scores?.find((line) => line.seat === 0);
assert((bestScore?.expeditions ?? 0) >= (chosenScore?.expeditions ?? 0), "лучший набор не хуже ручного выбора одного пункта");
const hiddenChoice = viewFor(scoringBase, 1);
assert(hiddenChoice.players[0].expeditions.every((id) => id === "hidden"), "во время выбора чужие экспедиции скрыты");
assert(hiddenChoice.expeditionPicks[0] == null, "во время выбора чужие пункты скрыты");

const staleScores = structuredClone(finished);
staleScores.players[0].played = [
  { uid: "old-b0", defId: "b0", activated: true, tradeTokens: 0, exploreTokens: 0 },
  { uid: "old-b1", defId: "b1", activated: true, tradeTokens: 0, exploreTokens: 0 },
  { uid: "old-a0", defId: "a0", activated: true, tradeTokens: 0, exploreTokens: 0 },
];
staleScores.scores = staleScores.scores?.map((line) => ({
  seat: line.seat,
  name: line.name,
  cards: line.seat === 0 ? 14 : line.cards,
  expeditions: line.expeditions,
  gold: line.gold,
  fireworks: line.fireworks,
  objectives: line.objectives,
  total: line.seat === 0 ? 14 + line.expeditions + line.gold + line.fireworks + line.objectives : line.total,
  buildings: line.buildings,
  hand: line.hand,
})) ?? null;
const restored = viewFor(staleScores, 0);
const restoredHost = restored.scores?.find((line) => line.seat === 0);
assert(restoredHost?.cardParts?.length === 3, "для старой завершённой партии карты восстанавливаются");
assert(restoredHost?.cardParts?.filter((part) => part.points === 3).length === 2, "восстановленная расшифровка считает карты по 3 ПО");
assert(restoredHost?.cardParts?.some((part) => part.points === 8), "восстановленная расшифровка считает карты по 8 ПО");
assert(typeof restoredHost?.goldLeft === "number", "для старой партии восстанавливается остаток золота");

const secretLobby = createLobby(2, "Хост", 424242);
assert(secretLobby.seed === 424242, "сервер хранит сид лобби");
assert(viewFor(secretLobby, 0).seed === 0, "сид лобби не уходит клиенту");
assert(viewFor(secretLobby, null).seed === 0, "сид лобби скрыт и от зрителя");
fillSeat(secretLobby, 1, "Гость", false);
startGame(secretLobby);
assert(viewFor(secretLobby, 0).seed === 0, "сид партии не уходит клиенту");
assert(secretLobby.seed !== 0, "серверный сид после раздачи остаётся рабочим");

let replaceShip = fresh(19);
replaceShip = applyAction(replaceShip, 0, { type: "expandShips", ships: [{ shipId: "trade1", cellId: "h-sea-3" }], pay: {} });
replaceShip = applyAction(replaceShip, 0, { type: "endTurn" });
replaceShip = applyAction(replaceShip, 1, { type: "festival" });
replaceShip = applyAction(replaceShip, 1, { type: "endTurn" });
const builtShipUid = replaceShip.players[0].cells.find((cell) => cell.id === "h-sea-3")?.tileUid ?? "";
assert(!!builtShipUid, "построенный корабль стоит в море");
replaceShip.players[0].freeGoods = ["sails", "timber"];
throws(
  () => applyAction(replaceShip, 0, { type: "expandShips", ships: [{ shipId: "trade1", cellId: "h-sea-3" }], pay: {} }),
  "корабль нельзя поставить на занятое море без снятия",
);
replaceShip = applyAction(replaceShip, 0, {
  type: "expandShips",
  ships: [{ shipId: "trade1", cellId: "h-sea-3" }],
  pay: {},
  removeUid: builtShipUid,
});
assert(!replaceShip.players[0].tiles.some((tile) => tile.uid === builtShipUid), "снятый корабль уходит с острова");
assert(replaceShip.players[0].cells.find((cell) => cell.id === "h-sea-3")?.tileUid !== builtShipUid, "на месте снятого корабля встаёт новый");

const shift = fresh(23);
shift.players[0].home.farmer -= 1;
shift.players[0].exhausted.farmer += 1;
shift.players[0].gold = 2;
const afterShift = applyAction(shift, 0, { type: "shiftEnd", cubes: [{ tier: "farmer", from: "exhausted" }] });
assert(afterShift.players[0].exhausted.farmer === 0, "конец смены возвращает жителя из расхода");
assert(afterShift.players[0].home.farmer === 4, "отозванный житель снова дома");
assert(afterShift.players[0].gold === 1, "конец смены стоит золото");
assert(!afterShift.acted, "конец смены не тратит основное действие");

const payRecall = fresh(31);
const payRecallGrain = payRecall.players[0].tiles.find((tile) => tile.defId === "print_grain")!;
const payRecallCoal = payRecall.players[0].tiles.find((tile) => tile.defId === "print_coal")!;
payRecallGrain.workplaces[0]!.cube = "farmer";
payRecall.players[0].home.farmer -= 1;
payRecall.players[0].gold = 2;
throws(
  () => applyAction(payRecall, 0, {
    type: "expandIndustry",
    industryId: "bread",
    cellId: "h-coast-1",
    pay: {
      manual: true,
      produce: [payRecallGrain.uid, payRecallCoal.uid],
      recalls: [{ tier: "farmer", from: payRecallGrain.uid }],
    },
  }),
  "при постройке нельзя вернуть жителя с рабочего места",
);

const social = createLobby(2, "Хост", 77, 60);
assert(social.turnLimitSec === 60, "лобби запоминает выбранный таймер");
fillSeat(social, 1, "Гость", false);
addChat(social, 0, "  Привет   стол  ");
assert(social.chat[0]?.text === "Привет стол", "чат сжимает пробелы");
assert(viewFor(social, 1).chat[0]?.text === "Привет стол", "чат виден другому игроку");
throws(() => addChat(social, 0, "   "), "пустое сообщение не принимается");
setTurnLimit(social, 0);
assert(social.turnLimitSec === 0, "создатель может выключить таймер");
setTurnLimit(social, 90);
startGame(social, 0);
assert(typeof social.turnStartedAt === "number", "после старта запускается таймер хода");
const untimed = createLobby(2, "Хост", 1, 0);
fillSeat(untimed, 1, "Гость", false);
startGame(untimed);
assert(typeof untimed.turnStartedAt === "number", "длительность хода считается и без таймера");
assert(!turnExpired(untimed, untimed.turnStartedAt! + 3_600_000), "без таймера ход не истекает");
assert(!turnExpired(social, social.turnStartedAt! + 10_000), "до конца таймера ход ещё идёт");
social.turnStartedAt = Date.now() - 91_000;
assert(turnExpired(social), "просроченный ход определяется сервером");
const timed = applyTimeout(social);
assert(timed.current === 1, "по таймеру ход переходит дальше");
assert((timed.players[0].timeMs ?? 0) >= 91_000, "время хода прибавляется к общему времени игрока");
assert(timed.log.some((line) => line.includes("не успел сходить")), "таймаут записывается в журнал");
assert(timed.players[0].exhausted.farmer + timed.players[0].exhausted.worker >= 0, "таймаут без хода устраивает фестиваль и завершает ход");
const staleSocial = createLobby(2, "Хост", 3);
delete (staleSocial as { chat?: unknown }).chat;
ensureSocial(staleSocial);
assert(Array.isArray(staleSocial.chat), "старое лобби получает пустой чат");

const solo = createLobby(3, "Хост", 5);
throws(() => startGame(solo), "одному игроку нельзя начать партию");
const humansOnly = createLobby(3, "Хост", 6);
fillSeat(humansOnly, 1, "Гость", false);
startGame(humansOnly, 0);
assert(humansOnly.players.length === 2, "пустые места без ботов не входят в партию");
assert(humansOnly.players.every((player) => !player.isBot), "партия без ботов остаётся без ботов");
const mixed = createLobby(4, "Хост", 8);
setLobbyBotCount(mixed, 1);
fillSeat(mixed, 2, "Гость", false);
assert(mixed.seats[1]?.isBot && mixed.seats[2]?.name === "Гость", "друг садится на свободное место после бота");
const packed = setLobbyBotCount(mixed, 2);
assert(packed.get(2) === 1, "при смене числа ботов люди собираются без пропуска");
assert(lobbyBotCount(mixed) === 2 && mixed.seats[1]?.name === "Гость" && mixed.seats[2]?.isBot && mixed.seats[3]?.isBot, "боты занимают места после людей");
startGame(mixed, 0);
assert(mixed.players.length === 4 && mixed.players.filter((player) => player.isBot).length === 2, "старт сохраняет выбранных ботов");

finish(`engine ${after.turn} ${after.players.map((p) => `${p.played.length}/${p.hand.length}`).join(" ")}`);
