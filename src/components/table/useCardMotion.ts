"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { CARD_BY_ID } from "@/game/data";
import type { DeckId, PlayerState } from "@/game/types";
import { cardFlightTiming, planCardMotions, type CardMotionPlan, type MotionSnapshot } from "@/components/table/cardMotion";
import { playCardDealSfx, playCardMotionSfx, playCardMotionStillSfx, unlockSfx } from "@/lib/sfx";

type Shot = { rect: DOMRect; mark: string; node: HTMLElement };

const ARC: Record<CardMotionPlan["kind"], number> = {
  play: -46,
  draw: -28,
  return: -36,
  discard: -18,
};

const TILT: Record<CardMotionPlan["kind"], number> = {
  play: -8,
  draw: 7,
  return: 6,
  discard: -5,
};

function snapshotOf(player: PlayerState): MotionSnapshot {
  return {
    hand: player.hand,
    played: player.played.map((card) => ({ uid: card.uid, defId: card.defId })),
  };
}

function prefersStill() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function cardFace(el: HTMLElement) {
  return el.classList.contains("resident-card") ? el : el.querySelector<HTMLElement>(".resident-card") ?? el;
}

function shownRect(el: HTMLElement | null) {
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return null;
  return rect;
}

function prepareClone(source: HTMLElement) {
  const clone = source.cloneNode(true) as HTMLElement;
  clone.removeAttribute("id");
  clone.querySelectorAll<HTMLElement>("[id]").forEach((node) => node.removeAttribute("id"));
  clone.style.visibility = "";
  clone.style.animation = "";
  clone.style.width = "100%";
  clone.style.height = "100%";
  clone.style.boxSizing = "border-box";
  clone.style.margin = "0";
  const portrait = source.querySelector<HTMLElement>(".resident-portrait");
  const clonePortrait = clone.querySelector<HTMLElement>(".resident-portrait");
  if (portrait && clonePortrait) {
    const rect = portrait.getBoundingClientRect();
    if (rect.height > 2) {
      clonePortrait.style.height = `${rect.height}px`;
      clonePortrait.style.maxHeight = `${rect.height}px`;
    }
  }
  return clone;
}

function conceal(el: HTMLElement) {
  el.style.visibility = "hidden";
  let released = false;
  return () => {
    if (released) return;
    released = true;
    el.style.visibility = "";
    el.style.animation = "card-motion-land 340ms cubic-bezier(0.16, 0.84, 0.24, 1)";
    const clear = () => {
      el.style.animation = "";
    };
    el.addEventListener("animationend", clear, { once: true });
    window.setTimeout(clear, 420);
  };
}

function bringIntoView(el: HTMLElement) {
  let parent = el.parentElement;
  while (parent) {
    const style = getComputedStyle(parent);
    const canY = style.overflowY === "auto" || style.overflowY === "scroll";
    const canX = style.overflowX === "auto" || style.overflowX === "scroll";
    if ((canY && parent.scrollHeight > parent.clientHeight + 1) || (canX && parent.scrollWidth > parent.clientWidth + 1)) {
      const box = parent.getBoundingClientRect();
      const rect = el.getBoundingClientRect();
      if (canY) {
        if (rect.top < box.top) parent.scrollTop -= box.top - rect.top + 6;
        else if (rect.bottom > box.bottom) parent.scrollTop += rect.bottom - box.bottom + 6;
      }
      if (canX) {
        if (rect.left < box.left) parent.scrollLeft -= box.left - rect.left + 6;
        else if (rect.right > box.right) parent.scrollLeft += rect.right - box.right + 6;
      }
    }
    parent = parent.parentElement;
  }
}

function tabRect(label: string) {
  const tab = [...document.querySelectorAll<HTMLElement>(".table-tab")].find((el) => el.textContent?.trim() === label);
  return shownRect(tab ?? null);
}

function deckRect(deck: DeckId, fallback: DOMRect) {
  const pile = document.querySelector<HTMLElement>(`[data-supply-deck="${deck}"]`);
  const cards = pile?.querySelectorAll<HTMLElement>(".deck-card:not(.ghost)");
  const card = cards && cards.length > 0 ? cards[cards.length - 1] : pile;
  const rect = shownRect(card ?? null);
  if (rect) return rect;
  const width = Math.max(34, fallback.width * 0.4);
  const height = Math.max(48, fallback.height * 0.4);
  return new DOMRect(fallback.left + (fallback.width - width) / 2, -height - 8, width, height);
}

