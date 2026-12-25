import type { CSSProperties } from "react";
import { GOOD_NAME } from "@/game/data";
import { GoodIcon, TIER_TILE } from "@/game/icons";
import { TIER_LABEL, type IndustryDef, type Tier } from "@/game/types";

function tileStyle(worker: Tier): CSSProperties {
  return { ["--tile" as string]: TIER_TILE[worker] };
}

function WorkerMark({ tier, filled = false }: { tier: Tier; filled?: boolean }) {
  const label = TIER_LABEL[tier];
  return (
    <svg className={`worker-mark${filled ? " filled" : ""}`} viewBox="0 0 32 36" role="img" aria-label={label}>
      <title>{label}</title>
      <path d="M16 2.2 29.2 12.4 24.6 33.4H7.4L2.8 12.4Z" fill="currentColor" stroke="#f7f1e4" strokeWidth="1.4" />
      {tier === "farmer" && (
        <>
          <path d="M16 10v16" stroke="#f7f1e4" strokeWidth="1.8" />
          <path d="M11 12h10M12 16h8" stroke="#f7f1e4" strokeWidth="1.6" />
        </>
      )}
      {tier === "worker" && (
        <>
          <path d="M11 24 20 12" stroke="#f7f1e4" strokeWidth="2" />
          <path d="M17 10h7l-1.5 5H16Z" fill="#f7f1e4" />
        </>
      )}
      {tier === "artisan" && (
        <>
          <path d="M16 9v16" stroke="#f7f1e4" strokeWidth="1.6" />
          <path d="M16 12 10 26M16 12l6 14" stroke="#f7f1e4" strokeWidth="1.7" fill="none" />
          <circle cx="16" cy="11" r="1.6" fill="#f7f1e4" />
        </>
      )}
      {tier === "engineer" && (
        <>
          <circle cx="16" cy="14" r="4.2" fill="none" stroke="#f7f1e4" strokeWidth="1.7" />
          <path d="M16 18v9M13 24h6" stroke="#f7f1e4" strokeWidth="1.7" />
        </>
      )}
      {tier === "investor" && (
        <>
          <ellipse cx="16" cy="14" rx="6" ry="2.2" fill="#f7f1e4" />
          <path d="M12 14v7h8v-7" fill="#f7f1e4" />
        </>
      )}
    </svg>
  );
}

function BuildingSketch({ worker }: { worker: Tier }) {
  return (
    <svg className="industry-building" viewBox="0 0 120 78" aria-hidden="true">
      <ellipse cx="60" cy="68" rx="42" ry="6" fill="rgba(42,36,28,0.12)" />
      <path d="M18 62V34l18-12 18 12v28Z" fill="#6b4a32" />
      <path d="M36 22 54 34H18Z" fill="#8a5a2b" />
      <rect x="28" y="44" width="10" height="18" fill="#3d2c1e" />
      <rect x="44" y="40" width="8" height="8" fill="#d9c48a" />
      <path d="M58 62V28h40v34Z" fill="#4d5963" />
      <path d="M54 28h48l-6-10H60Z" fill="#2f3338" />
      <rect x="66" y="38" width="8" height="8" fill="#d7c48a" />
      <rect x="80" y="38" width="8" height="8" fill="#d7c48a" />
      <rect x="72" y="50" width="12" height="12" fill="#2a241c" />
      <rect x="92" y="16" width="6" height="14" fill="#5b4632" />
      <path d="M95 10c4 2 5 6 0 8" fill="none" stroke="#c9b48a" strokeWidth="1.4" />
      <rect x="20" y="58" width="84" height="4" fill={TIER_TILE[worker]} opacity="0.35" />
    </svg>
  );
}

export function IndustryTile({
  industry,
  side,
  workplaces,
  remaining,
}: {
  industry: IndustryDef;
  side: "blueprint" | "production";
  workplaces?: { need: Tier; cube: Tier | null }[];
  remaining?: number;
}) {
  const worker = industry.worker;
  const costText = industry.cost.length ? industry.cost.map((id) => GOOD_NAME[id] ?? id).join(", ") : "бесплатно";
  const label = side === "blueprint"
    ? `${industry.name}. ${costText}. ${TIER_LABEL[worker]}`
    : `${industry.name}. ${TIER_LABEL[worker]}`;

  if (side === "blueprint") {
    return (
      <span className={`industry-tile blueprint tier-${worker}`} style={tileStyle(worker)} title={label}>
        <span className="industry-cost">
          {industry.cost.length
            ? industry.cost.map((id, index) => <GoodIcon key={`${id}-${index}`} id={id} />)
            : <span className="industry-free">бесплатно</span>}
        </span>
        <span className="industry-output">
          <GoodIcon id={industry.output} />
        </span>
        <WorkerMark tier={worker} />
        {remaining != null && <span className="industry-remain">{remaining}</span>}
      </span>
    );
  }

  const places = workplaces?.length ? workplaces : [{ need: worker, cube: null }, { need: worker, cube: null }];
  return (
    <span className={`industry-tile production tier-${worker}`} style={tileStyle(worker)} title={label}>
      <span className="industry-output-badge">
        <GoodIcon id={industry.output} />
      </span>
      <BuildingSketch worker={worker} />
      <span className="industry-workplaces">
        {places.map((place, index) => (
          <WorkerMark key={index} tier={place.cube ?? place.need} filled={!!place.cube} />
        ))}
      </span>
    </span>
  );
}
