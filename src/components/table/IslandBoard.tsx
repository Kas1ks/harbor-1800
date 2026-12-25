"use client";

import { INDUSTRY_BY_ID, SHIPYARD_BY_ID, SHIP_BY_ID } from "@/game/data";
import { TokenIcons } from "@/game/icons";
import type { Cell, CellKind, PlacedTile, PlayerState } from "@/game/types";
import { IndustryTile } from "@/components/table/IndustryTile";

function kindLabel(kind: CellKind) {
  return kind === "sea" ? "Море" : kind === "coast" ? "Берег" : "Суша";
}

function tileName(tile: PlacedTile) {
  return INDUSTRY_BY_ID[tile.defId]?.name ?? SHIPYARD_BY_ID[tile.defId]?.name ?? SHIP_BY_ID[tile.defId]?.name ?? tile.defId;
}

function cellIndex(id: string) {
  const part = id.split("-").pop() ?? "0";
  return Number(part);
}

function byIndex(cells: Cell[]) {
  return [...cells].sort((a, b) => cellIndex(a.id) - cellIndex(b.id));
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
  if (industry) return <IndustryTile industry={industry} side="production" workplaces={tile.workplaces} />;
  return (
    <>
      <span className="cell-token">
        {yard && <ShipyardMark strength={yard.strength} />}
        {ship && <ShipMark kind={ship.kind} strength={ship.strength} />}
      </span>
      {tile.kind === "ship" && tile.shipKind ? (
        <TokenIcons kind={tile.shipKind} count={tile.tokens ?? 0} />
      ) : null}
    </>
  );
}

function IslandRow({
  kind,
  label,
  cells,
  player,
  selectedCell,
  selectedCells,
  onCell,
  canSelect,
  home = false,
}: {
  kind: CellKind;
  label: string;
  cells: Cell[];
  player: PlayerState;
  selectedCell: string;
  selectedCells: string[];
  onCell?: (id: string) => void;
  canSelect: boolean;
  home?: boolean;
}) {
  return (
    <div className={`island-row ${kind}`}>
      <div className="island-row-label">{label}</div>
      <div className={`island-cells${home || cells.length === 5 ? " cols-5" : " cols-fit"}`}>
        {cells.map((item) => {
          const tile = player.tiles.find((placed) => placed.uid === item.tileUid);
          const terrain = kindLabel(item.kind);
          const tip = tile ? `${tileName(tile)} · ${terrain}` : terrain;
          const selected = canSelect && (selectedCell === item.id || selectedCells.includes(item.id));
          const body = tile ? <CellFace tile={tile} /> : <span className="cell-kind">{terrain}</span>;
          const industry = tile ? INDUSTRY_BY_ID[tile.defId] : undefined;
          const className = `cell ${item.kind}${tile ? " filled" : " empty"}${industry ? " industry-cell" : ""}${selected ? " selected" : ""}`;
          return (
            <div key={item.id} className={className}>
              {canSelect ? (
                <button type="button" title={tip} aria-label={tip} aria-pressed={selected} onClick={() => onCell?.(item.id)}>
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
  );
}

export function IslandBoard({
  player,
  selectedCell = "",
  selectedCells = [],
  onCell,
  readOnly = false,
}: {
  player: PlayerState;
  selectedCell?: string;
  selectedCells?: string[];
  onCell?: (id: string) => void;
  readOnly?: boolean;
}) {
  const canSelect = !readOnly && !!onCell;
  const home = player.cells.filter((cell) => cell.id.startsWith("h-"));
  const homeLand = byIndex(home.filter((cell) => cell.kind === "land"));
  const extras = [...new Set(player.cells.filter((cell) => !cell.id.startsWith("h-")).map((cell) => cell.id.split("-")[0]))];
  const rowProps = { player, selectedCell, selectedCells, onCell, canSelect };
  const homeRow = { ...rowProps, home: true };

  return (
    <div className={`island island-mat${readOnly || !canSelect ? " readonly" : ""}`}>
      <div className="island-home">
        <IslandRow kind="land" label="Суша" cells={homeLand.slice(0, 5)} {...homeRow} />
        <IslandRow kind="land" label="Суша" cells={homeLand.slice(5, 10)} {...homeRow} />
        <IslandRow kind="coast" label="Берег" cells={byIndex(home.filter((cell) => cell.kind === "coast"))} {...homeRow} />
        <IslandRow kind="sea" label="Море" cells={byIndex(home.filter((cell) => cell.kind === "sea"))} {...homeRow} />
      </div>
      {extras.length > 0 && (
        <div className="island-extras">
          {extras.map((prefix) => {
            const cells = player.cells.filter((cell) => cell.id.startsWith(`${prefix}-`));
            return (
              <div className="island-extra" key={prefix}>
                <IslandRow kind="land" label="Суша" cells={byIndex(cells.filter((cell) => cell.kind === "land"))} {...rowProps} />
                <IslandRow kind="coast" label="Берег" cells={byIndex(cells.filter((cell) => cell.kind === "coast"))} {...rowProps} />
                <IslandRow kind="sea" label="Море" cells={byIndex(cells.filter((cell) => cell.kind === "sea"))} {...rowProps} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
