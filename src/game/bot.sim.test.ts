import { runBots } from "./bot";
import { createLobby, fillSeat, startGame } from "./engine";
import { assert, finish } from "./assert";

for (const [seed, players] of [[3, 3], [11, 4]] as const) {
  const state = createLobby(players, "Хост", seed);
  for (let seat = 1; seat < players; seat++) fillSeat(state, seat, `Бот ${seat}`, true);
  startGame(state);
  state.players.forEach((player) => {
    player.isBot = true;
  });
  let next = state;
  let guard = 0;
  while ((next.phase === "playing" || next.phase === "scoring") && guard < 8) {
    guard += 1;
    const before = next.turn;
    next = runBots(next, 16);
    if (next.turn === before && next.phase === "playing") break;
  }
  assert(next.turn > state.turn, `симуляция на ${players} игроков делает ходы`);
  assert(next.players.every((player) => player.hand.length + player.played.length >= 9), `симуляция на ${players} игроков не теряет карты`);
}

finish("bot.sim");
