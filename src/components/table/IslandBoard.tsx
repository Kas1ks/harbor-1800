"use client";

import { INDUSTRY_BY_ID, SHIPYARD_BY_ID, SHIP_BY_ID } from "@/game/data";
import { GoodIcon, TierIcon, TokenIcons } from "@/game/icons";
import type { CellKind, PlayerState } from "@/game/types";

const ROWS: { kind: CellKind; label: string }[] = [
  { kind: "sea", label: "Море" },
  { kind: "coast", label: "Берег" },
  { kind: "land", label: "Суша" },
];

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
  return (
    <div className={`island${readOnly ? " readonly" : ""}`}>
      {ROWS.map((row) => (
        <div className={`island-row ${row.kind}`} key={row.kind}>
          <div className="island-row-label">{row.label}</div>
          <div className="island-cells">
            {player.cells.filter((item) => item.kind === row.kind).map((item) => {
              const tile = player.tiles.find((t) => t.uid === item.tileUid);
              const kindLabel = item.kind === "sea" ? "море" : item.kind === "coast" ? "берег" : "суша";
              const industry = tile ? INDUSTRY_BY_ID[tile.defId] : undefined;
              const yard = tile ? SHIPYARD_BY_ID[tile.defId] : undefined;
              const ship = tile ? SHIP_BY_ID[tile.defId] : undefined;
              const label = tile ? (industry?.name ?? yard?.name ?? ship?.name ?? tile.defId) : kindLabel;
              const selected = !readOnly && selectedCell === item.id;
              const body = (
                <>
                  <span className="cell-label">
                    {industry && <GoodIcon id={industry.output} />}
                    {label}
                  </span>
                  {tile?.workplaces?.length ? (
                    <span className="icons">
                      {tile.workplaces.map((place, index) => (
                        <span className="workplace" key={index}>
                          {place.cube ? <TierIcon tier={place.cube} /> : <TierIcon tier={place.need} />}
                        </span>
                      ))}
                    </span>
                  ) : null}
                  {tile?.kind === "ship" && tile.shipKind ? (
                    <TokenIcons kind={tile.shipKind} count={tile.tokens ?? 0} />
                  ) : null}
                </>
              );
              return (
                <div key={item.id} className={`cell ${item.kind}${selected ? " selected" : ""}`}>
                  {readOnly || !onCell ? (
                    <div className="cell-body">{body}</div>
                  ) : (
                    <button type="button" onClick={() => onCell(item.id)}>{body}</button>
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
