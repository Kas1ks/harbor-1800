import type { CSSProperties } from "react";
import { buildCostText, cubeCostList } from "@/game/data";
import { GoodIcon, TIER_TILE, TierIcon } from "@/game/icons";
import { TIER_LABEL, type IndustryDef, type Tier } from "@/game/types";

function tileStyle(worker: Tier): CSSProperties {
  return { ["--tile" as string]: TIER_TILE[worker] };
}

function WorkerMark({ tier, filled = false }: { tier: Tier; filled?: boolean }) {
  const label = TIER_LABEL[tier];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small local icons need no optimizer
    <img
      className={`worker-mark${filled ? " filled" : ""}`}
      src={`/icons/citizen/${tier}.png`}
      alt={label}
      title={label}
      draggable={false}
    />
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
  onWorkplace,
  workplaceClass,
  workplaceTitle,
  workplaceInteractive,
}: {
  industry: IndustryDef;
  side: "blueprint" | "production";
  workplaces?: { need: Tier; cube: Tier | null }[];
  remaining?: number;
  onWorkplace?: (index: number) => void;
  workplaceClass?: (index: number) => string;
  workplaceTitle?: (index: number) => string;
  workplaceInteractive?: (index: number) => boolean;
}) {
  const worker = industry.worker;
  const cubes = cubeCostList(industry.costCubes);
  const costText = buildCostText(industry.cost, industry.costCubes);
  const costCount = industry.cost.length + cubes.length;
  const label = side === "blueprint"
    ? `${industry.name}. ${costText}. ${TIER_LABEL[worker]}`
    : `${industry.name}. ${TIER_LABEL[worker]}`;

  if (side === "blueprint") {
    return (
      <span className={`industry-tile blueprint tier-${worker}`} style={tileStyle(worker)} title={label}>
        <span className={`industry-cost${costCount > 2 ? " dense" : ""}`}>
          {costCount
            ? (
              <>
                {industry.cost.map((id, index) => <GoodIcon key={`${id}-${index}`} id={id} />)}
                {cubes.map((tier, index) => <TierIcon key={`${tier}-${index}`} tier={tier} />)}
              </>
            )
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
    <div className={`industry-tile production tier-${worker}`} style={tileStyle(worker)} title={label}>
      <span className="industry-output-badge">
        <GoodIcon id={industry.output} />
      </span>
      <BuildingSketch worker={worker} />
      <div className="industry-workplaces">
        {places.map((place, index) => {
          const mark = <WorkerMark key={index} tier={place.cube ?? place.need} filled={!!place.cube} />;
          if (!onWorkplace || workplaceInteractive?.(index) === false) return mark;
          return (
            <button
              key={index}
              type="button"
              className={`industry-workplace${workplaceClass?.(index) ? ` ${workplaceClass(index)}` : ""}`}
              title={workplaceTitle?.(index)}
              aria-label={workplaceTitle?.(index) ?? TIER_LABEL[place.cube ?? place.need]}
              onClick={(event) => {
                event.stopPropagation();
                onWorkplace(index);
              }}
            >
              {mark}
            </button>
          );
        })}
      </div>
    </div>
  );
}
