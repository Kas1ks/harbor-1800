"use client";

import { CARD_BY_ID } from "@/game/data";
import { GoodIcons, TierIcon, TokenIcons } from "@/game/icons";
import type { CardDef, Tier } from "@/game/types";
import { TIERS } from "@/game/types";

export function CardCost({ card }: { card: CardDef }) {
  const cubes = TIERS.flatMap((tier) => Array.from({ length: card.costCubes[tier] ?? 0 }, () => tier));
  return (
    <div className="icons">
      <GoodIcons goods={card.costGoods} />
      {cubes.map((tier, index) => <TierIcon key={`${tier}-${index}`} tier={tier as Tier} />)}
      <TokenIcons kind="trade" count={card.costTrade ?? 0} />
      <TokenIcons kind="explore" count={card.costExplore ?? 0} />
    </div>
  );
}

export function Hand({
  cards,
  selected,
  onSelect,
}: {
  cards: string[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="hand">
      <h3>Рука</h3>
      <div className="cards">
        {cards.map((id) => {
          const card = CARD_BY_ID[id];
          if (!card) return <div className="card" key={id}>Скрытая карта</div>;
          return (
            <button
              key={id}
              type="button"
              className={`card ${selected === id ? "selected" : ""}`}
              onClick={() => onSelect(id)}
            >
              <b>{card.name}</b>
              <div>{card.points} очк.</div>
              <CardCost card={card} />
              <div>{card.effectText}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
