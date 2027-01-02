"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CARD_BY_ID } from "@/game/data";
import { CardCost, islandGoods, ResidentCard } from "@/components/table/ResidentCard";
import type { PlayerState } from "@/game/types";

export { CardCost };

const DRAG_THRESHOLD = 6;
const SWIPE_THRESHOLD = 12;
const TOUCH_HOLD_MS = 180;
const DOUBLE_TAP_MS = 400;
const EDGE_SCROLL_MARGIN = 36;
const EDGE_SCROLL_STEP = 16;
const SAMPLE_WINDOW_MS = 90;
const MIN_FLING_VELOCITY = 0.18;
const MAX_FLING_VELOCITY = 5.5;
const FLING_BOOST = 1.45;
const FLING_FRICTION = 0.0032;
const MIN_MOMENTUM = 0.025;

type ScrollSample = { t: number; x: number; y: number };

type DragState = {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  moved: boolean;
  armed: boolean;
  touch: boolean;
  scrolling: boolean;
  scrollAxis: "x" | "y" | null;
  holdTimer: number | null;
  scrollerX: HTMLElement | null;
  scrollerY: HTMLElement | null;
  samples: ScrollSample[];
};

function reconcile(order: string[], cards: string[]) {
  const present = new Set(cards);
  const kept = order.filter((id) => present.has(id));
  const keptSet = new Set(kept);
  return [...kept, ...cards.filter((id) => !keptSet.has(id))];
}

