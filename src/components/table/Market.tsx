"use client";

import type { ReactNode } from "react";
import { buildCostText, cubeCostList, INDUSTRY_BY_ID, MARKET_BOARD, SHIP_BY_ID, SHIPYARD_BY_ID } from "@/game/data";
import { GoodIcons, ShipIcon, TierIcon, YardIcon } from "@/game/icons";
import type { CellKind, Supply, Tier } from "@/game/types";
import { IndustryTile } from "@/components/table/IndustryTile";

const LEVEL = ["", "I", "II", "III"] as const;

export function Market({
  supply,
  selectedKind,
  selectedShipReady,
  canBuild,
  shipSlotsLeft,
  onIndustry,
  onShipyard,
  onShip,
}: {
  supply: Supply;
  selectedKind: CellKind | null;
  selectedShipReady: boolean;
  canBuild: boolean;
  shipSlotsLeft: number;
  onIndustry: (industryId: string) => void;
  onShipyard: (shipyardId: string) => void;
  onShip: (shipId: string) => void;
}) {
  return (
    <div className="market">
      <h3>Рынок построек</h3>
      <p>Строительство: одно здание сразу или несколько кораблей. Во время стройки можно вернуть один построенный жетон на рынок. Корабль ставится на свободное море или вместо своего построенного корабля, лимит — число верфей. Остаток на стопке общий для всех игроков.</p>
      <div className="market-board-scroll">
        <div className="market-board">
          {MARKET_BOARD.flatMap((row, rowIndex) =>
            row.map((cell, columnIndex) => {
              const key = `${rowIndex}-${columnIndex}`;
              if (cell.kind === "industry") {
                const item = INDUSTRY_BY_ID[cell.id];
                const remaining = supply.industries[item.id] ?? 0;
                const fits = selectedKind === "land" || selectedKind === "coast";
                const costText = buildCostText(item.cost, item.costCubes);
                return (
                  <button
                    key={key}
                    type="button"
                    className={`${tokenClass(remaining, selectedKind, fits)} industry`}
                    disabled={!canBuild || remaining <= 0}
                    title={`${item.name}. ${costText}. Осталось ${remaining}`}
                    aria-label={`${item.name}. ${costText}. Осталось ${remaining}`}
                    onClick={() => onIndustry(item.id)}
                  >
                    <IndustryTile industry={item} side="blueprint" remaining={remaining} />
                  </button>
                );
              }
              if (cell.kind === "shipyard") {
                const yard = SHIPYARD_BY_ID[cell.id];
                const remaining = supply.shipyards[yard.id] ?? 0;
                return (
                  <MarketToken
                    key={key}
                    kind="shipyard"
                    name={yard.name}
                    cost={yard.cost}
                    costCubes={yard.costCubes}
                    remaining={remaining}
                    selectedKind={selectedKind}
                    canBuild={canBuild}
                    fits={selectedKind === "coast"}
                    onClick={() => onShipyard(yard.id)}
                  >
                    <span className="market-mark">
                      <YardIcon id={yard.id} />
                      <span className="market-level">{LEVEL[yard.strength]}</span>
                    </span>
                  </MarketToken>
                );
              }
              const ship = SHIP_BY_ID[cell.id];
              const remaining = supply.ships[ship.id] ?? 0;
              const fits = selectedKind === "sea" && selectedShipReady && shipSlotsLeft > 0;
              return (
                <MarketToken
                  key={key}
                  kind="ship"
                  name={ship.name}
                  cost={ship.cost}
                  costCubes={ship.costCubes}
                  remaining={remaining}
                  selectedKind={selectedKind}
                  canBuild={canBuild && shipSlotsLeft > 0}
                  fits={fits}
                  onClick={() => onShip(ship.id)}
                >
                  <span className="market-mark">
                    <ShipIcon id={ship.id} />
                    <span className="market-level">{LEVEL[ship.strength]}</span>
                  </span>
                </MarketToken>
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
}

function MarketToken({
  kind,
  name,
  cost,
  costCubes,
  remaining,
  selectedKind,
  canBuild,
  fits,
  onClick,
  children,
}: {
  kind: "ship" | "shipyard";
  name: string;
  cost: string[];
  costCubes?: Partial<Record<Tier, number>>;
  remaining: number;
  selectedKind: CellKind | null;
  canBuild: boolean;
  fits: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  const cubes = cubeCostList(costCubes);
  const costText = buildCostText(cost, costCubes);
  const costCount = cost.length + cubes.length;
  return (
    <button
      type="button"
      className={`${tokenClass(remaining, selectedKind, fits)} ${kind}`}
      disabled={!canBuild || remaining <= 0}
      title={`${name}. ${costText}. Осталось ${remaining}`}
      aria-label={`${name}. ${costText}. Осталось ${remaining}`}
      onClick={onClick}
    >
      <span className={`market-cost${costCount > 3 ? " many" : ""}`}>
        {costCount
          ? (
            <>
              <GoodIcons goods={cost} />
              {cubes.map((tier, index) => <TierIcon key={`${tier}-${index}`} tier={tier} />)}
            </>
          )
          : <span className="market-free">бесплатно</span>}
      </span>
      {children}
      <span className="remain">{remaining}</span>
    </button>
  );
}

function tokenClass(remaining: number, selectedKind: CellKind | null, fits: boolean) {
  const parts = ["market-token"];
  if (remaining <= 0) parts.push("empty");
  if (selectedKind) parts.push(fits ? "fit" : "dim");
  return parts.join(" ");
}

