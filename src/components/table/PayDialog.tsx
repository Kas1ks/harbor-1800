"use client";

import { useMemo, useState } from "react";
import { GOOD_NAME, INDUSTRY_BY_ID, RECALL_COST, TRADE_COST } from "@/game/data";
import { actionNeed, planPayment, previewPayment, type Need } from "@/game/engine";
import { GoodIcon, TierIcon } from "@/game/icons";
import type { GameAction, GameState, PayChoice, PlayerState, Tier } from "@/game/types";
import { TIER_LABEL, TIERS } from "@/game/types";

function goodsLeft(need: Need, player: PlayerState, pay: PayChoice): Record<string, number> {
  const left: Record<string, number> = {};
  for (const good of need.goods) left[good] = (left[good] ?? 0) + 1;
  for (const good of player.freeGoods) {
    if ((left[good] ?? 0) > 0) left[good] -= 1;
  }
  for (const tileUid of pay.produce ?? []) {
    const tile = player.tiles.find((item) => item.uid === tileUid);
    const good = tile ? INDUSTRY_BY_ID[tile.defId]?.output : undefined;
    if (good && (left[good] ?? 0) > 0) left[good] -= 1;
  }
  for (const trade of pay.trades ?? []) {
    if ((left[trade.good] ?? 0) > 0) left[trade.good] -= 1;
  }
  return left;
}

