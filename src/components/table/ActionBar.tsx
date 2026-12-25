"use client";

import { useEffect, useMemo, useState } from "react";
import { HIRE_COST, OBJECTIVE_BY_ID, UPGRADE_COST } from "@/game/data";
import { GoodIcons, TierIcon, TokenIcons } from "@/game/icons";
import type { GameAction, PlayerState, Tier } from "@/game/types";
import { TIER_LABEL, TIERS } from "@/game/types";

const NEXT: Record<Tier, Tier | null> = {
  farmer: "worker",
  worker: "artisan",
  artisan: "engineer",
  engineer: "investor",
  investor: null,
};

type UpgradeStep = { tier: Tier; from: "home" | string };

function shipyardCount(player: PlayerState) {
  const placed = new Set(player.cells.map((cell) => cell.tileUid).filter(Boolean));
  return player.tiles.filter((tile) => tile.kind === "shipyard" && placed.has(tile.uid)).length;
}

function exploreCost(count: number) {
  return count + 1;
}

function upgradeSources(player: PlayerState, taken: UpgradeStep[]): UpgradeStep[] {
  const home = { ...player.home };
  const exhausted = { ...player.exhausted };
  const workplaces = player.tiles.flatMap((tile) => tile.workplaces.map((workplace) => ({ from: tile.uid, cube: workplace.cube })));
  for (const step of taken) {
    const next = NEXT[step.tier];
    if (!next) continue;
    if (step.from === "home" && home[step.tier] > 0) {
      home[step.tier] -= 1;
      home[next] += 1;
    } else if (step.from === "exhausted-slot" && exhausted[step.tier] > 0) {
      exhausted[step.tier] -= 1;
      exhausted[next] += 1;
    } else {
      const workplace = workplaces.find((item) => item.from === step.from && item.cube === step.tier);
      if (workplace) workplace.cube = next;
    }
  }
  const sources: UpgradeStep[] = [];
  for (const tier of TIERS) {
    if (!NEXT[tier]) continue;
    for (let i = 0; i < home[tier]; i++) sources.push({ tier, from: "home" });
    for (let i = 0; i < exhausted[tier]; i++) sources.push({ tier, from: "exhausted-slot" });
  }
  for (const workplace of workplaces) {
    if (workplace.cube && NEXT[workplace.cube]) sources.push({ tier: workplace.cube, from: workplace.from });
  }
  return sources;
}

