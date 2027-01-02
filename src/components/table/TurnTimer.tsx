"use client";

import { useEffect, useRef, useState } from "react";
import { turnLimitLabel } from "@/game/social";

export function formatClock(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function TurnTimer({
  limitSec,
  startedAt,
  serverNow,
  receivedAt,
  active,
  mine,
  onExpire,
}: {
  limitSec: number;
  startedAt: number | null;
  serverNow: number;
  receivedAt: number;
  active: boolean;
  mine: boolean;
  onExpire?: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const expireRef = useRef(onExpire);
  expireRef.current = onExpire;

  useEffect(() => {
    if (!active || !startedAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [active, startedAt]);

  const elapsed = !active || !startedAt ? null : Math.max(0, serverNow + (now - receivedAt) - startedAt);
  const remain = elapsed === null || !limitSec ? null : limitSec * 1000 - elapsed;

  useEffect(() => {
    if (remain !== null && remain <= 0) expireRef.current?.();
  }, [remain]);

  if (elapsed === null) {
    return limitSec ? <span className="turn-timer idle">Таймер {turnLimitLabel(limitSec)}</span> : null;
  }

  const urgent = remain !== null && remain <= 15_000;
  return (
    <span className={`turn-timer${urgent ? " urgent" : ""}${mine ? " mine" : ""}`} role="timer" aria-live={urgent ? "assertive" : "off"}>
      {mine ? "Ваш ход" : "Ход"} · {formatClock(Math.floor(elapsed / 1000))}
      {remain !== null && ` · осталось ${formatClock(Math.max(0, Math.ceil(remain / 1000)))}`}
    </span>
  );
}
