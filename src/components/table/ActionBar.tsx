"use client";

import { OBJECTIVE_BY_ID } from "@/game/data";
import { TierIcon } from "@/game/icons";
import type { GameAction } from "@/game/types";

export function ActionBar({
  myTurn,
  selected,
  objectives,
  onAct,
}: {
  myTurn: boolean;
  selected: string;
  objectives: string[];
  onAct: (action: GameAction) => void;
}) {
  return (
    <div className="action-bar">
      <h3>Действия</h3>
      <div className="row">
        <button type="button" disabled={!myTurn || !selected} onClick={() => onAct({ type: "play", cardUid: selected, pay: {} })}>Разыграть карту</button>
        <button type="button" disabled={!myTurn || !selected} onClick={() => onAct({ type: "swap", cardUids: [selected] })}>Обменять карту</button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "hire", tiers: ["farmer"], pay: {} })}><TierIcon tier="farmer" /> Нанять</button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "hire", tiers: ["worker"], pay: {} })}><TierIcon tier="worker" /> Нанять</button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "hire", tiers: ["artisan"], pay: {} })}><TierIcon tier="artisan" /> Нанять</button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "hire", tiers: ["engineer"], pay: {} })}><TierIcon tier="engineer" /> Нанять</button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "hire", tiers: ["investor"], pay: {} })}><TierIcon tier="investor" /> Нанять</button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "upgrade", steps: [{ tier: "farmer", from: "home" }], pay: {} })}><TierIcon tier="farmer" /> → <TierIcon tier="worker" /></button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "upgrade", steps: [{ tier: "worker", from: "home" }], pay: {} })}><TierIcon tier="worker" /> → <TierIcon tier="artisan" /></button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "upgrade", steps: [{ tier: "artisan", from: "home" }], pay: {} })}><TierIcon tier="artisan" /> → <TierIcon tier="engineer" /></button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "upgrade", steps: [{ tier: "engineer", from: "home" }], pay: {} })}><TierIcon tier="engineer" /> → <TierIcon tier="investor" /></button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "oldWorld", pay: {} })}>Старый Свет</button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "newWorld" })}>Новый Свет</button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "expedition" })}>Экспедиция</button>
        <button type="button" disabled={!myTurn} onClick={() => onAct({ type: "festival" })}>Праздник</button>
      </div>
      <div className="row">
        {objectives.filter((id) => OBJECTIVE_BY_ID[id].effect && OBJECTIVE_BY_ID[id].kind.type !== "exploreAsTrade").map((id) => (
          <button key={id} type="button" disabled={!myTurn} onClick={() => onAct({ type: "objective", objectiveId: id, cardUid: selected || undefined })}>{OBJECTIVE_BY_ID[id].name}</button>
        ))}
      </div>
    </div>
  );
}