export function ActionBar({
  myTurn,
  canMain,
  open,
  player,
  selected,
  objectives,
  pendingShips,
  resetKey,
  error,
  onOpen,
  onClose,
  onPlay,
  onSwap,
  onBuildShips,
  onClearShips,
  onAct,
}: {
  myTurn: boolean;
  canMain: boolean;
  open: boolean;
  player: PlayerState;
  selected: string[];
  objectives: string[];
  pendingShips: { shipId: string; cellId: string }[];
  resetKey: number;
  error?: string;
  onOpen: () => void;
  onClose: () => void;
  onPlay: () => void;
  onSwap: () => void;
  onBuildShips: () => void;
  onClearShips: () => void;
  onAct: (action: GameAction) => void;
}) {
  const [hire, setHire] = useState<Tier[]>([]);
  const [upgrades, setUpgrades] = useState<UpgradeStep[]>([]);
  const yards = shipyardCount(player);
  const oldCost = exploreCost(player.oldWorld.length);
  const newCost = exploreCost(player.newWorld.length);
  const hireGoods = hire.flatMap((tier) => HIRE_COST[tier]);
  const upgradeGoods = upgrades.flatMap((step) => {
    const next = NEXT[step.tier];
    return next ? UPGRADE_COST[`${step.tier}>${next}`] ?? [] : [];
  });
  const sources = useMemo(() => upgradeSources(player, upgrades), [player, upgrades]);
  const uniqueSources = sources.filter((step, index) => sources.findIndex((item) => item.tier === step.tier && item.from === step.from) === index);
  const effectObjectives = objectives.filter((id) => OBJECTIVE_BY_ID[id]?.effect && OBJECTIVE_BY_ID[id]?.kind.type !== "exploreAsTrade");

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    setHire([]);
    setUpgrades([]);
  }, [resetKey]);

  function addHire(tier: Tier) {
    if (hire.length >= 3) return;
    setHire((current) => [...current, tier]);
  }

  function addUpgrade(step: UpgradeStep) {
    if (upgrades.length >= 3) return;
    setUpgrades((current) => [...current, step]);
  }

  return (
    <>
      <button type="button" className="action-launch" disabled={!myTurn} onClick={onOpen}>
        Действие
        {pendingShips.length > 0 ? ` · корабли ${pendingShips.length}` : selected.length > 0 ? ` · карты ${selected.length}` : ""}
      </button>
      {open && (
        <div className="action-overlay" onClick={onClose}>
          <div className="action-popup panel" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="action-popup-title">
            <div className="action-popup-head">
              <h3 id="action-popup-title">Действия</h3>
              <button type="button" className="action-close" onClick={onClose}>Закрыть</button>
            </div>
            <p className="action-hint">За ход выполняется одно действие. Бонус карты и задания свободные. Ход закрывается кнопкой «Закончить ход».</p>
            {error && <p className="error">{error}</p>}

            <section className="action-group">
              <b>Строительство</b>
              <p className="action-hint">Одно здание на рынке или корабли, не больше верфей ({yards}).</p>
              {pendingShips.length > 0 && (
                <div className="row">
                  <span className="action-hint">Кораблей в заказе: {pendingShips.length} / {yards}</span>
                  <button type="button" disabled={!canMain} onClick={onBuildShips}>Построить корабли</button>
                  <button type="button" onClick={onClearShips}>Сбросить заказ</button>
                </div>
              )}
            </section>

            <section className="action-group">
              <b>Карты населения</b>
              <p className="action-hint">Выбрано на руке: {selected.length}. Для розыгрыша нужна 1 карта, для обмена — до 3.</p>
              <div className="row">
                <button type="button" disabled={!canMain || selected.length !== 1} onClick={onPlay}>Сыграть карту</button>
                <button type="button" disabled={!canMain || selected.length < 1 || selected.length > 3} onClick={onSwap}>
                  Поменять карты ({selected.length}/3)
                </button>
              </div>
            </section>

            <section className="action-group">
              <b>Купить рабочих {hire.length}/3</b>
              <div className="row">
                {TIERS.map((tier) => (
                  <button key={tier} type="button" aria-label={`Добавить ${TIER_LABEL[tier]}`} disabled={!canMain || hire.length >= 3} onClick={() => addHire(tier)}>
                    <TierIcon tier={tier} /> +
                  </button>
                ))}
                <button type="button" disabled={hire.length === 0} onClick={() => setHire([])}>Сброс</button>
                <button
                  type="button"
                  disabled={!canMain || hire.length < 1}
                  onClick={() => {
                    onAct({ type: "hire", tiers: hire, pay: {} });
                  }}
                >
                  Купить
                </button>
                {hireGoods.length > 0 && <GoodIcons goods={hireGoods} />}
              </div>
            </section>

            <section className="action-group">
              <b>Улучшить рабочих {upgrades.length}/3</b>
              <div className="row">
                {uniqueSources.map((step) => {
                  const next = NEXT[step.tier];
                  if (!next) return null;
                  const count = sources.filter((item) => item.tier === step.tier && item.from === step.from).length;
                  const place = step.from === "home" ? "дом" : step.from === "exhausted-slot" ? "усталость" : "работа";
                  return (
                    <button
                      key={`${step.from}-${step.tier}`}
                      type="button"
                      disabled={!canMain || upgrades.length >= 3 || count < 1}
                      onClick={() => addUpgrade(step)}
                    >
                      <TierIcon tier={step.tier} /> → <TierIcon tier={next} /> · {place} ×{count}
                    </button>
                  );
                })}
                <button type="button" disabled={upgrades.length === 0} onClick={() => setUpgrades([])}>Сброс</button>
                <button
                  type="button"
                  disabled={!canMain || upgrades.length < 1}
                  onClick={() => {
                    onAct({ type: "upgrade", steps: upgrades, pay: {} });
                  }}
                >
                  Улучшить
                </button>
                {upgradeGoods.length > 0 && <GoodIcons goods={upgradeGoods} />}
              </div>
            </section>

            <section className="action-group">
              <b>Экспедиции</b>
              <div className="row">
                <button type="button" disabled={!canMain || player.oldWorld.length >= 4} onClick={() => onAct({ type: "oldWorld", pay: {} })}>
                  Старый Свет · {oldCost} <TokenIcons kind="explore" count={oldCost} />
                </button>
                <button type="button" disabled={!canMain || player.newWorld.length >= 4} onClick={() => onAct({ type: "newWorld" })}>
                  Новый Свет · {newCost} <TokenIcons kind="explore" count={newCost} />
                </button>
                <button type="button" disabled={!canMain} onClick={() => onAct({ type: "expedition" })}>
                  Карты экспедиций · 2 за 3
                </button>
              </div>
            </section>

            <section className="action-group">
              <b>Фестиваль</b>
              <div className="row">
                <button type="button" disabled={!canMain} onClick={() => onAct({ type: "festival" })}>Фестиваль</button>
              </div>
            </section>

            {effectObjectives.length > 0 && (
              <section className="action-group">
                <b>Задания</b>
                <div className="row">
                  {effectObjectives.map((id) => (
                    <button key={id} type="button" disabled={!myTurn} onClick={() => onAct({ type: "objective", objectiveId: id, cardUid: selected[0] })}>
                      {OBJECTIVE_BY_ID[id]?.name ?? id}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </>
  );
}
