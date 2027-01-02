import { parseGameAction } from "./parseAction";
import { CARD_BY_ID, hiddenHandDeck, isHiddenHandCard } from "./data";
import { applyAction, buildScores, canSkipAbsent, createLobby, fillSeat, goodBuyOffers, planPayment, setConstructionRule, skipAbsent, startGame, viewFor } from "./engine";
import { ABSENT_AFTER_MS } from "./social";
import { cardProblem } from "./cardTable";
import { bundledCatalog, INDUSTRIES, PRINTED } from "./data";
import type { GameState } from "./types";
import { assert, finish, throws } from "./assert";

function table(count: number, seed: number): GameState {
  const lobby = createLobby(count, "Хост", seed);
  for (let seat = 1; seat < count; seat++) fillSeat(lobby, seat, `Игрок ${seat + 1}`, false);
  startGame(lobby, 0);
  return lobby;
}

const secret = table(2, 77);
secret.players[0].expeditions = ["e0"];
secret.players[1].expeditions = ["e3", "e4"];
const hostView = viewFor(secret, 0);
const guestView = viewFor(secret, 1);
const watchView = viewFor(secret, null);
assert(hostView.seed === 0 && guestView.seed === 0, "сид не уходит клиенту");
assert(hostView.players[0].hand.every((id) => !!CARD_BY_ID[id]), "своя рука видна");
assert(hostView.players[1].hand.every((id) => isHiddenHandCard(id) && !CARD_BY_ID[id]), "чужая рука скрыта");
assert(hostView.players[1].hand.every((id, index) => hiddenHandDeck(id) === CARD_BY_ID[secret.players[1].hand[index]]?.deck), "у чужой руки видна рубашка колоды");
assert(guestView.players[0].hand.every((id) => isHiddenHandCard(id) && !CARD_BY_ID[id]), "рука хозяина скрыта от гостя");
assert(hostView.players[1].expeditions.every((id) => id === "hidden"), "чужие экспедиции скрыты до конца партии");
assert(hostView.players[0].expeditions[0] === "e0", "свои экспедиции видны");
assert(watchView.players.every((player) => player.hand.every((id) => isHiddenHandCard(id) && !CARD_BY_ID[id])), "зритель не видит руки");
assert(secret.players[1].hand.every((id) => !!CARD_BY_ID[id]), "сервер хранит настоящие руки");

const majority = table(2, 78);
majority.objectives = ["people", "zoo", "museum", "rush", "fleet"];
majority.players[0].home.farmer += 4;
const majorityScores = buildScores(majority);
const hostMajority = majorityScores.find((line) => line.seat === 0);
const guestMajority = majorityScores.find((line) => line.seat === 1);
assert((hostMajority?.objectiveParts ?? []).some((part) => part.key === "people" && part.points === 10), "большинство населения даёт 10 очков лидеру");
assert((guestMajority?.objectiveParts ?? []).some((part) => part.key === "people" && part.points === 4), "второе место по населению даёт 4 очка");

const convert = table(2, 79);
for (const tile of convert.players[0].tiles) {
  if (tile.shipKind === "trade") tile.tokens = 0;
}
convert.players[0].bonusTrade = 0;
convert.players[0].played = [];
const exploreShip = convert.players[0].tiles.find((tile) => tile.shipKind === "explore");
if (exploreShip) exploreShip.tokens = 2;
assert(!planPayment(convert, 0, { goods: [], cubes: {}, trade: 1, explore: 0, gold: 0 }).ok, "без штурмана исследование не заменяет торговлю");
convert.objectives = ["convert", "zoo", "museum", "people", "fleet"];
assert(planPayment(convert, 0, { goods: [], cubes: {}, trade: 1, explore: 0, gold: 0 }).ok, "штурман меняет 2 исследования на 1 торговлю");

