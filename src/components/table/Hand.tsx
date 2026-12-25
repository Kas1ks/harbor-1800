"use client";

import { CARD_BY_ID } from "@/game/data";
import { CardCost, ResidentCard } from "@/components/table/ResidentCard";

export { CardCost };

export function Hand({
  cards,
  selected,
  onSelect,
}: {
  cards: string[];
  selected: string[];
  onSelect: (id: string) => void;
}) {
  return (
    <div className="hand">
      <h3>Рука</h3>
      <div className="cards">
        {cards.map((id) => {
          const card = CARD_BY_ID[id];
          if (!card) return <div className="card" key={id}>Скрытая карта</div>;
          const picked = selected.includes(id);
          return (
            <button
              key={id}
              type="button"
              className={`card-pick ${picked ? "selected" : ""}`}
              onClick={() => onSelect(id)}
              aria-pressed={picked}
              aria-label={card.name}
            >
              <ResidentCard card={card} selected={picked} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
