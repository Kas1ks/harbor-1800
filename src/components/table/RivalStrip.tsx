"use client";

import { INDUSTRY_BY_ID } from "@/game/data";
import { GoodIcon, TierIcon, TokenIcon } from "@/game/icons";
import type { CellKind, PlayerState } from "@/game/types";
import { TIERS } from "@/game/types";

const ROWS: CellKind[] = ["sea", "coast", "land"];

export function fleetStrength(player: PlayerState) {
  return player.tiles
    .filter((tile) => tile.kind === "ship")
    .reduce((sum, tile) => sum + (tile.strength ?? 0), 0);
}

export function openedIslandCount(player: PlayerState) {
  return player.oldWorld.length + player.newWorld.length;
}

export function MiniIsland({ player }: { player: PlayerState }) {
  return (
    <div className="mini-island" aria-hidden="true">
      {ROWS.map((kind) => (
        <div className={`mini-island-row ${kind}`} key={kind}>
          {player.cells.filter((cell) => cell.kind === kind).map((cell) => {
            const tile = player.tiles.find((item) => item.uid === cell.tileUid);
            const industry = tile ? INDUSTRY_BY_ID[tile.defId] : undefined;
            return (
              <span className={`mini-cell ${kind}${tile ? " filled" : ""}`} key={cell.id}>
                {industry ? <GoodIcon id={industry.output} /> : tile?.kind === "ship" ? "▲" : tile ? "■" : ""}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function RivalStrip({
  players,
  current,
  onOpen,
}: {
  players: PlayerState[];
  current: number;
  onOpen: (seat: number) => void;
}) {
  return (
    <div className="rival-strip panel">
      <h2>Соперники</h2>
      <div className="rival-strip-list">
        {players.map((player) => {
          const theirTurn = current === player.seat;
          return (
            <article className={`rival-chip${theirTurn ? " turn" : ""}`} key={player.seat}>
              <button type="button" className="rival-open" onClick={() => onOpen(player.seat)} aria-label={`Открыть остров ${player.name}`}>
                <span className="rival-name">
                  <b>{player.name}</b>
                  {theirTurn && <span className="rival-turn">ход</span>}
                </span>
                <MiniIsland player={player} />
              </button>
              <div className="rival-stats">
                <span className="stat"><TokenIcon kind="gold" /> {player.gold}</span>
                <span className="rival-residents">
                  {TIERS.map((tier) => (
                    <span className="stat" key={tier} title={tier}>
                      <TierIcon tier={tier} />
                      {player.home[tier]}
                    </span>
                  ))}
                </span>
                <span className="stat" title="Сила флота">флот {fleetStrength(player)}</span>
                <span className="stat">рука {player.hand.length}</span>
                <span className="stat">сыграно {player.played.length}</span>
                <span className="stat">острова {openedIslandCount(player)}</span>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