for (const count of [3, 4]) {
  const ending = table(count, 80 + count);
  ending.acted = true;
  ending.current = 0;
  ending.endTriggeredBy = 0;
  ending.finalRound = true;
  ending.turnsLeftInRound = 1;
  ending.players[0].fireworks = true;
  const finished = applyAction(ending, 0, { type: "endTurn" });
  assert(finished.phase === "finished" || finished.phase === "scoring", `партия на ${count} игроков доходит до подсчёта`);
  let settled = finished;
  if (settled.phase === "scoring") {
    for (const player of settled.players) {
      if (settled.phase !== "scoring" || settled.scoringReady[player.seat]) continue;
      settled = applyAction(settled, player.seat, { type: "scoreExpeditions", picks: [] });
    }
  }
  assert(settled.phase === "finished", `партия на ${count} игроков завершается`);
  assert((settled.scores?.length ?? 0) === count, `таблица на ${count} игроков содержит все места`);
  const revealed = viewFor(settled, 1);
  assert(revealed.players[0].expeditions.every((id) => id !== "hidden"), `после партии на ${count} игроков экспедиции открываются`);
  assert(revealed.players[0].hand.every((id) => isHiddenHandCard(id) && !CARD_BY_ID[id]), `после партии на ${count} игроков чужая рука остаётся скрытой`);
}

throws(
  () => applyAction(table(2, 90), 0, { type: "expandShips", ships: [{ shipId: "missing-ship", cellId: "h-sea-3" }], pay: {} }),
  "неизвестный корабль даёт ошибку правил",
);
throws(
  () => applyAction(table(2, 91), 0, { type: "play", cardUid: "no-such-card", pay: {} }),
  "битая карта даёт ошибку правил",
);
throws(() => parseGameAction({ type: "expandShips", ships: "trade1" }), "битое действие не проходит разбор");
assert(parseGameAction({ type: "festival" }).type === "festival", "известное действие разбирается");
{
  const playTuck = parseGameAction({ type: "play", cardUid: "a0", pay: {}, choice: { tuck: ["b0"] } });
  assert(playTuck.type === "play" && playTuck.choice?.tuck?.join() === "b0", "розыгрыш карты сброса сохраняет выбранные карты");
}
assert(parseGameAction({ type: "scoreExpeditions", picks: [{ index: 0, half: "animal" }] }).type === "scoreExpeditions", "выбор экспедиций разбирается");
throws(() => parseGameAction({ type: "scoreExpeditions", picks: [{ index: 0, half: "ship" }] }), "битый выбор экспедиции не проходит разбор");

const firstSeats = new Set<number>();
for (const count of [2, 3, 4]) {
  for (let seed = 1; seed <= 40; seed++) {
    const lobby = createLobby(count, "Хост", seed);
    for (let seat = 1; seat < count; seat++) fillSeat(lobby, seat, `Игрок ${seat + 1}`, false);
    startGame(lobby);
    assert(lobby.current === lobby.startSeat, "первый ход принадлежит стартовому месту");
    assert(lobby.startSeat >= 0 && lobby.startSeat < count, "первый игрок выбирается среди мест стола");
    firstSeats.add(lobby.startSeat);
    for (let offset = 0; offset < count; offset++) {
      const seat = (lobby.startSeat + offset) % count;
      assert(lobby.players[seat].gold === offset, "стартовое золото идёт по кругу от первого игрока");
    }
    const again = createLobby(count, "Хост", seed);
    for (let seat = 1; seat < count; seat++) fillSeat(again, seat, `Игрок ${seat + 1}`, false);
    startGame(again);
    assert(again.startSeat === lobby.startSeat, "один и тот же сид даёт того же первого игрока");
  }
}
assert(firstSeats.size > 1, "первый игрок не всегда одно и то же место");

const peek = table(2, 90);
const hiredPeek = applyAction(peek, 0, { type: "hire", tiers: ["farmer"], pay: {} });
assert(hiredPeek.players[0].hand.length === peek.players[0].hand.length + 1, "найм даёт карту");
assert(!hiredPeek.canUndo, "взятую из колоды карту нельзя отменить");
throws(() => applyAction(hiredPeek, 0, { type: "undo" }), "отмена после взятия карты запрещена");
const festive = applyAction(peek, 0, { type: "festival" });
assert(festive.canUndo, "действие без новых карт можно отменить");
throws(() => applyAction(peek, 0, { type: "shiftEnd", cubes: [] }), "пустое окончание смены отклоняется");

let longTurn = table(2, 91);
longTurn.players[0].gold = 100;
for (let i = 0; i < 40; i++) {
  longTurn.players[0].home.farmer -= 1;
  longTurn.players[0].exhausted.farmer += 1;
  longTurn = applyAction(longTurn, 0, { type: "shiftEnd", cubes: [{ tier: "farmer", from: "exhausted" }] });
}
assert(longTurn.turnHistory.length === 20, "история отмен ограничена");

