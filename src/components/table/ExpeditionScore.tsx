"use client";

import { useEffect, useMemo, useState } from "react";
import { ExpeditionCard } from "@/components/table/ExpeditionCard";
import { EXPEDITION_BY_ID, OBJECTIVE_BY_ID } from "@/game/data";
import { bestExpeditionPicks, cubeTotal } from "@/game/engine";
import { TierIcon } from "@/game/icons";
import type { ExpeditionHalf, ExpeditionPick, GameState, PlayerState, Tier } from "@/game/types";
import { TIER_LABEL } from "@/game/types";

const SCORE_TIERS: Tier[] = ["artisan", "engineer", "investor"];

function pickKey(pick: ExpeditionPick): string {
  return `${pick.index}:${pick.half}`;
}

function hasPick(picks: ExpeditionPick[], index: number, half: ExpeditionHalf): boolean {
  return picks.some((pick) => pick.index === index && pick.half === half);
}

function usedCubes(player: PlayerState, picks: ExpeditionPick[]): Record<Tier, number> {
  const used = { farmer: 0, worker: 0, artisan: 0, engineer: 0, investor: 0 };
  for (const pick of picks) {
    const card = EXPEDITION_BY_ID[player.expeditions[pick.index] ?? ""];
    if (!card) continue;
    used[pick.half === "animal" ? card.animalTier : card.artifactTier] += 1;
  }
  return used;
}

function previewPoints(state: GameState, player: PlayerState, picks: ExpeditionPick[]): number {
  const zoo = state.objectives.some((id) => OBJECTIVE_BY_ID[id]?.kind.type === "zoo") ? 1 : 0;
  const museum = state.objectives.some((id) => OBJECTIVE_BY_ID[id]?.kind.type === "museum") ? 1 : 0;
  return picks.reduce((sum, pick) => {
    const card = EXPEDITION_BY_ID[player.expeditions[pick.index] ?? ""];
    if (!card) return sum;
    if (pick.half === "animal") return sum + card.animalPoints + zoo;
    return sum + card.artifactPoints + museum;
  }, 0);
}

export function ExpeditionScore({
  state,
  player,
  error,
  onConfirm,
}: {
  state: GameState;
  player: PlayerState;
  error?: string;
  onConfirm: (picks: ExpeditionPick[]) => void;
}) {
  const stored = state.expeditionPicks?.[player.seat];
  const storedKey = stored ? stored.map(pickKey).join("|") : "";
  const ready = !!state.scoringReady?.[player.seat];
  const [picks, setPicks] = useState<ExpeditionPick[]>(() => stored ?? bestExpeditionPicks(state, player));
  const used = useMemo(() => usedCubes(player, picks), [player, picks]);
  const waiting = state.players.filter((other) => !state.scoringReady?.[other.seat]).map((other) => other.name);
  const points = previewPoints(state, player, picks);
  const expeditionKey = player.expeditions.join("|");

  useEffect(() => {
    setPicks(stored ?? bestExpeditionPicks(state, player));
    // Reset only when the saved choice or the player's cards change, not on every poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storedKey, expeditionKey, player.seat]);

  function toggle(index: number, half: ExpeditionHalf) {
    const card = EXPEDITION_BY_ID[player.expeditions[index] ?? ""];
    if (!card) return;
    const tier = half === "animal" ? card.animalTier : card.artifactTier;
    setPicks((current) => {
      if (hasPick(current, index, half)) return current.filter((pick) => pick.index !== index || pick.half !== half);
      if (usedCubes(player, current)[tier] >= cubeTotal(player, tier)) return current;
      return [...current, { index, half }];
    });
  }

  return (
    <div className="score-overlay expedition-score-overlay">
      <div className="score-popup expedition-score-popup panel" role="dialog" aria-modal="true" aria-labelledby="expedition-score-title">
        <div className="score-popup-head">
          <div>
            <p className="muted-ink">Конец партии</p>
            <h2 id="expedition-score-title">Выберите пункты экспедиций</h2>
            <p>Каждый житель нужного уровня активирует один пункт карты. Животное и артефакт выбираются отдельно.</p>
          </div>
        </div>

        <div className="expedition-fill-need">
          <span>Свободные жители:</span>
          {SCORE_TIERS.map((tier) => (
            <span className="expedition-fill-item" key={tier}>
              <TierIcon tier={tier} />
              <span>{TIER_LABEL[tier]}</span>
              <b>{Math.max(0, cubeTotal(player, tier) - used[tier])} из {cubeTotal(player, tier)}</b>
            </span>
          ))}
        </div>

        {player.expeditions.length === 0 ? (
          <p className="muted-ink">Карт экспедиций нет.</p>
        ) : (
          <div className="expedition-cards">
            {player.expeditions.map((id, index) => {
              const card = EXPEDITION_BY_ID[id];
              const animalOn = hasPick(picks, index, "animal");
              const artifactOn = hasPick(picks, index, "artifact");
              return (
                <ExpeditionCard
                  key={`${id}-${index}`}
                  id={id}
                  animalOn={animalOn}
                  artifactOn={artifactOn}
                  animalDisabled={!animalOn && !!card && used[card.animalTier] >= cubeTotal(player, card.animalTier)}
                  artifactDisabled={!artifactOn && !!card && used[card.artifactTier] >= cubeTotal(player, card.artifactTier)}
                  onToggleAnimal={() => toggle(index, "animal")}
                  onToggleArtifact={() => toggle(index, "artifact")}
                />
              );
            })}
          </div>
        )}

        <div className="expedition-score-foot">
          <p>Сейчас экспедиции дают <b>{points}</b> очков.</p>
          {ready && waiting.length > 0 && (
            <p className="muted-ink">Выбор сохранён. Ждём: {waiting.join(", ")}.</p>
          )}
          {error && <p className="error">{error}</p>}
          <div className="row">
            <button type="button" onClick={() => setPicks(bestExpeditionPicks(state, player))}>Лучший набор</button>
            <button type="button" onClick={() => setPicks([])}>Снять всё</button>
            <button type="button" className="end-turn" onClick={() => onConfirm(picks)}>
              {ready ? "Обновить выбор" : "Подтвердить"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
