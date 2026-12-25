"use client";

import type { ReactNode } from "react";
import { GOOD_NAME, INDUSTRY_BY_ID, MARKET_BOARD, SHIP_BY_ID, SHIPYARD_BY_ID } from "@/game/data";
import { GoodIcons } from "@/game/icons";
import type { CellKind, Supply } from "@/game/types";
import { IndustryTile } from "@/components/table/IndustryTile";

const LEVEL = ["", "I", "II", "III"] as const;

export function Market({
  supply,
  selectedKind,
  selectedEmpty,
  canBuild,
  shipSlotsLeft,
  onIndustry,
  onShipyard,
  onShip,
}: {
  supply: Supply;
  selectedKind: CellKind | null;
  selectedEmpty: boolean;
  canBuild: boolean;
  shipSlotsLeft: number;
  onIndustry: (industryId: string) => void;
  onShipyard: (shipyardId: string) => void;
  onShip: (shipId: string) => void;
}) {
  return (
    <div className="market">
      <h3>Рынок построек</h3>
      <p>Строительство: одно здание сразу или несколько кораблей. Корабль ставится на свободное море, лимит — число верфей. Остаток на стопке общий для всех игроков.</p>
      <div className="market-board-scroll">
        <div className="market-board">
          {MARKET_BOARD.flatMap((row, rowIndex) =>
            row.map((cell, columnIndex) => {
              const key = `${rowIndex}-${columnIndex}`;
              if (cell.kind === "industry") {
                const item = INDUSTRY_BY_ID[cell.id];
                const remaining = supply.industries[item.id] ?? 0;
                const fits = selectedKind === "land" || selectedKind === "coast";
                const costText = item.cost.length ? item.cost.map((id) => GOOD_NAME[id] ?? id).join(", ") : "бесплатно";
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
                    name={yard.name}
                    cost={yard.cost}
                    remaining={remaining}
                    selectedKind={selectedKind}
                    canBuild={canBuild}
                    fits={selectedKind === "coast"}
                    onClick={() => onShipyard(yard.id)}
                  >
                    <span className="market-mark">
                      <YardMark />
                      <span className="market-level">{LEVEL[yard.strength]}</span>
                    </span>
                  </MarketToken>
                );
              }
              const ship = SHIP_BY_ID[cell.id];
              const remaining = supply.ships[ship.id] ?? 0;
              const fits = selectedKind === "sea" && selectedEmpty && shipSlotsLeft > 0;
              return (
                <MarketToken
                  key={key}
                  name={ship.name}
                  cost={ship.cost}
                  remaining={remaining}
                  selectedKind={selectedKind}
                  canBuild={canBuild && shipSlotsLeft > 0}
                  fits={fits}
                  onClick={() => onShip(ship.id)}
                >
                  <span className="market-mark">
                    <ShipMark kind={ship.kind} />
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
  name,
  cost,
  remaining,
  selectedKind,
  canBuild,
  fits,
  onClick,
  children,
}: {
  name: string;
  cost: string[];
  remaining: number;
  selectedKind: CellKind | null;
  canBuild: boolean;
  fits: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  const costText = cost.length ? cost.map((id) => GOOD_NAME[id] ?? id).join(", ") : "бесплатно";
  return (
    <button
      type="button"
      className={tokenClass(remaining, selectedKind, fits)}
      disabled={!canBuild || remaining <= 0}
      title={`${name}. ${costText}. Осталось ${remaining}`}
      aria-label={`${name}. ${costText}. Осталось ${remaining}`}
      onClick={onClick}
    >
      {children}
      <span className="market-cost">
        {cost.length ? <GoodIcons goods={cost} /> : <span className="market-free">бесплатно</span>}
      </span>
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

function YardMark() {
  return (
    <svg className="icon market-yard-icon" viewBox="0 0 32 32" role="img" aria-label="Верфь">
      <title>Верфь</title>
      <rect x="1" y="1" width="30" height="30" rx="7" fill="#c9b48a" stroke="#2a241c" strokeWidth="1.2" />
      <path d="M5 22h22l-3 5H8Z" fill="#6d4a28" />
      <rect x="8" y="18" width="16" height="4" fill="#8a5a2b" />
      <path d="M16 7v14" stroke="#3d3026" strokeWidth="1.8" />
      <path d="M16 8h9l-2 4h-7Z" fill="#b6843d" />
      <rect x="11" y="20" width="4" height="2" fill="#d9cbb3" />
    </svg>
  );
}

function ShipMark({ kind }: { kind: "trade" | "explore" }) {
  const trade = kind === "trade";
  const label = trade ? "Торговый корабль" : "Исследовательский корабль";
  return (
    <svg className="icon market-ship-icon" viewBox="0 0 32 32" role="img" aria-label={label}>
      <title>{label}</title>
      <rect x="1" y="1" width="30" height="30" rx="7" fill={trade ? "#d7c4a0" : "#c5d4dc"} stroke="#2a241c" strokeWidth="1.2" />
      <path d="M6 20h20l-3 5H9Z" fill={trade ? "#7a4a1e" : "#3d4f5a"} />
      <path d="M16 7v13" stroke="#2a241c" strokeWidth="1.6" />
      <path d="M16 8c7 2 8 8 0 11Z" fill={trade ? "#f4efe4" : "#e8eef2"} stroke="#6d7d86" />
      {trade ? <rect x="11" y="18" width="10" height="3" fill="#b6843d" /> : <circle cx="22" cy="12" r="2.2" fill="#4d6d7c" />}
    </svg>
  );
}
