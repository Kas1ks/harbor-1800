"use client";

import type { ReactNode } from "react";
import { INDUSTRY_BY_ID } from "@/game/data";
import { ExtraActionIcon, GoodIcon, HandCardIcon, InfluenceIcon, TierIcon, TokenIcon, TokenIcons } from "@/game/icons";
import type { MajorityMetric, ObjectiveDef } from "@/game/types";
import { TIERS } from "@/game/types";

function IslandMark({ world }: { world: "old" | "new" }) {
  const label = world === "old" ? "Остров Старого Света" : "Остров Нового Света";
  const fill = world === "old" ? "#c5b07a" : "#3f8f6b";
  return (
    <svg className="icon objective-island" viewBox="0 0 32 32" role="img" aria-label={label}>
      <title>{label}</title>
      <ellipse cx="16" cy="22" rx="12" ry="5" fill="#7aa0b0" />
      <path d="M6 20c2-8 8-13 10-13s8 5 10 13c-3 2-7 3-10 3s-7-1-10-3Z" fill={fill} stroke="#2a241c" strokeWidth="1.2" />
    </svg>
  );
}

function MajorityMark({ metric }: { metric: MajorityMetric }) {
  if (metric === "cubes") {
    return (
      <span className="icons">
        {TIERS.map((tier) => <TierIcon key={tier} tier={tier} />)}
      </span>
    );
  }
  if (metric === "engineers") return <TierIcon tier="engineer" />;
  if (metric === "investors") return <TierIcon tier="investor" />;
  if (metric === "tradeTokens") return <TokenIcon kind="trade" />;
  return <TokenIcon kind="expedition" />;
}

function Face({ children }: { children: ReactNode }) {
  return <div className="objective-card-face">{children}</div>;
}

function ScoreLine({ points, note }: { points: string; note: string }) {
  return (
    <div className="objective-card-score">
      <InfluenceIcon />
      <b>{points}</b>
      <span>{note}</span>
    </div>
  );
}

function ObjectiveFace({ objective }: { objective: ObjectiveDef }) {
  const kind = objective.kind;
  switch (kind.type) {
    case "extraAction":
      return (
        <Face>
          <TokenIcons kind="explore" count={3} />
          <TokenIcons kind="gold" count={3} />
          <span className="objective-arrow" aria-hidden="true">→</span>
          <ExtraActionIcon />
        </Face>
      );
    case "investorGold":
      return (
        <Face>
          <TierIcon tier="investor" />
          <span className="objective-arrow" aria-hidden="true">→</span>
          <TokenIcon kind="gold" />
          <b>5</b>
        </Face>
      );
    case "tuck":
      return (
        <Face>
          <TokenIcons kind="explore" count={2} />
          <span className="objective-arrow" aria-hidden="true">→</span>
          <HandCardIcon />
        </Face>
      );
    case "exploreAsTrade":
      return (
        <Face>
          <TokenIcons kind="explore" count={2} />
          <span className="objective-arrow" aria-hidden="true">→</span>
          <TokenIcon kind="trade" />
        </Face>
      );
    case "industryPoints":
      return (
        <Face>
          <span className="icons">
            {kind.industryIds.map((industryId) => (
              <GoodIcon key={industryId} id={INDUSTRY_BY_ID[industryId]?.output ?? industryId} />
            ))}
          </span>
        </Face>
      );
    case "majority":
      return (
        <Face>
          <MajorityMark metric={kind.metric} />
        </Face>
      );
    case "zoo":
      return (
        <Face>
          <TokenIcon kind="expedition" />
          <span className="objective-card-mark">животное</span>
        </Face>
      );
    case "museum":
      return (
        <Face>
          <TokenIcon kind="expedition" />
          <span className="objective-card-mark">артефакт</span>
        </Face>
      );
    case "fewOldWorld":
      return (
        <Face>
          <IslandMark world="old" />
          <span className="objective-card-mark">не больше 1</span>
        </Face>
      );
    case "newWorldPoints":
      return (
        <Face>
          <IslandMark world="new" />
          <span className="objective-card-mark">за остров</span>
        </Face>
      );
    case "handPenalty":
      return (
        <Face>
          <HandCardIcon />
          <span className="objective-card-mark">на руке</span>
        </Face>
      );
  }
}

function ObjectiveFooter({ objective, used }: { objective: ObjectiveDef; used: boolean }) {
  const kind = objective.kind;
  if (used) return <div className="objective-card-foot">уже в этот ход</div>;
  switch (kind.type) {
    case "extraAction":
    case "investorGold":
    case "tuck":
      return <div className="objective-card-foot">раз за ход</div>;
    case "exploreAsTrade":
      return <div className="objective-card-foot">постоянно</div>;
    case "industryPoints":
      return <ScoreLine points={String(kind.points)} note="за каждое" />;
    case "majority":
      return <ScoreLine points={`${kind.first} / ${kind.second}`} note="1 и 2 место" />;
    case "zoo":
    case "museum":
      return <ScoreLine points="+1" note="к экспедиции" />;
    case "fewOldWorld":
    case "newWorldPoints":
      return <ScoreLine points={String(kind.points)} note={kind.type === "fewOldWorld" ? "в конце" : "за остров"} />;
    case "handPenalty":
      return <ScoreLine points={`−${kind.points}`} note="за карту" />;
  }
}

export function ObjectiveCard({
  objective,
  used = false,
  canUse = false,
  onUse,
}: {
  objective: ObjectiveDef;
  used?: boolean;
  canUse?: boolean;
  onUse?: () => void;
}) {
  const className = `objective-card ${objective.effect ? "effect" : "score"}${used ? " used" : ""}${canUse ? " usable" : ""}`;
  const body = (
    <>
      <div className="objective-card-name">{objective.name}</div>
      <ObjectiveFace objective={objective} />
      <ObjectiveFooter objective={objective} used={used} />
    </>
  );
  if (canUse && onUse) {
    return (
      <button type="button" className={className} title={objective.text} onClick={onUse}>
        {body}
      </button>
    );
  }
  return (
    <article className={className} title={objective.text} aria-label={`${objective.name}. ${objective.text}`}>
      {body}
    </article>
  );
}
