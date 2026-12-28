"use client";

import { useEffect } from "react";
import { RECALL_COST } from "@/game/data";
import type { PlayerState, Tier } from "@/game/types";

export type ShiftRecall = { tier: Tier; from: "exhausted" | string; index?: number };

export function ShiftEndDialog({
  player,
  recalls,
  error,
  onCancel,
  onConfirm,
}: {
  player: PlayerState;
  recalls: ShiftRecall[];
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cost = recalls.reduce((sum, recall) => sum + RECALL_COST[recall.tier], 0);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="pay-hud panel" role="dialog" aria-labelledby="shift-end-title">
      <h3 id="shift-end-title">Конец смены</h3>
      <p className="action-hint">
        Нажмите на жителей на производствах, чтобы снять их с рабочих мест. Жителей из расхода можно вернуть на боковой панели.
        Выбрано: {recalls.length}. Стоимость: {cost} зол. У вас {player.gold}.
      </p>
      {error && <p className="error">{error}</p>}
      <div className="pay-hud-actions">
        <button type="button" onClick={onCancel}>Отмена</button>
        <button type="button" className="pay-confirm" disabled={recalls.length === 0 || cost > player.gold} onClick={onConfirm}>
          Отозвать
        </button>
      </div>
    </div>
  );
}
