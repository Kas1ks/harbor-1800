import { TierIcon, TokenIcon } from "@/game/icons";
import type { GameState } from "@/game/types";
import { TIERS } from "@/game/types";

export function SupplyBoard({
  supply,
  decks,
  oldWorldDeck,
  newWorldDeck,
}: {
  supply: GameState["supply"];
  decks: GameState["decks"];
  oldWorldDeck: string[];
  newWorldDeck: string[];
}) {
  return (
    <div className="supply-board">
      <h3>Общий запас</h3>
      <div className="row">
        <span className="stat"><TokenIcon kind="gold" /> {supply.gold}</span>
        <span className="stat"><TokenIcon kind="trade" /> {supply.trade}</span>
        <span className="stat"><TokenIcon kind="explore" /> {supply.explore}</span>
      </div>
      <div className="row">
        {TIERS.map((tier) => (
          <span className="stat" key={tier}><TierIcon tier={tier} /> {supply.cubes[tier]}</span>
        ))}
      </div>
      <p>
        Колоды: базовые {decks.basic.length}, продвинутые {decks.advanced.length}, Новый Свет {decks.newWorld.length}, экспедиции {decks.expedition.length}, острова Старого Света {oldWorldDeck.length}, острова Нового Света {newWorldDeck.length}.
      </p>
    </div>
  );
}
