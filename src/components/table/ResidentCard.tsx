"use client";

import type { ReactNode } from "react";
import { GoodIcons, BonusMark, InfluenceIcon, ResidentPlaceholder, TierIcon, TokenIcons } from "@/game/icons";
import type { CardDef, Tier } from "@/game/types";
import { TIERS } from "@/game/types";

export function CardCost({ card }: { card: CardDef }) {
  const cubes = TIERS.flatMap((tier) => Array.from({ length: card.costCubes[tier] ?? 0 }, () => tier));
  return (
    <div className="icons">
      <GoodIcons goods={card.costGoods} />
      {cubes.map((tier, index) => <TierIcon key={`${tier}-${index}`} tier={tier as Tier} />)}
      <TokenIcons kind="trade" count={card.costTrade ?? 0} />
      <TokenIcons kind="explore" count={card.costExplore ?? 0} />
      <TokenIcons kind="expedition" count={card.costExpedition ?? 0} />
    </div>
  );
}

export function ResidentCard({
  card,
  selected,
  footer,
}: {
  card: CardDef;
  selected?: boolean;
  footer?: ReactNode;
}) {
  return (
    <div className={`resident-card${selected ? " selected" : ""}`}>
      <div className="resident-card-req">
        <CardCost card={card} />
      </div>
      <div className="resident-card-portrait">
        <ResidentPlaceholder name={card.name} />
      </div>
      <div className="resident-card-bonus">
        <BonusMark effect={card.effect} />
      </div>
      <div className="resident-card-points">
        <InfluenceIcon />
        <b>{card.points}</b>
      </div>
      {footer}
    </div>
  );
}