export function PayDialog({
  state,
  seat,
  action,
  error,
  onCancel,
  onConfirm,
}: {
  state: GameState;
  seat: number;
  action: GameAction;
  error?: string;
  onCancel: () => void;
  onConfirm: (pay: PayChoice) => void;
}) {
  const need = actionNeed(state, action);
  const player = state.players.find((item) => item.seat === seat)!;
  const [pay, setPay] = useState<PayChoice>({ manual: true, produce: [], recalls: [], trades: [] });
  const preview = need ? previewPayment(state, seat, need, pay) : null;
  const shown = preview?.player ?? player;
  const left = useMemo(() => (need ? goodsLeft(need, player, pay) : {}), [need, player, pay]);
  const check = need ? planPayment(state, seat, need, pay) : { ok: false as const, error: "Нет оплаты" };
  const neededGoods = new Set(need?.goods ?? []);
  const industries = shown.tiles
    .filter((tile) => tile.kind === "industry")
    .sort((a, b) => Number(neededGoods.has(INDUSTRY_BY_ID[b.defId]?.output)) - Number(neededGoods.has(INDUSTRY_BY_ID[a.defId]?.output)));

  const trades = useMemo(() => {
    if (!need) return [];
    return Object.entries(left).flatMap(([good, count]) => {
      if (count <= 0) return [];
      return state.players.flatMap((other) => {
        if (other.seat === seat) return [];
        const tile = other.tiles.find((item) => item.kind === "industry" && INDUSTRY_BY_ID[item.defId]?.output === good);
        if (!tile) return [];
        const tier = INDUSTRY_BY_ID[tile.defId].worker;
        return [{ good, fromSeat: other.seat, name: other.name, cost: TRADE_COST[tier] }];
      });
    });
  }, [left, need, seat, state.players]);

  function assign(tileUid: string) {
    setPay((current) => ({ ...current, produce: [...(current.produce ?? []), tileUid] }));
  }

  function unassign(tileUid: string) {
    setPay((current) => {
      const produce = [...(current.produce ?? [])];
      const index = produce.lastIndexOf(tileUid);
      if (index >= 0) produce.splice(index, 1);
      return { ...current, produce };
    });
  }

  function recall(tier: Tier, from: "exhausted" | string) {
    setPay((current) => ({ ...current, recalls: [...(current.recalls ?? []), { tier, from }] }));
  }

  function buy(good: string, fromSeat: number) {
    setPay((current) => ({ ...current, trades: [...(current.trades ?? []), { good, fromSeat }] }));
  }

  if (!need) return null;

  return (
    <div className="action-overlay pay-overlay" onClick={onCancel}>
      <div className="action-popup panel pay-dialog" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="pay-dialog-title">
        <div className="action-popup-head">
          <h3 id="pay-dialog-title">Назначьте рабочих</h3>
          <button type="button" className="action-close" onClick={onCancel}>Отмена</button>
        </div>
        <div className="pay-dialog-body">
        <p className="action-hint">Поставьте своих рабочих на производство, при необходимости верните занятых и подтвердите действие.</p>
        {(error || (!check.ok && check.error)) && <p className="error">{error || (!check.ok ? check.error : "")}</p>}

        <section className="action-group">
          <b>Нужно для действия</b>
          <div className="pay-needs">
            {need.goods.map((good, index) => (
              <span key={`${good}-${index}`} className={(left[good] ?? 0) > 0 ? "pay-need" : "pay-need done"}>
                <GoodIcon id={good} /> {GOOD_NAME[good]}
              </span>
            ))}
            {TIERS.flatMap((tier) => Array.from({ length: need.cubes[tier] ?? 0 }, (_, index) => (
              <span key={`${tier}-${index}`} className="pay-need">
                <TierIcon tier={tier} /> {TIER_LABEL[tier]}
              </span>
            )))}
            {need.goods.length === 0 && TIERS.every((tier) => !(need.cubes[tier] ?? 0)) && <span className="action-hint">Дополнительных ресурсов нет</span>}
          </div>
        </section>

        <section className="action-group">
          <b>Дома</b>
          <div className="pay-needs">
            {TIERS.map((tier) => (
              <span key={tier} className="pay-need"><TierIcon tier={tier} /> {shown.home[tier]}</span>
            ))}
            <span className="pay-need">Золото {shown.gold}</span>
          </div>
          <div className="row">
            {TIERS.map((tier) => shown.exhausted[tier] > 0 && (
              <button key={tier} type="button" onClick={() => recall(tier, "exhausted")}>
                Вернуть {TIER_LABEL[tier]} из усталости · {RECALL_COST[tier]}
              </button>
            ))}
          </div>
        </section>

        <section className="action-group">
          <b>Производство</b>
          <div className="pay-buildings">
            {industries.map((tile) => {
              const def = INDUSTRY_BY_ID[tile.defId];
              const original = player.tiles.find((item) => item.uid === tile.uid);
              const empty = tile.workplaces.find((place) => place.cube === null);
              const canAssign = !!empty && shown.home[empty.need] > 0 && (left[def.output] ?? 0) > 0;
              let draftLeft = (pay.produce ?? []).filter((uid) => uid === tile.uid).length;
              return (
                <div className="pay-building" key={tile.uid}>
                  <span><GoodIcon id={def.output} /> {def.name}</span>
                  <div className="row">
                    {tile.workplaces.map((place, index) => {
                      const wasFilled = !!original?.workplaces[index]?.cube;
                      if (place.cube && !wasFilled && draftLeft > 0) {
                        draftLeft -= 1;
                        return (
                          <button key={index} type="button" onClick={() => unassign(tile.uid)}>
                            <TierIcon tier={place.cube} /> Снять
                          </button>
                        );
                      }
                      if (place.cube) {
                        return (
                          <button key={index} type="button" onClick={() => recall(place.cube!, tile.uid)}>
                            <TierIcon tier={place.cube} /> Вернуть · {RECALL_COST[place.cube]}
                          </button>
                        );
                      }
                      return <span key={index} className="pay-slot"><TierIcon tier={place.need} /> свободно</span>;
                    })}
                    <button type="button" disabled={!canAssign} onClick={() => assign(tile.uid)}>Назначить</button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {trades.length > 0 && (
          <section className="action-group">
            <b>Купить у другого игрока</b>
            <div className="row">
              {trades.map((trade) => (
                <button key={`${trade.good}-${trade.fromSeat}`} type="button" onClick={() => buy(trade.good, trade.fromSeat)}>
                  {GOOD_NAME[trade.good]} у {trade.name} · {trade.cost}
                </button>
              ))}
            </div>
          </section>
        )}
        </div>

        <div className="row pay-dialog-actions">
          <button type="button" disabled={!check.ok} onClick={() => onConfirm(pay)}>Подтвердить</button>
          <button type="button" onClick={() => setPay({ manual: true, produce: [], recalls: [], trades: [] })}>Сбросить</button>
        </div>
      </div>
    </div>
  );
}
