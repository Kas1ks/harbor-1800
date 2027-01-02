"use client";

import { useState } from "react";
import { RivalStrip } from "@/components/table/RivalStrip";
import { RivalView } from "@/components/table/RivalView";
import type { PlayerState } from "@/game/types";

/** The table as a spectator sees it: every island can be opened, hands stay face down. */
export function SpectatorBoard({
  players,
  current,
  log,
}: {
  players: PlayerState[];
  current: number;
  log: string[];
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const shown = players.find((player) => player.seat === (picked ?? current)) ?? players[0];

  return (
    <div className="spectator-board">
      <RivalStrip title="Игроки" players={players} current={current} selected={shown?.seat} onOpen={setPicked} />
      {picked !== null && (
        <button type="button" className="spectator-follow" onClick={() => setPicked(null)}>Следить за тем, кто ходит</button>
      )}
      {shown && (
        <div className="spectator-island panel">
          <RivalView player={shown} theirTurn={current === shown.seat} />
        </div>
      )}
      <div className="spectator-log panel">
        <h2>Журнал</h2>
        <div className="log">{log.slice().reverse().map((line, i) => <div key={i}>{line}</div>)}</div>
      </div>
    </div>
  );
}
