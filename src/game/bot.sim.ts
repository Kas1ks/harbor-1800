import { chooseBotAction, runBots } from "./bot";
import { buildScores, createLobby, cubeTotal, fillSeat, startGame } from "./engine";
import type { GameState } from "./types";

function snapshot(state: GameState) {
  return `${state.phase}:${state.turn}:${state.current}:${state.log.length}:${state.players.map((p) => `${p.hand.length}/${p.played.length}`).join("|")}`;
}

function play(seed: number, players: number) {
  const state = createLobby(players, "Хост", seed);
  for (let seat = 1; seat < players; seat++) fillSeat(state, seat, `Бот ${seat}`, true);
  startGame(state);
  state.players.forEach((player) => {
    player.isBot = true;
  });
  const started = Date.now();
  let next: GameState = state;
  let guard = 0;
  while ((next.phase === "playing" || next.phase === "scoring") && guard < 80) {
    guard += 1;
    const before = snapshot(next);
    next = runBots(next, 64);
    if (snapshot(next) === before) break;
  }
  const scores = (next.scores ?? buildScores(next)).map((line) => line.total);
  return {
    seed,
    players,
    stalled: next.phase === "playing" || next.phase === "scoring",
    turns: next.turn,
    ms: Date.now() - started,
    scores,
    newWorld: next.players.map((p) => p.newWorld.length),
    hands: next.players.map((p) => p.hand.length),
    expeditions: next.players.map((p) => `${p.expeditions.length}/${cubeTotal(p, "artisan") + cubeTotal(p, "engineer") + cubeTotal(p, "investor")}`),
    fireworks: next.players.filter((p) => p.fireworks).length,
    colony: next.objectives.includes("colony"),
    objectives: next.objectives,
  };
}

for (const seed of [3, 5, 8, 11, 19, 27, 31, 42]) {
  console.log(JSON.stringify(play(seed, 3)));
}

function fresh(seed: number) {
  const lobby = createLobby(2, "Хост", seed);
  fillSeat(lobby, 1, "Гость", false);
  startGame(lobby);
  return lobby;
}

const probes: Array<[string, GameState]> = [];
{
  const state = fresh(61);
  state.objectives = ["colony", "zoo", "museum", "people", "fleet"];
  state.players[0].hand = ["a0"];
  state.players[0].newWorld = ["nw1"];
  const explore = state.players[0].tiles.find((tile) => tile.shipKind === "explore");
  if (explore) explore.tokens = 2;
  for (const id of Object.keys(state.supply.industries)) state.supply.industries[id] = 0;
  probes.push(["colony-second", state]);
}
{
  const state = fresh(62);
  state.players[0].hand = ["a0"];
  const explore = state.players[0].tiles.find((tile) => tile.shipKind === "explore");
  if (explore) explore.tokens = 2;
  for (const id of Object.keys(state.supply.industries)) state.supply.industries[id] = 0;
  for (const id of Object.keys(state.supply.ships)) state.supply.ships[id] = 0;
  for (const id of Object.keys(state.supply.shipyards)) state.supply.shipyards[id] = 0;
  probes.push(["expedition-early", state]);
}
{
  const state = fresh(63);
  state.players[0].hand = ["a0"];
  state.players[0].home.artisan = 4;
  const explore = state.players[0].tiles.find((tile) => tile.shipKind === "explore");
  if (explore) explore.tokens = 2;
  for (const id of Object.keys(state.supply.industries)) state.supply.industries[id] = 0;
  for (const id of Object.keys(state.supply.ships)) state.supply.ships[id] = 0;
  for (const id of Object.keys(state.supply.shipyards)) state.supply.shipyards[id] = 0;
  probes.push(["expedition-ready", state]);
}
{
  const state = fresh(64);
  state.objectives = ["extra", "zoo", "museum", "people", "fleet"];
  state.players[0].gold = 3;
  state.players[0].hand = ["a0"];
  const explore = state.players[0].tiles.find((tile) => tile.shipKind === "explore");
  if (explore) explore.tokens = 3;
  for (const id of Object.keys(state.supply.industries)) state.supply.industries[id] = 0;
  probes.push(["extra-useless", state]);
}
{
  const state = fresh(65);
  state.players[0].hand = ["a0"];
  state.players[0].freeGoods = ["bricks", "goods", "bricks", "goods", "timber", "bricks"];
  state.players[0].home.artisan = 0;
  for (const id of Object.keys(state.supply.ships)) state.supply.ships[id] = 0;
  for (const id of Object.keys(state.supply.shipyards)) state.supply.shipyards[id] = 0;
  probes.push(["multi-hire", state]);
}
{
  const state = fresh(66);
  state.players[0].hand = ["a0"];
  state.players[0].freeGoods = ["coal", "goods", "coal", "goods", "coal", "goods"];
  state.players[0].home.artisan = 0;
  for (const id of Object.keys(state.supply.industries)) state.supply.industries[id] = 0;
  for (const id of Object.keys(state.supply.ships)) state.supply.ships[id] = 0;
  for (const id of Object.keys(state.supply.shipyards)) state.supply.shipyards[id] = 0;
  probes.push(["multi-upgrade", state]);
}

for (const [name, state] of probes) {
  console.log(name, JSON.stringify(chooseBotAction(state)));
}