const fleet = table(2, 92);
fleet.players[0].cells.push({ id: "extra-coast", kind: "coast", tileUid: "yard-extra", coveredPrinted: false });
fleet.players[0].tiles.push({ uid: "yard-extra", defId: "yard1", kind: "shipyard", printed: false, workplaces: [], strength: 1 });
fleet.players[0].freeGoods = ["sails", "timber"];
let sameCell = "";
try {
  applyAction(fleet, 0, { type: "expandShips", ships: [{ shipId: "trade1", cellId: "h-sea-3" }, { shipId: "trade1", cellId: "h-sea-3" }], pay: {} });
} catch (error) {
  sameCell = error instanceof Error ? error.message : "";
}
assert(sameCell === "Каждому кораблю нужна своя клетка", "два корабля нельзя поставить в одну клетку");

const scrap = table(2, 93);
const oldShip = { uid: "ship-extra", defId: "trade1", kind: "ship" as const, shipKind: "trade" as const, printed: false, workplaces: [], tokens: 1, strength: 1 };
scrap.players[0].tiles.push(oldShip);
scrap.players[0].cells.find((cell) => cell.id === "h-sea-3")!.tileUid = oldShip.uid;
scrap.players[0].freeGoods = ["sails", "timber"];
const scrapped = applyAction(scrap, 0, { type: "expandShips", ships: [{ shipId: "trade1", cellId: "h-sea-3" }], pay: {}, removeUid: oldShip.uid });
assert(scrapped.supply.trade === scrap.supply.trade, "жетоны снятого корабля возвращаются в запас");

const away = table(3, 94);
const later = Date.now() + ABSENT_AFTER_MS + 1000;
assert(!canSkipAbsent(away, 1), "сразу пропускать нельзя");
assert(canSkipAbsent(away, 1, later), "через 10 минут другой игрок может пропустить ход");
assert(!canSkipAbsent(away, 0, later), "себя пропустить нельзя");
const skipped = skipAbsent(away, 1, later);
assert(skipped.current === 1, "после пропуска ход переходит дальше");

const stuck = table(2, 95);
stuck.phase = "scoring";
stuck.players[0].expeditions = ["e0"];
stuck.players[1].expeditions = ["e1"];
stuck.scoringReady = [true, false];
stuck.expeditionPicks = [[], null];
stuck.waitingSince = Date.now();
assert(!canSkipAbsent(stuck, 1, later), "кто сам не выбрал, других не торопит");
assert(skipAbsent(stuck, 0, later).phase === "finished", "подсчёт завершается без отсутствующего");

const shop = INDUSTRIES.find((item) => !item.printed && !item.costCubes && item.cost.length > 0 && !PRINTED.some((printed) => printed.output === item.output))!;
const build = { type: "expandIndustry" as const, industryId: shop.id, cellId: "h-coast-1", pay: {}, construction: true };
const closedLobby = createLobby(2, "Хост", 96);
fillSeat(closedLobby, 1, "Игрок 2", false);
setConstructionRule(closedLobby, true);
startGame(closedLobby, 0);
closedLobby.players[0].freeGoods = [...shop.cost];
const built = applyAction(closedLobby, 0, parseGameAction(build));
assert(built.players[0].tiles.some((tile) => tile.defId === shop.id && tile.underConstruction), "жетон «Стройка» лежит на новом здании");
assert(goodBuyOffers(built, 1, shop.output).length === 0, "под жетоном другие не покупают");
const theirTurn = applyAction(built, 0, { type: "endTurn" });
assert(goodBuyOffers(theirTurn, 1, shop.output).length === 0, "жетон держится на чужом ходу");
const back = applyAction(applyAction(theirTurn, 1, { type: "festival" }), 1, { type: "endTurn" });
assert(back.players[0].tiles.every((tile) => !tile.underConstruction), "в начале своего хода жетон снимается");
assert(goodBuyOffers(back, 1, shop.output).length === 1, "после круга здание снова доступно");
const open = applyAction(closedLobby, 0, { ...build, construction: false });
assert(goodBuyOffers(open, 1, shop.output).length === 1, "без жетона здание доступно сразу");
const noRule = table(2, 97);
noRule.players[0].freeGoods = [...shop.cost];
throws(() => applyAction(noRule, 0, build), "при выключенном правиле жетон положить нельзя");

const decks = bundledCatalog();
assert([...decks.basic, ...decks.advanced, ...decks.newWorldCards].every((card) => cardProblem(card) === null), "готовые колоды проходят проверку");
assert(cardProblem({ name: "Пустая" }) !== null, "карта без полей отклоняется");

finish("rules");