function makeBack(deck: DeckId) {
  const back = document.createElement("div");
  back.className = `card-motion-back deck-${deck}`;
  return back;
}

function mountHost(node: HTMLElement, from: DOMRect, context: "hand" | "played" | "deck") {
  const host = document.createElement("div");
  host.className = context === "hand"
    ? "card-motion-host table-hand"
    : context === "played"
      ? "card-motion-host player-side table-player"
      : "card-motion-host";
  host.setAttribute("aria-hidden", "true");
  host.style.left = `${from.left}px`;
  host.style.top = `${from.top}px`;
  host.style.width = `${from.width}px`;
  host.style.height = `${from.height}px`;
  host.appendChild(node);
  document.body.appendChild(host);
  return host;
}

function fly(host: HTMLElement, from: DOMRect, to: DOMRect, plan: CardMotionPlan) {
  const scale = to.width / from.width;
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const midScale = 1 + (scale - 1) * 0.55;
  const { delay, duration } = cardFlightTiming(plan);
  return host.animate(
    [
      { transform: "translate(0px, 0px) scale(1) rotate(0deg)", opacity: 1, easing: "cubic-bezier(0.22, 0.72, 0.2, 1)" },
      {
        transform: `translate(${dx * 0.48}px, ${dy * 0.4 + ARC[plan.kind]}px) scale(${midScale}) rotate(${TILT[plan.kind]}deg)`,
        opacity: 1,
        offset: 0.46,
        easing: "cubic-bezier(0.22, 0.72, 0.2, 1)",
      },
      {
        transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(0deg)`,
        opacity: plan.kind === "discard" ? 0.05 : 1,
      },
    ],
    { duration, delay, fill: "both" },
  );
}

function handButton(id: string) {
  return document.querySelector<HTMLElement>(`.table-hand [data-hand-card="${CSS.escape(id)}"]`);
}

function playedCard(uid: string) {
  return document.querySelector<HTMLElement>(`.player-aside [data-played-uid="${CSS.escape(uid)}"]`);
}

function syncMap(nodes: HTMLElement[], keyOf: (el: HTMLElement) => string | null, map: Map<string, Shot>) {
  const seen = new Set<string>();
  for (const el of nodes) {
    const id = keyOf(el);
    if (!id) continue;
    seen.add(id);
    const face = cardFace(el);
    const rect = face.getBoundingClientRect();
    const prev = map.get(id);
    if (rect.width < 2 || rect.height < 2) continue;
    const mark = `${el.className}|${face.className}`;
    if (prev && prev.mark === mark) {
      prev.rect = rect;
      continue;
    }
    map.set(id, { rect, mark, node: prepareClone(face) });
  }
  for (const id of [...map.keys()]) {
    if (!seen.has(id)) map.delete(id);
  }
}

export function useCardMotion(player: PlayerState | null, phase: string | null) {
  const handShots = useRef(new Map<string, Shot>());
  const playedShots = useRef(new Map<string, Shot>());
  const snapshotRef = useRef<MotionSnapshot & { seat: number } | null>(null);
  const phaseRef = useRef<string | null>(null);
  const stops = useRef(new Set<() => void>());

  function syncShots() {
    syncMap(
      [...document.querySelectorAll<HTMLElement>(".table-hand [data-hand-card]")],
      (el) => el.dataset.handCard ?? null,
      handShots.current,
    );
    syncMap(
      [...document.querySelectorAll<HTMLElement>(".player-aside [data-played-uid]")],
      (el) => el.dataset.playedUid ?? null,
      playedShots.current,
    );
  }

  function launch(plans: CardMotionPlan[]) {
    if (plans.length === 0) return;
    const still = prefersStill();
    const bulkDraw = plans.filter((plan) => plan.kind === "draw").length >= 6;
    if (bulkDraw) playCardDealSfx();
    if (still) {
      const kinds = new Set(plans.map((plan) => plan.kind));
      for (const kind of kinds) playCardMotionStillSfx(kind);
    } else {
      for (const plan of plans) {
        playCardMotionSfx(plan.kind, cardFlightTiming(plan), bulkDraw && plan.kind === "draw");
      }
    }
    if (still) return;
    if (bulkDraw) {
      const scroller = document.querySelector<HTMLElement>(".table-hand .cards");
      if (scroller) scroller.scrollLeft = 0;
    }

    for (const plan of plans) {
      if (plan.kind === "play") {
        const shot = handShots.current.get(plan.cardId);
        const destEl = playedCard(plan.playedUid);
        if (destEl) bringIntoView(destEl);
        const to = shownRect(destEl) ?? shownRect(document.querySelector<HTMLElement>(".player-aside [data-played-block]")) ?? tabRect("Остров");
        const from = shot?.rect ?? tabRect("Рука");
        if (!from || !to) continue;
        const reveal = destEl && shownRect(destEl) ? conceal(destEl) : null;
        const deck = CARD_BY_ID[plan.cardId]?.deck ?? "basic";
        const node = shot ? shot.node.cloneNode(true) as HTMLElement : makeBack(deck);
        const host = mountHost(node, from, shot ? "hand" : "deck");
        const motion = fly(host, from, to, plan);
        bind(host, motion, reveal);
        continue;
      }

      if (plan.kind === "return") {
        const shot = playedShots.current.get(plan.playedUid);
        const button = handButton(plan.cardId);
        const face = button ? cardFace(button) : null;
        if (button) bringIntoView(button);
        const to = shownRect(face) ?? tabRect("Рука");
        const from = shot?.rect ?? tabRect("Остров");
        if (!from || !to) continue;
        const reveal = button && shownRect(button) ? conceal(button) : null;
        const deck = CARD_BY_ID[plan.cardId]?.deck ?? "basic";
        const node = shot ? shot.node.cloneNode(true) as HTMLElement : makeBack(deck);
        const host = mountHost(node, from, shot ? "played" : "deck");
        const motion = fly(host, from, to, plan);
        bind(host, motion, reveal);
        continue;
      }

      if (plan.kind === "draw") {
        const button = handButton(plan.cardId);
        const face = button ? cardFace(button) : null;
        if (!bulkDraw && button) bringIntoView(button);
        const to = shownRect(face) ?? tabRect("Рука");
        if (!to) continue;
        const deck = CARD_BY_ID[plan.cardId]?.deck ?? "basic";
        const from = deckRect(deck, to);
        const reveal = button && shownRect(button) ? conceal(button) : null;
        const back = document.createElement("div");
        back.className = `card-motion-back deck-${deck}`;
        const host = mountHost(back, from, "deck");
        const motion = fly(host, from, to, plan);
        bind(host, motion, reveal);
        continue;
      }

      const shot = handShots.current.get(plan.cardId);
      if (!shot) continue;
      const deck = CARD_BY_ID[plan.cardId]?.deck ?? "basic";
      const to = deckRect(deck, shot.rect);
      const host = mountHost(shot.node.cloneNode(true) as HTMLElement, shot.rect, "hand");
      const motion = fly(host, shot.rect, to, plan);
      bind(host, motion, null);
    }
  }

  function bind(host: HTMLElement, motion: Animation, reveal: (() => void) | null) {
    let settled = false;
    const stop = () => {
      if (settled) return;
      settled = true;
      stops.current.delete(stop);
      if (motion.playState !== "finished") motion.cancel();
      host.remove();
      reveal?.();
    };
    stops.current.add(stop);
    motion.finished.then(stop).catch(stop);
  }

  useEffect(() => {
    const active = stops.current;
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        syncShots();
      });
    };
    unlockSfx();
    schedule();
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    window.addEventListener("pointermove", schedule);
    window.addEventListener("pointerup", schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pointermove", schedule);
      window.removeEventListener("pointerup", schedule);
      for (const stop of active) stop();
      active.clear();
    };
  }, []);

  const handKey = player?.hand.join("\n") ?? "";
  const playedKey = player?.played.map((card) => card.uid).join("\n") ?? "";
  const seat = player?.seat ?? -1;

  useLayoutEffect(() => {
    const fromLobby = phaseRef.current === "lobby" && phase === "playing";
    phaseRef.current = phase;
    const next = player ? { ...snapshotOf(player), seat: player.seat } : null;
    const prev = snapshotRef.current;
    snapshotRef.current = next;
    if (!next) return;
    if (!prev) {
      if (fromLobby && next.hand.length > 0) launch(planCardMotions({ hand: [], played: [] }, next));
      syncShots();
      return;
    }
    if (prev.seat !== next.seat) {
      syncShots();
      return;
    }
    launch(planCardMotions(prev, next));
    syncShots();
    // Positions are read from the DOM; the keys are the state that changes them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handKey, playedKey, seat, phase]);
}
