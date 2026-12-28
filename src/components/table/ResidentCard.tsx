"use client";

import type { ReactNode } from "react";
import { INDUSTRY_BY_ID } from "@/game/data";
import { GoodIcon, BonusMark, ResidentPlaceholder, TierIcon, TokenIcon } from "@/game/icons";
import type { CardDef, PlayerState, Tier } from "@/game/types";
import { TIERS } from "@/game/types";

export function islandGoods(player: PlayerState): Set<string> {
  const placed = new Set(player.cells.map((cell) => cell.tileUid).filter((uid): uid is string => !!uid));
  const goods = new Set<string>();
  for (const tile of player.tiles) {
    if (tile.kind !== "industry" || !placed.has(tile.uid)) continue;
    const output = INDUSTRY_BY_ID[tile.defId]?.output;
    if (output) goods.add(output);
  }
  for (const card of player.played) {
    for (const good of card.goods ?? []) goods.add(good);
  }
  for (const good of player.freeGoods) goods.add(good);
  return goods;
}

function CostChip({
  owned,
  title,
  children,
}: {
  owned?: boolean;
  title?: string;
  children: ReactNode;
}) {
  return (
    <span className={`resident-cost-chip${owned ? " req-owned" : ""}`} title={title}>
      {children}
    </span>
  );
}

export function CardCost({ card, availableGoods }: { card: CardDef; availableGoods?: ReadonlySet<string> }) {
  const cubes = TIERS.flatMap((tier) => Array.from({ length: card.costCubes[tier] ?? 0 }, () => tier));
  const tokens: Array<"trade" | "explore" | "expedition"> = [
    ...Array.from({ length: card.costTrade ?? 0 }, () => "trade" as const),
    ...Array.from({ length: card.costExplore ?? 0 }, () => "explore" as const),
    ...Array.from({ length: card.costExpedition ?? 0 }, () => "expedition" as const),
  ];
  return (
    <div className="icons">
      {card.costGoods.map((good, index) => {
        const owned = !!availableGoods?.has(good);
        return (
          <CostChip
            key={`${good}-${index}`}
            owned={owned}
            title={owned ? "Производство есть на острове" : undefined}
          >
            <GoodIcon id={good} />
          </CostChip>
        );
      })}
      {cubes.map((tier, index) => (
        <CostChip key={`${tier}-${index}`}>
          <TierIcon tier={tier as Tier} />
        </CostChip>
      ))}
      {tokens.map((kind, index) => (
        <CostChip key={`${kind}-${index}`}>
          <TokenIcon kind={kind} />
        </CostChip>
      ))}
    </div>
  );
}

function ResidentCoin() {
  return (
    <svg className="icon resident-coin" viewBox="0 0 32 32" role="img" aria-label="Очки влияния">
      <title>Очки влияния</title>
      <circle cx="16" cy="16" r="13.2" fill="#d7a53a" stroke="#8a5e18" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="10.2" fill="#efc45a" stroke="#b07a22" strokeWidth="1.1" />
      <path
        d="M16 8.4c.7 2.2 2.4 3.3 2.4 5.1 0 1.2-.8 2.1-2.4 2.1s-2.4-.9-2.4-2.1c0-1.8 1.7-2.9 2.4-5.1Z"
        fill="#8a5e18"
      />
      <path d="M11.2 16.4c1.4-.2 2.7.4 4.8.4s3.4-.6 4.8-.4c-.5 1.3-2.1 2.3-4.8 2.3s-4.3-1-4.8-2.3Z" fill="#8a5e18" />
      <path d="M16 18.6v5.2M13.4 22.2h5.2" stroke="#8a5e18" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function PointsFlourish({ flip }: { flip?: boolean }) {
  return (
    <svg
      className={`resident-flourish${flip ? " flip" : ""}`}
      viewBox="0 0 36 12"
      aria-hidden="true"
    >
      <path
        d="M2 6.2c6.4 0 6.2-3.4 11.4-3.4 3.4 0 3.6 3.2 7.2 3.2 2.6 0 3.4-2.2 6.2-2.2"
        fill="none"
        stroke="#c4a056"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <path
        d="M8.4 8.6c2.2.1 3.1-1.5 5.4-1.4"
        fill="none"
        stroke="#d4b56a"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ResidentCard({
  card,
  selected,
  spent,
  holding,
  footer,
  availableGoods,
  motionUid,
}: {
  card: CardDef;
  selected?: boolean;
  spent?: boolean;
  holding?: boolean;
  footer?: ReactNode;
  availableGoods?: ReadonlySet<string>;
  motionUid?: string;
}) {
  return (
    <div
      className={`resident-card${selected ? " selected" : ""}${spent ? " spent" : ""}${holding ? " holding" : ""}`}
      title={card.name}
      data-played-uid={motionUid}
      data-played-def={motionUid ? card.id : undefined}
    >
      <div className="resident-card-req">
        <CardCost card={card} availableGoods={availableGoods} />
      </div>
      <div className="resident-card-portrait">
        <ResidentPlaceholder name={card.name} deck={card.deck} />
      </div>
      <div className="resident-card-bonus">
        <BonusMark effect={card.effect} />
      </div>
      <div className="resident-card-points">
        <PointsFlourish />
        <ResidentCoin />
        <b>{card.points}</b>
        <PointsFlourish flip />
      </div>
      {footer}
    </div>
  );
}
