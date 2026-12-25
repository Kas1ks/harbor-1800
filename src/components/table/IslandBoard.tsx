"use client";

import { INDUSTRY_BY_ID, SHIPYARD_BY_ID, SHIP_BY_ID } from "@/game/data";
import { GoodIcon, TierIcon, TokenIcons } from "@/game/icons";
import type { CellKind, PlacedTile, PlayerState } from "@/game/types";

const ROWS: { kind: CellKind; label: string }[] = [
  { kind: "sea", label: "Море" },
  { kind: "coast", label: "Берег" },
  { kind: "land", label: "Суша" },
];

function kindLabel(kind: CellKind) {
  return kind === "sea" ? "Море" : kind === "coast" ? "Берег" : "Суша";
}

function tileName(tile: PlacedTile) {
  return INDUSTRY_BY_ID[tile.defId]?.name ?? SHIPYARD_BY_ID[tile.defId]?.name ?? SHIP_BY_ID[tile.defId]?.name ?? tile.defId;
}

function ShipyardMark({ strength }: { strength: number }) {
  const label = `Верфь ${strength}`;
  return (
    <svg className="icon cell-mark" viewBox="0 0 32 32" role="img" aria-label={label}>
      <title>{label}</title>
      <rect x="1" y="1" width="30" height="30" rx="7" fill="#c9b48a" stroke="#2a241c" strokeWidth="1.2" />
      <path d="M6 20h20l-2 5H8Z" fill="#5b4632" />
      <path d="M9 20V12h14v8" fill="none" stroke="#5b4632" strokeWidth="1.6" />
      <path d="M12 12V8h8v4" fill="#8a6a3a" />
      <text x="16" y="18" textAnchor="middle" fontSize="9" fontWeight="700" fill="#2a241c">{strength}</text>
    </svg>
  );
}

function ShipMark({ kind, strength }: { kind: "trade" | "explore"; strength: number }) {
  const label = kind === "trade" ? "Торговый корабль" : "Исследовательский корабль";
  const hull = kind === "trade" ? "#b87333" : "#6d7882";
  return (
    <svg className="icon cell-mark" viewBox="0 0 32 32" role="img" aria-label={label}>
      <title>{label}</title>
      <rect x="1" y="1" width="30" height="30" rx="7" fill="#d5e4ea" stroke="#2a241c" strokeWidth="1.2" />
      <path d="M6 20h20l-3 5H9Z" fill={hull} />
      <path d="M16 8v12" stroke="#5b4632" strokeWidth="1.5" />
      <path d="M16 9c6 2 7 7 0 10Z" fill="#f4efe4" stroke="#6d7d86" />
      <text x="24" y="12" textAnchor="middle" fontSize="8" fontWeight="700" fill="#2a241c">{strength}</text>
    </svg>
  );
}

function CellFace({ tile }: { tile: PlacedTile }) {
  const industry = INDUSTRY_BY_ID[tile.defId];
  const yard = SHIPYARD_BY_ID[tile.defId];
  const ship = SHIP_BY_ID[tile.defId];
  return (
    <>
      <span className="cell-token">
        {industry && <GoodIcon id={industry.output} />}
        {yard && <ShipyardMark strength={yard.strength} />}
        {ship && <ShipMark kind={ship.kind} strength={ship.strength} />}
      </span>
      {tile.workplaces?.length ? (
        <span className="cell-workers">
          {tile.workplaces.map((place, index) => (
            <span className={`workplace${place.cube ? " filled" : ""}`} key={index}>
              <TierIcon tier={place.cube ?? place.need} />
            </span>
          ))}
        </span>
      ) : null}
      {tile.kind === "ship" && tile.shipKind ? (
        <TokenIcons kind={tile.shipKind} count={tile.tokens ?? 0} />
      ) : null}
    </>
  );
}

export function IslandBoard({
  player,
  selectedCell = "",
  onCell,
  readOnly = false,
}: {
  player: PlayerState;
  selectedCell?: string;
  onCell?: (id: string) => void;
  readOnly?: boolean;
}) {
  const canSelect = !readOnly && !!onCell;
  return (
    <div className={`island island-mat${readOnly || !canSelect ? " readonly" : ""}`}>
      {ROWS.map((row) => (
        <div className={`island-row ${row.kind}`} key={row.kind}>
          <div className="island-row-label">{row.label}</div>
          <div className="island-cells">
            {player.cells.filter((item) => item.kind === row.kind).map((item) => {
              const tile = player.tiles.find((placed) => placed.uid === item.tileUid);
              const terrain = kindLabel(item.kind);
              const tip = tile ? `${tileName(tile)} · ${terrain}` : terrain;
              const selected = canSelect && selectedCell === item.id;
              const body = tile ? <CellFace tile={tile} /> : <span className="cell-kind">{terrain}</span>;
              const className = `cell ${item.kind}${tile ? " filled" : " empty"}${selected ? " selected" : ""}`;
              return (
                <div key={item.id} className={className}>
                  {canSelect ? (
                    <button type="button" title={tip} aria-label={tip} aria-pressed={selected} onClick={() => onCell(item.id)}>
                      {body}
                    </button>
                  ) : (
                    <div className="cell-body" title={tip} aria-label={tip}>
                      {body}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
