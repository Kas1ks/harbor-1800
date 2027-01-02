"use client";

import { useEffect, useState } from "react";
import { formatClock } from "@/components/table/TurnTimer";
import type { PlayerState } from "@/game/types";

/** Total time each player has spent on their turns, the running turn included. */
export function PlayTimes({
  players,
  current,
  startedAt,
  serverNow,
  receivedAt,
}: {
  players: PlayerState[];
  current: number;
  startedAt: number | null;
  serverNow: number;
  receivedAt: number;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!startedAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [startedAt]);

  const running = startedAt ? Math.max(0, serverNow + (now - receivedAt) - startedAt) : 0;

  return (
    <details className="play-times">
      <summary>Общее время</summary>
      <ul>
        {players.map((player) => (
          <li key={player.seat}>
            <span>{player.name}</span>
            <span>{formatClock(Math.floor(((player.timeMs ?? 0) + (player.seat === current ? running : 0)) / 1000))}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
