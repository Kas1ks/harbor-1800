import { parseGameAction } from "./parseAction";
import { CARD_BY_ID, hiddenHandDeck, isHiddenHandCard } from "./data";
import { applyAction, buildScores, createLobby, fillSeat, planPayment, startGame, viewFor } from "./engine";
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

finish("rules");
