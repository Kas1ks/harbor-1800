"use client";

import { useEffect, useRef, useState } from "react";
import { turnLimitLabel } from "@/game/social";

function formatRemain(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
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
    if (!active || !limitSec || !startedAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [active, limitSec, startedAt]);

  const remain = !active || !limitSec || !startedAt
    ? null
    : startedAt + limitSec * 1000 - (serverNow + (now - receivedAt));

  useEffect(() => {
    if (remain !== null && remain <= 0) expireRef.current?.();
  }, [remain]);

  if (!limitSec) return null;
  if (!active || remain === null) {
    return <span className="turn-timer idle">Таймер {turnLimitLabel(limitSec)}</span>;
  }

  const urgent = remain <= 15_000;
  return (
    <span className={`turn-timer${urgent ? " urgent" : ""}${mine ? " mine" : ""}`} role="timer" aria-live={urgent ? "assertive" : "off"}>
      {mine ? "Ваш ход" : "Ход"} · {formatRemain(remain)}
    </span>
  );
}
