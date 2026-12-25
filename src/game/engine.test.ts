import { applyAction, createLobby, fillSeat, planPayment, startGame } from "./engine";
import { runBots } from "./bot";

function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
}

const lobby = createLobby(2, "Хост", 7);
fillSeat(lobby, 1, "Гость", false);
startGame(lobby);
assert(lobby.phase === "playing", "игра должна начаться");
assert(lobby.players[0].hand.length === 9, "стартовая рука 9 карт");
assert(lobby.players[0].home.farmer === 4, "4 фермера");

const timberPlan = planPayment(lobby, 0, { goods: ["timber"], cubes: {}, trade: 0, explore: 0, gold: 0 });
assert(timberPlan.ok, "древесину можно произвести");

const expeditionPlan = planPayment(lobby, 0, { goods: [], cubes: {}, trade: 0, explore: 0, expedition: 1, gold: 0 });
assert(expeditionPlan.ok, "жетон экспедиции можно оплатить жетоном исследования");

const state = applyAction(lobby, 0, { type: "expandIndustry", industryId: "bread", cellId: "h-land-3", pay: {} });
assert(state.players[0].tiles.some((t) => t.defId === "bread"), "хлеб построен");

const bots = createLobby(3, "Хост", 11);
startGame(bots);
bots.players.forEach((p) => {
  p.isBot = true;
});
const after = runBots(bots, 30);
assert(after.turn > bots.turn, "боты делают ходы");
assert(after.players.every((p) => p.hand.length + p.played.length >= 9), "карты не пропадают");
console.log("ok", after.turn, after.players.map((p) => `${p.played.length}/${p.hand.length}`).join(" "));
