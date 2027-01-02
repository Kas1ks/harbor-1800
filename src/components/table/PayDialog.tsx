"use client";

import { useEffect, useState } from "react";
import { GOOD_NAME, NEW_WORLD_GOODS } from "@/game/data";
import { actionNeed, goodBuyOffers } from "@/game/engine";
import { GoodIcon, TierIcon, TokenIcon } from "@/game/icons";
import type { GameAction, GameState, PayChoice } from "@/game/types";
import { TIER_LABEL, TIERS } from "@/game/types";
import { applyWorkDraft, buyCostLeft, canBuyGood, cubesReady, goodsLeft, goodsReady } from "@/components/table/payDraft";

export function PayDialog({
  state,
  seat,
  action,
  pay,
  error,
  leaving = false,
  onCancel,
  onConfirm,
  confirmReady,
  onBuy,
  onConstruction,
}: {
  state: GameState;
  seat: number;
  action: GameAction;
  pay: PayChoice;
  error?: string;
  leaving?: boolean;
  confirmReady?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onBuy: (good: string, fromSeat?: number) => void;
  onConstruction: (on: boolean) => void;
}) {
  const need = actionNeed(state, action);
  const player = state.players.find((item) => item.seat === seat)!;
  const work = applyWorkDraft(state, seat, pay);
  const left = need ? goodsLeft(need, player, pay) : {};
  const readyGoods = need ? goodsReady(need, player, pay) : [];
  const goodsCovered = need ? need.goods.every((good) => (left[good] ?? 0) <= 0) : false;
  const readyCubes = need ? cubesReady(need, work, goodsCovered) : [];
  const [pickGood, setPickGood] = useState<string | null>(null);
  const tradeLeft = buyCostLeft(state, seat, pay);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (pickGood) {
        setPickGood(null);
        return;
      }
      onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel, pickGood]);

  if (!need) return null;

  const cubeNeeds = TIERS.flatMap((tier) => Array.from({ length: need.cubes[tier] ?? 0 }, () => tier));
  const pickOffers = pickGood ? goodBuyOffers(state, seat, pickGood) : [];

  return (
    <div className={`pay-need-bar${leaving ? " leaving" : ""}`} role="dialog" aria-labelledby="pay-dialog-title">
      <div className="pay-need-line">
        <span id="pay-dialog-title">Нужно:</span>
        <div className="pay-needs">
          {need.goods.map((good, index) => {
            const ready = !!readyGoods[index];
            const trade = (pay.trades ?? []).find((item) => item.good === good);
            // One unit of a good can be bought per action, so only its first icon carries the purchase.
            const bought = !!trade && need.goods.indexOf(good) === index;
            const boughtElsewhere = !!trade && !bought;
            const seller = trade ? state.players.find((item) => item.seat === trade.fromSeat) : null;
            const tradable = !NEW_WORLD_GOODS.has(good);
            const offers = tradable ? goodBuyOffers(state, seat, good) : [];
            const cheapest = offers[0]?.cost;
            const buyable = tradable && !boughtElsewhere && (bought || canBuyGood(state, seat, good, pay));
            const className = `pay-need${ready ? " done" : ""}${buyable && !ready ? " buy" : ""}`;
            const goodName = GOOD_NAME[good] ?? good;
            const title = bought && ready
              ? `${goodName}: у ${seller?.name ?? "игрока"}`
              : boughtElsewhere && !ready
                ? `${goodName}: купить можно только 1 за действие, остальное произведите`
              : buyable && cheapest != null
                ? `${goodName}: купить${offers.length > 1 ? " от" : ""} ${cheapest}`
                : !ready && tradable && offers.length === 0
                  ? `${goodName}: нет у других`
                  : goodName;
            const body = <GoodIcon id={good} />;
            if (buyable) {
              return (
                <button
                  key={`${good}-${index}`}
                  type="button"
                  className={className}
                  title={title}
                  aria-label={title}
                  aria-pressed={bought}
                  onClick={() => {
                    if (bought) onBuy(good);
                    else setPickGood(good);
                  }}
                >
                  {body}
                </button>
              );
            }
            return (
              <span key={`${good}-${index}`} className={className} title={title} aria-label={title}>
                {body}
              </span>
            );
          })}
          {cubeNeeds.map((tier, index) => (
            <span
              key={`${tier}-${index}`}
              className={readyCubes[index] ? "pay-need done" : "pay-need"}
              title={TIER_LABEL[tier]}
              aria-label={TIER_LABEL[tier]}
            >
              <TierIcon tier={tier} />
            </span>
          ))}
        </div>
        {state.constructionRule && action.type === "expandIndustry" && (
          <button
            type="button"
            className="pay-construction"
            title="Жетон «Стройка»: другие не смогут покупать здесь до вашего следующего хода"
            aria-label="Жетон «Стройка»"
            aria-pressed={!!action.construction}
            onClick={() => onConstruction(!action.construction)}
          >
            Стройка
          </button>
        )}
        {confirmReady && (
          <button type="button" className="pay-confirm" onClick={onConfirm}>
            Подтвердить
          </button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
      {pickGood && (
        <div className="pay-sellers" role="group" aria-label={`У кого купить ${GOOD_NAME[pickGood]}`}>
          <p>У кого купить {GOOD_NAME[pickGood]}</p>
          {pickOffers.map((offer) => (
            <button
              key={offer.fromSeat}
              type="button"
              disabled={offer.cost > tradeLeft}
              onClick={() => {
                onBuy(pickGood, offer.fromSeat);
                setPickGood(null);
              }}
            >
              <span>{offer.name}</span>
              <small>
                <TokenIcon kind="trade" />
                {offer.cost}
                {" · "}
                {offer.gold} зол.
              </small>
            </button>
          ))}
          <button type="button" className="pay-sellers-cancel" onClick={() => setPickGood(null)}>Назад</button>
        </div>
      )}
    </div>
  );
}
