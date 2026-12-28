"use client";

import { useEffect, useState } from "react";
import { cubeCostList, hireCostCubes, hireCostGoods, OBJECTIVE_BY_ID, UPGRADE_COST, UPGRADE_CUBE_COST } from "@/game/data";
import { GoodIcons, TierIcon, TokenIcons } from "@/game/icons";
import type { GameAction, PlayerState, Tier } from "@/game/types";
import { TIER_LABEL, TIERS } from "@/game/types";
import { NEXT_TIER as NEXT, canAddUpgradeStep } from "@/game/upgrade";

function shipyardCount(player: PlayerState) {
  const placed = new Set(player.cells.map((cell) => cell.tileUid).filter(Boolean));
  return player.tiles.filter((tile) => tile.kind === "shipyard" && placed.has(tile.uid)).length;
}

function exploreCost(count: number) {
  return count + 1;
}

export function ActionBar({
  myTurn,
  canMain,
  open,
  player,
  supplyCubes,
  selected,
  objectives,
  usedObjectives,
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
  supplyCubes: Record<Tier, number>;
  selected: string[];
  objectives: string[];
  usedObjectives: string[];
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
  const [upgrades, setUpgrades] = useState<Tier[]>([]);
  const [swapConfirm, setSwapConfirm] = useState(false);
  const yards = shipyardCount(player);
  const oldCost = exploreCost(player.oldWorld.length);
  const newCost = exploreCost(player.newWorld.length);
  const hireGoods = hireCostGoods(hire);
  const hireCubes = cubeCostList(hireCostCubes(hire));
  const upgradeGoods = upgrades.flatMap((tier) => {
    const next = NEXT[tier];
    return next ? UPGRADE_COST[`${tier}>${next}`] ?? [] : [];
  });
  const upgradeCubes = upgrades.flatMap((tier) => {
    const next = NEXT[tier];
    return next ? cubeCostList(UPGRADE_CUBE_COST[`${tier}>${next}`]) : [];
  });
  const effectObjectives = objectives.filter((id) => OBJECTIVE_BY_ID[id]?.effect && OBJECTIVE_BY_ID[id]?.kind.type !== "exploreAsTrade");

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (swapConfirm) {
        setSwapConfirm(false);
        return;
      }
      onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, swapConfirm]);

  useEffect(() => {
    setHire([]);
    setUpgrades([]);
    setSwapConfirm(false);
  }, [resetKey]);

  useEffect(() => {
    if (!open) setSwapConfirm(false);
  }, [open]);

  function addHire(tier: Tier) {
    if (hire.length >= 3) return;
    setHire((current) => [...current, tier]);
  }

  function addUpgrade(tier: Tier) {
    if (upgrades.length >= 3) return;
    setUpgrades((current) => [...current, tier]);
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

            {swapConfirm && (
              <section className="action-group swap-confirm" role="alertdialog" aria-labelledby="swap-confirm-title">
                <b id="swap-confirm-title">Точно поменять карты?</b>
                <p className="action-hint">Будет обменено карт: {selected.length}. После обмена отменить действие нельзя.</p>
                <div className="row">
                  <button type="button" onClick={() => setSwapConfirm(false)}>Отмена</button>
                  <button
                    type="button"
                    disabled={!canMain || selected.length < 1 || selected.length > 3}
                    onClick={() => {
                      setSwapConfirm(false);
                      onSwap();
                    }}
                  >
                    Да, поменять
                  </button>
                </div>
              </section>
            )}

            <section className="action-group">
              <b>Строительство</b>
              <p className="action-hint">Одно здание на рынке или корабли, не больше верфей ({yards}). Во время стройки можно вернуть один построенный жетон на рынок.</p>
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
                <button type="button" disabled={!canMain || selected.length < 1 || selected.length > 3} onClick={() => setSwapConfirm(true)}>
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
                {hireCubes.map((tier, index) => <TierIcon key={`${tier}-${index}`} tier={tier} />)}
              </div>
            </section>

            <section className="action-group">
              <b>Улучшить рабочих {upgrades.length}/3</b>
              <p className="action-hint">Выберите шаги улучшения. Затем расставьте рабочих для оплаты. Незанятые жители улучшатся сами; если таких нет, укажите жителей на рабочих местах.</p>
              <div className="row">
                {TIERS.filter((tier) => NEXT[tier]).map((tier) => {
                  const next = NEXT[tier]!;
                  return (
                    <button
                      key={tier}
                      type="button"
                      disabled={!canMain || upgrades.length >= 3 || !canAddUpgradeStep(player, upgrades, tier, supplyCubes)}
                      onClick={() => addUpgrade(tier)}
                    >
                      <TierIcon tier={tier} /> → <TierIcon tier={next} />
                    </button>
                  );
                })}
                <button type="button" disabled={upgrades.length === 0} onClick={() => setUpgrades([])}>Сброс</button>
                <button
                  type="button"
                  disabled={!canMain || upgrades.length < 1}
                  onClick={() => {
                    onAct({ type: "upgrade", steps: upgrades.map((tier) => ({ tier })), pay: {} });
                  }}
                >
                  Улучшить
                </button>
                {upgradeGoods.length > 0 && <GoodIcons goods={upgradeGoods} />}
                {upgradeCubes.map((tier, index) => <TierIcon key={`${tier}-${index}`} tier={tier} />)}
              </div>
              {upgrades.length > 0 && (
                <p className="action-hint">
                  Шаги: {upgrades.map((tier) => `${TIER_LABEL[tier]} → ${TIER_LABEL[NEXT[tier]!]}`).join(", ")}
                </p>
              )}
            </section>

            <section className="action-group">
              <b>Экспедиции</b>
              <p className="action-hint">После открытия Старого или Нового Света отменить действие нельзя.</p>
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
                    <button key={id} type="button" disabled={!myTurn || usedObjectives.includes(id)} onClick={() => onAct({ type: "objective", objectiveId: id, cardUid: selected[0] })}>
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
