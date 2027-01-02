"use client";

import { shipTokenCount } from "@/components/table/PlayerSide";
import { TierIcon, TokenIcon } from "@/game/icons";
import type { PlayerState } from "@/game/types";
import { TIERS } from "@/game/types";

export function RivalStrip({
  players,
  current,
  onOpen,
  title = "Соперники",
  selected,
}: {
  players: PlayerState[];
  current: number;
  onOpen: (seat: number) => void;
  title?: string;
  selected?: number;
}) {
  return (
    <div className="rival-strip panel">
      <h2>{title}</h2>
      <div className="rival-strip-list">
        {players.map((player) => {
          const theirTurn = current === player.seat;
          return (
            <button
              type="button"
              className={`rival-chip${theirTurn ? " turn" : ""}${selected === player.seat ? " selected" : ""}`}
              key={player.seat}
              onClick={() => onOpen(player.seat)}
              aria-label={`Открыть остров ${player.name}`}
            >
              <span className="rival-name">
                <b>{player.name}</b>
                {theirTurn && <span className="rival-turn">ход</span>}
              </span>
              <span className="rival-stats">
                <span className="stat"><TokenIcon kind="gold" /> {player.gold}</span>
                <span className="rival-residents">
                  {TIERS.map((tier) => (
                    <span className="stat" key={tier} title={tier}>
                      <TierIcon tier={tier} />
                      {player.home[tier]}
                    </span>
                  ))}
                </span>
                <span className="stat" title="Торговля"><TokenIcon kind="trade" /> {shipTokenCount(player, "trade", true)}</span>
                <span className="stat" title="Исследование"><TokenIcon kind="explore" /> {shipTokenCount(player, "explore", true)}</span>
                <span className="stat">рука {player.hand.length}</span>
                {player.fireworks && <span className="stat">фейерверк</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
