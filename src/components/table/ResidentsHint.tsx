"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GOOD_NAME, HIRE_COST, HIRE_CUBE_COST, UPGRADE_COST, UPGRADE_CUBE_COST } from "@/game/data";
import { GoodIcon, TierIcon } from "@/game/icons";
import { NEXT_TIER } from "@/game/upgrade";
import { TIER_LABEL, TIERS, type Tier } from "@/game/types";

function countItems(items: readonly string[]) {
  const order: string[] = [];
  const counts = new Map<string, number>();
  for (const item of items) {
    if (!counts.has(item)) order.push(item);
    counts.set(item, (counts.get(item) ?? 0) + 1);
  }
  return order.map((id) => ({ id, count: counts.get(id) ?? 0 }));
}

function cubeCounts(cubes?: Partial<Record<Tier, number>>) {
  return TIERS.flatMap((tier) => {
    const count = cubes?.[tier] ?? 0;
    return count > 0 ? [{ tier, count }] : [];
  });
}

const UPGRADE_FROM = TIERS.filter((tier): tier is Exclude<Tier, "investor"> => NEXT_TIER[tier] !== null);

function legend() {
  const goods: string[] = [];
  const cubes: Tier[] = [];
  const noteGoods = (ids: readonly string[]) => {
    for (const id of ids) if (!goods.includes(id)) goods.push(id);
  };
  const noteCubes = (cost?: Partial<Record<Tier, number>>) => {
    for (const tier of TIERS) if ((cost?.[tier] ?? 0) > 0 && !cubes.includes(tier)) cubes.push(tier);
  };
  for (const tier of TIERS) {
    noteGoods(HIRE_COST[tier]);
    noteCubes(HIRE_CUBE_COST[tier]);
  }
  for (const tier of UPGRADE_FROM) {
    const key = `${tier}>${NEXT_TIER[tier]}`;
    noteGoods(UPGRADE_COST[key] ?? []);
    noteCubes(UPGRADE_CUBE_COST[key]);
  }
  return { goods, cubes };
}

function placeHint(anchor: DOMRect, hint: DOMRect) {
  const pad = 8;
  const gap = 8;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let left = anchor.left - hint.width - gap;
  let top = anchor.top;
  if (left < pad) {
    left = anchor.right + gap;
  }
  if (left + hint.width > vw - pad) {
    left = Math.max(pad, Math.min(anchor.left, vw - hint.width - pad));
    top = anchor.bottom + gap;
    if (top + hint.height > vh - pad) top = anchor.top - hint.height - gap;
  }
  left = Math.max(pad, Math.min(left, vw - hint.width - pad));
  top = Math.max(pad, Math.min(top, vh - hint.height - pad));
  return { top, left };
}

export function ResidentsHint({
  anchor,
  onClose,
}: {
  anchor: HTMLElement | null;
  onClose: () => void;
}) {
  const hintRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!anchor) return;
    function place() {
      const hint = hintRef.current;
      if (!hint || !anchor) return;
      setPos(placeHint(anchor.getBoundingClientRect(), hint.getBoundingClientRect()));
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    function onPointer(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (hintRef.current?.contains(target) || anchor?.contains(target)) return;
      onClose();
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [anchor, onClose]);

  const keys = legend();

  return createPortal(
    <div
      ref={hintRef}
      className="residents-hint panel"
      role="dialog"
      aria-labelledby="residents-hint-title"
      style={{
        top: pos?.top ?? 0,
        left: pos?.left ?? 0,
        visibility: pos ? "visible" : "hidden",
      }}
    >
      <header className="residents-hint-head">
        <span className="residents-hint-mark" aria-hidden="true">
          <svg viewBox="0 0 36 18" width="36" height="18">
            <circle cx="7" cy="5" r="2.6" />
            <path d="M2.2 16.2c.4-3 2.1-4.7 4.8-4.7s4.4 1.7 4.8 4.7" />
            <circle cx="18" cy="4.4" r="3" />
            <path d="M12.2 16.2c.5-3.4 2.5-5.4 5.8-5.4s5.3 2 5.8 5.4" />
            <circle cx="29" cy="5" r="2.6" />
            <path d="M24.2 16.2c.4-3 2.1-4.7 4.8-4.7s4.4 1.7 4.8 4.7" />
          </svg>
        </span>
        <h2 id="residents-hint-title">Подсказка: Жители</h2>
        <button type="button" className="residents-hint-close" onClick={onClose} aria-label="Закрыть">×</button>
      </header>

      <div className="residents-hint-body">
        <section className="residents-hint-col" aria-label="Стоимость найма">
          <h3>
            Стоимость найма
            <span>(новый житель)</span>
          </h3>
          <ul>
            {TIERS.map((tier) => (
              <li key={tier} className={`residents-hint-row tier-${tier}`}>
                <span className="residents-hint-who">
                  <TierIcon tier={tier} />
                  <span>{TIER_LABEL[tier]}</span>
                </span>
                <CostChips goods={HIRE_COST[tier]} cubes={HIRE_CUBE_COST[tier]} />
              </li>
            ))}
          </ul>
        </section>

        <section className="residents-hint-col" aria-label="Стоимость улучшения">
          <h3>
            Стоимость улучшения
            <span>(переход на следующий уровень)</span>
          </h3>
          <ul>
            {UPGRADE_FROM.map((tier) => {
              const next = NEXT_TIER[tier]!;
              const key = `${tier}>${next}`;
              return (
                <li key={key} className={`residents-hint-row tier-${tier}`}>
                  <span className="residents-hint-who">
                    <TierIcon tier={tier} />
                    <span>{TIER_LABEL[tier]}</span>
                    <span className="residents-hint-arrow" aria-hidden="true">→</span>
                    <TierIcon tier={next} />
                    <span>{TIER_LABEL[next]}</span>
                  </span>
                  <CostChips goods={UPGRADE_COST[key] ?? []} cubes={UPGRADE_CUBE_COST[key]} />
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <footer className="residents-hint-legend">
        <h3>Обозначения ресурсов</h3>
        <div>
          {keys.goods.map((id) => (
            <span className="residents-hint-key" key={id}>
              <GoodIcon id={id} />
              {GOOD_NAME[id] ?? id}
            </span>
          ))}
          {keys.cubes.map((tier) => (
            <span className="residents-hint-key" key={tier}>
              <TierIcon tier={tier} />
              {TIER_LABEL[tier]}
            </span>
          ))}
        </div>
      </footer>
    </div>,
    document.body,
  );
}

function CostChips({ goods, cubes }: { goods: readonly string[]; cubes?: Partial<Record<Tier, number>> }) {
  const goodCounts = countItems(goods);
  const residents = cubeCounts(cubes);
  return (
    <span className="residents-hint-cost">
      {goodCounts.map((item) => (
        <span className="residents-hint-chip" key={item.id} title={GOOD_NAME[item.id] ?? item.id}>
          <GoodIcon id={item.id} />
          <b>{item.count}</b>
        </span>
      ))}
      {residents.map((item) => (
        <span className="residents-hint-chip" key={item.tier} title={TIER_LABEL[item.tier]}>
          <TierIcon tier={item.tier} />
          <b>{item.count}</b>
        </span>
      ))}
    </span>
  );
}