function sameOrder(left: string[], right: string[]) {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

function readSavedOrder(orderKey: string | undefined, cards: string[]) {
  if (!orderKey || typeof window === "undefined") return cards;
  try {
    const saved = JSON.parse(localStorage.getItem(orderKey) ?? "null");
    if (!Array.isArray(saved)) return cards;
    return reconcile(saved.filter((id): id is string => typeof id === "string"), cards);
  } catch {
    return cards;
  }
}

function moveCard(order: string[], fromId: string, toId: string) {
  const from = order.indexOf(fromId);
  const to = order.indexOf(toId);
  if (from < 0 || to < 0 || from === to) return order;
  const next = [...order];
  next.splice(from, 1);
  next.splice(to, 0, fromId);
  return next;
}

function cardIdNearPoint(x: number, y: number) {
  const nodes = [...document.querySelectorAll<HTMLElement>("[data-hand-card]")];
  if (!nodes.length) return null;
  const row = nodes[0].parentElement?.getBoundingClientRect();
  if (row && (y < row.top - 28 || y > row.bottom + 28)) return null;
  let nearest: { id: string; dist: number } | null = null;
  for (const node of nodes) {
    const id = node.dataset.handCard;
    if (!id) continue;
    const rect = node.getBoundingClientRect();
    if (x >= rect.left && x <= rect.right) return id;
    const dist = x < rect.left ? rect.left - x : x - rect.right;
    if (!nearest || dist < nearest.dist) nearest = { id, dist };
  }
  return nearest?.id ?? null;
}

function isScrollable(el: HTMLElement, axis: "x" | "y") {
  const style = getComputedStyle(el);
  const overflow = axis === "x" ? style.overflowX : style.overflowY;
  if (overflow !== "auto" && overflow !== "scroll" && overflow !== "overlay") return false;
  return axis === "x" ? el.scrollWidth > el.clientWidth + 1 : el.scrollHeight > el.clientHeight + 1;
}

function scrollableAncestor(node: HTMLElement | null, axis: "x" | "y") {
  let current = node;
  while (current) {
    if (isScrollable(current, axis)) return current;
    current = current.parentElement;
  }
  return null;
}

function scrollRowTowardPointer(scroller: HTMLElement | null, x: number) {
  if (!scroller) return;
  const rect = scroller.getBoundingClientRect();
  if (x < rect.left + EDGE_SCROLL_MARGIN) scroller.scrollLeft -= EDGE_SCROLL_STEP;
  else if (x > rect.right - EDGE_SCROLL_MARGIN) scroller.scrollLeft += EDGE_SCROLL_STEP;
}

function pushSample(samples: ScrollSample[], x: number, y: number, t: number) {
  samples.push({ t, x, y });
  while (samples.length > 1 && t - samples[0].t > SAMPLE_WINDOW_MS) samples.shift();
}

function flingVelocity(samples: ScrollSample[], axis: "x" | "y") {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  const first = samples[0];
  const dt = last.t - first.t;
  if (dt < 16) return 0;
  const delta = axis === "y" ? last.y - first.y : last.x - first.x;
  const velocity = (-delta / dt) * FLING_BOOST;
  if (Math.abs(velocity) < MIN_FLING_VELOCITY) return 0;
  return Math.max(-MAX_FLING_VELOCITY, Math.min(MAX_FLING_VELOCITY, velocity));
}

export function Hand({
  cards,
  selected,
  onSelect,
  onPlay,
  orderKey,
  player,
}: {
  cards: string[];
  selected: string[];
  onSelect: (id: string) => void;
  onPlay?: (id: string) => void;
  orderKey?: string;
  player?: PlayerState;
}) {
  const availableGoods = player ? islandGoods(player) : undefined;
  const [order, setOrder] = useState(cards);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const drag = useRef<DragState | null>(null);
  const lastTap = useRef<{ id: string; time: number } | null>(null);
  const cardsRef = useRef(cards);
  const onSelectRef = useRef(onSelect);
  const onPlayRef = useRef(onPlay);
  const dragFrame = useRef<number | null>(null);
  const momentumFrame = useRef<number | null>(null);
  const momentum = useRef<{
    scroller: HTMLElement;
    axis: "x" | "y";
    velocity: number;
    lastTime: number;
  } | null>(null);
  const visible = reconcile(order, cards);
  const orderStamp = visible.join("|");
  cardsRef.current = cards;
  onSelectRef.current = onSelect;
  onPlayRef.current = onPlay;

  useEffect(() => {
    setOrder(readSavedOrder(orderKey, cards));
    setHydratedKey(orderKey ?? null);
    // cards are reconciled by the next effect; polling must not reload order mid-drag
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey]);

  useEffect(() => {
    setOrder((current) => {
      const next = reconcile(current, cards);
      return sameOrder(next, current) ? current : next;
    });
  }, [cards]);

  useEffect(() => {
    if (!orderKey || hydratedKey !== orderKey) return;
    localStorage.setItem(orderKey, JSON.stringify(visible));
  }, [hydratedKey, orderKey, orderStamp, visible]);

  useEffect(() => {
    function clearHold(current: DragState) {
      if (current.holdTimer !== null) {
        window.clearTimeout(current.holdTimer);
        current.holdTimer = null;
      }
    }

    function stopDragScroll() {
      if (dragFrame.current !== null) {
        window.cancelAnimationFrame(dragFrame.current);
        dragFrame.current = null;
      }
    }

    function stopMomentum() {
      if (momentumFrame.current !== null) {
        window.cancelAnimationFrame(momentumFrame.current);
        momentumFrame.current = null;
      }
      momentum.current = null;
    }

    function runMomentum(now: number) {
      const current = momentum.current;
      if (!current) {
        momentumFrame.current = null;
        return;
      }
      const dt = Math.min(32, Math.max(0, now - current.lastTime));
      current.lastTime = now;
      const maxScroll = current.axis === "y"
        ? current.scroller.scrollHeight - current.scroller.clientHeight
        : current.scroller.scrollWidth - current.scroller.clientWidth;
      const next = (current.axis === "y" ? current.scroller.scrollTop : current.scroller.scrollLeft) + current.velocity * dt;
      const clamped = Math.max(0, Math.min(maxScroll, next));
      if (current.axis === "y") current.scroller.scrollTop = clamped;
      else current.scroller.scrollLeft = clamped;
      current.velocity *= Math.exp(-FLING_FRICTION * dt);
      const hitEdge = clamped === 0 || clamped === maxScroll;
      if (hitEdge || Math.abs(current.velocity) < MIN_MOMENTUM) {
        stopMomentum();
        return;
      }
      momentumFrame.current = window.requestAnimationFrame(runMomentum);
    }

    function startMomentum(scroller: HTMLElement, axis: "x" | "y", velocity: number) {
      stopMomentum();
      if (velocity === 0) return;
      momentum.current = { scroller, axis, velocity, lastTime: performance.now() };
      momentumFrame.current = window.requestAnimationFrame(runMomentum);
    }

    function reorderTowardPointer(current: DragState) {
      const overId = cardIdNearPoint(current.lastX, current.lastY);
      if (!overId || overId === current.id) return;
      setOrder((orderNow) => moveCard(reconcile(orderNow, cardsRef.current), current.id, overId));
    }

    function runDragScroll() {
      const current = drag.current;
      if (!current?.armed || !current.moved || current.scrolling) {
        dragFrame.current = null;
        return;
      }
      scrollRowTowardPointer(current.scrollerX, current.lastX);
      reorderTowardPointer(current);
      dragFrame.current = window.requestAnimationFrame(runDragScroll);
    }

    function startDragScroll() {
      if (dragFrame.current !== null) return;
      dragFrame.current = window.requestAnimationFrame(runDragScroll);
    }

    function onPointerMove(event: PointerEvent) {
      const current = drag.current;
      if (!current || event.pointerId !== current.pointerId) return;

      if (current.scrolling) {
        const scroller = current.scrollAxis === "y" ? current.scrollerY : current.scrollerX;
        if (scroller) {
          if (current.scrollAxis === "y") scroller.scrollTop -= event.clientY - current.lastY;
          else scroller.scrollLeft -= event.clientX - current.lastX;
        }
        current.lastX = event.clientX;
        current.lastY = event.clientY;
        pushSample(current.samples, event.clientX, event.clientY, performance.now());
        event.preventDefault();
        return;
      }

      const dx = event.clientX - current.startX;
      const dy = event.clientY - current.startY;
      const distance = Math.hypot(dx, dy);

      if (!current.armed) {
        if (distance < SWIPE_THRESHOLD) return;
        clearHold(current);
        const horizontal = Math.abs(dx) >= Math.abs(dy);
        const scroller = horizontal ? current.scrollerX : current.scrollerY;
        if (current.touch && scroller) {
          const now = performance.now();
          current.scrolling = true;
          current.scrollAxis = horizontal ? "x" : "y";
          current.moved = true;
          if (horizontal) scroller.scrollLeft -= dx;
          else scroller.scrollTop -= dy;
          current.lastX = event.clientX;
          current.lastY = event.clientY;
          current.samples = [
            { t: now - 1, x: current.startX, y: current.startY },
            { t: now, x: event.clientX, y: event.clientY },
          ];
          event.preventDefault();
          return;
        }
        drag.current = null;
        return;
      }

      current.lastX = event.clientX;
      current.lastY = event.clientY;
      if (!current.moved && distance < DRAG_THRESHOLD) return;
      current.moved = true;
      setDragging(current.id);
      event.preventDefault();
      scrollRowTowardPointer(current.scrollerX, current.lastX);
      reorderTowardPointer(current);
      startDragScroll();
    }

    function finish(event: PointerEvent, select: boolean) {
      const current = drag.current;
      if (!current || event.pointerId !== current.pointerId) return;
      clearHold(current);
      stopDragScroll();
      drag.current = null;
      setDragging(null);
      if (current.scrolling && current.scrollAxis) {
        const scroller = current.scrollAxis === "y" ? current.scrollerY : current.scrollerX;
        if (select && scroller) {
          pushSample(current.samples, event.clientX, event.clientY, performance.now());
          startMomentum(scroller, current.scrollAxis, flingVelocity(current.samples, current.scrollAxis));
        }
        return;
      }
      if (!select || current.moved) return;
      const play = onPlayRef.current;
      const now = performance.now();
      const previous = lastTap.current;
      if (play && previous && previous.id === current.id && now - previous.time <= DOUBLE_TAP_MS) {
        lastTap.current = null;
        play(current.id);
        return;
      }
      lastTap.current = { id: current.id, time: now };
      onSelectRef.current(current.id);
    }

    function onPointerUp(event: PointerEvent) {
      finish(event, true);
    }

    function onPointerCancel(event: PointerEvent) {
      finish(event, false);
    }

    function onTouchMove(event: TouchEvent) {
      const current = drag.current;
      if (!current) return;
      if (current.armed || current.scrolling) event.preventDefault();
    }

    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      stopDragScroll();
      stopMomentum();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("touchmove", onTouchMove);
    };
  }, []);

  function onPointerDown(id: string, event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    if (momentumFrame.current !== null) {
      window.cancelAnimationFrame(momentumFrame.current);
      momentumFrame.current = null;
      momentum.current = null;
    }
    const touch = event.pointerType === "touch";
    const current: DragState = {
      id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false,
      armed: !touch,
      touch,
      scrolling: false,
      scrollAxis: null,
      holdTimer: null,
      scrollerX: scrollableAncestor(event.currentTarget, "x"),
      scrollerY: scrollableAncestor(event.currentTarget, "y"),
      samples: [],
    };
    drag.current = current;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Window listeners still track the drag if capture is unavailable.
    }
    if (touch) {
      current.holdTimer = window.setTimeout(() => {
        if (drag.current !== current) return;
        current.armed = true;
        current.moved = true;
        setDragging(id);
      }, TOUCH_HOLD_MS);
    }
  }

  return (
    <div className="hand">
      <h3>Рука ({cards.length})</h3>
      <div className="cards">
        {visible.map((id) => {
          const card = CARD_BY_ID[id];
          if (!card) return <div className="card" key={id}>Скрытая карта</div>;
          const picked = selected.includes(id);
          return (
            <button
              key={id}
              type="button"
              data-hand-card={id}
              draggable={false}
              className={`card-pick${picked ? " selected" : ""}${dragging === id ? " dragging" : ""}`}
              aria-pressed={picked}
              aria-label={onPlay
                ? `${card.name}. Enter или пробел разыгрывает карту. Двойное нажатие тоже разыгрывает. Перетащите, чтобы изменить порядок`
                : `${card.name}. Перетащите, чтобы изменить порядок`}
              onPointerDown={(event) => onPointerDown(id, event)}
              onDoubleClick={(event) => event.preventDefault()}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  if (onPlay) onPlay(id);
                  else onSelect(id);
                }
              }}
            >
              <ResidentCard card={card} selected={picked} availableGoods={availableGoods} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
