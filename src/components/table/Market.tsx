"use client";

import { INDUSTRIES, SHIPS, SHIPYARDS } from "@/game/data";
import { GoodIcon, GoodIcons } from "@/game/icons";
import type { CellKind, Supply } from "@/game/types";

export function Market({
  supply,
  selectedKind,
  canBuild,
  onIndustry,
  onShipyard,
  onShip,
}: {
  supply: Supply;
  selectedKind: CellKind | null;
  canBuild: boolean;
  onIndustry: (industryId: string) => void;
  onShipyard: (shipyardId: string) => void;
  onShip: (shipId: string) => void;
}) {
  return (
    <div className="market">
      <h3>Рынок построек</h3>
      <p>Сначала выберите клетку на острове, затем жетон. Остаток на стопке общий для всех игроков.</p>
      <h4>Производства</h4>
      <div className="row">
        {INDUSTRIES.map((item) => {
          const remaining = supply.industries[item.id] ?? 0;
          const fits = selectedKind === "land" || selectedKind === "coast";
          return (
            <button
              key={item.id}
              type="button"
              className={stackClass(remaining, selectedKind, fits)}
              disabled={!canBuild || remaining <= 0}
              onClick={() => onIndustry(item.id)}
            >
              <span className="stat">
                <GoodIcon id={item.output} />
                {item.name}{" "}
                {item.cost.length ? <GoodIcons goods={item.cost} /> : "бесплатно"}
                <span className="remain">{remaining}</span>
              </span>
            </button>
          );
        })}
      </div>
      <h4>Верфи</h4>
      <div className="row">
        {SHIPYARDS.map((yard) => {
          const remaining = supply.shipyards[yard.id] ?? 0;
          const fits = selectedKind === "coast";
          return (
            <button
              key={yard.id}
              type="button"
              className={stackClass(remaining, selectedKind, fits)}
              disabled={!canBuild || remaining <= 0}
              onClick={() => onShipyard(yard.id)}
            >
              <span className="stat">
                {yard.name}{" "}
                {yard.cost.length ? <GoodIcons goods={yard.cost} /> : "бесплатно"}
                <span className="remain">{remaining}</span>
              </span>
            </button>
          );
        })}
      </div>
      <h4>Корабли</h4>
      <div className="row">
        {SHIPS.map((ship) => {
          const remaining = supply.ships[ship.id] ?? 0;
          const fits = selectedKind === "sea";
          return (
            <button
              key={ship.id}
              type="button"
              className={stackClass(remaining, selectedKind, fits)}
              disabled={!canBuild || remaining <= 0}
              onClick={() => onShip(ship.id)}
            >
              <span className="stat">
                {ship.name}{" "}
                <GoodIcons goods={ship.cost} />
                <span className="remain">{remaining}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function stackClass(remaining: number, selectedKind: CellKind | null, fits: boolean) {
  const parts = ["market-stack"];
  if (remaining <= 0) parts.push("empty");
  if (selectedKind) parts.push(fits ? "fit" : "dim");
  return parts.join(" ");
}
