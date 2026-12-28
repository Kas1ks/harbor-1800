"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { GameState, PlayerState } from "@/game/types";
import { TIERS } from "@/game/types";
import { playFestivalSfx, unlockSfx } from "@/lib/sfx";

const FESTIVAL_MS = 1600;
const FESTIVAL_SUFFIX = " устраивает фестиваль";

export type FestivalShow = {
  title: string;
  onBoard: boolean;
};

type Mark = { node: HTMLElement; rect: DOMRect; kind: "cube" | "token" };

function appendedLogLines(prev: string[], next: string[]) {
  const maxDrop = Math.min(prev.length, 80);
  for (let drop = 0; drop <= maxDrop; drop++) {
    const kept = prev.slice(drop);
    if (kept.length > next.length) continue;
    if (kept.every((line, index) => line === next[index])) return next.slice(kept.length);
  }
  return [];
}

function festivalNames(lines: string[]) {
  return lines
    .filter((line) => line.endsWith(FESTIVAL_SUFFIX))
    .map((line) => line.slice(0, -FESTIVAL_SUFFIX.length));
}

function festivalKey(player: PlayerState) {
  return JSON.stringify({
    home: player.home,
    exhausted: player.exhausted,
    workplaces: player.tiles.map((tile) => tile.workplaces.map((place) => place.cube)),
    ships: player.tiles.map((tile) => tile.tokens ?? 0),
    cards: player.played.map((card) => [card.tradeTokens, card.exploreTokens, card.goods ?? []]),
    bonusTrade: player.bonusTrade,
    bonusExplore: player.bonusExplore,
    freeGoods: player.freeGoods,
  });
}

function festivalSettled(player: PlayerState) {
  if (TIERS.some((tier) => player.exhausted[tier] !== 0)) return false;
  if (player.bonusTrade || player.bonusExplore || player.freeGoods.length > 0) return false;
  if (player.played.some((card) => card.tradeTokens || card.exploreTokens || (card.goods?.length ?? 0) > 0)) return false;
  const placed = new Set(player.cells.map((cell) => cell.tileUid).filter(Boolean));
  for (const tile of player.tiles) {
    if (!placed.has(tile.uid)) continue;
    if (tile.workplaces.some((place) => place.cube)) return false;
    if (tile.kind === "ship" && (tile.tokens ?? 0) !== (tile.strength ?? 0)) return false;
  }
  return true;
}

function prefersStill() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function boardRoot(viewingRival: boolean) {
  return document.querySelector<HTMLElement>(viewingRival ? ".rival-view" : ".table-player");
}

function captureMarks(root: HTMLElement | null): Mark[] {
  if (!root) return [];
  const cubes = [...root.querySelectorAll<HTMLElement>(".worker-mark.filled")];
  const tokens = [...root.querySelectorAll<HTMLElement>(".resident-card-tokens .icon")];
  return [...cubes, ...tokens].flatMap((node) => {
    const rect = node.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return [];
    return [{ node, rect, kind: node.classList.contains("worker-mark") ? "cube" as const : "token" as const }];
  });
}

function homeTarget(root: HTMLElement | null) {
  const panel = root?.querySelector<HTMLElement>(".player-workers");
  const rect = panel?.getBoundingClientRect();
  if (rect && rect.width > 2) return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  return null;
}

function flyMark(mark: Mark, index: number, home: { x: number; y: number } | null) {
  const host = mark.node.cloneNode(true) as HTMLElement;
  host.classList.add("festival-ghost");
  host.style.left = `${mark.rect.left}px`;
  host.style.top = `${mark.rect.top}px`;
  host.style.width = `${mark.rect.width}px`;
  host.style.height = `${mark.rect.height}px`;
  document.body.appendChild(host);
  const dx = mark.kind === "cube" && home
    ? home.x - (mark.rect.left + mark.rect.width / 2)
    : (index % 2 === 0 ? -10 : 12);
  const dy = mark.kind === "cube" && home
    ? home.y - (mark.rect.top + mark.rect.height / 2)
    : -46 - (index % 3) * 8;
  const motion = host.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.35 - 18}px) scale(1.08)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(${mark.kind === "cube" ? 0.72 : 0.4})`, opacity: 0 },
    ],
    { duration: 780, delay: 180 + index * 36, easing: "cubic-bezier(0.22, 0.72, 0.2, 1)", fill: "both" },
  );
  const clear = () => host.remove();
  motion.finished.then(clear).catch(clear);
  window.setTimeout(clear, 1400);
}

export function FestivalFx({ title }: { title: string }) {
  return (
    <div className="festival-fx" role="status" aria-live="polite">
      <div className="festival-bunting" aria-hidden="true" />
      <div className="festival-banner">{title}</div>
      <span className="festival-spark s1" aria-hidden="true" />
      <span className="festival-spark s2" aria-hidden="true" />
      <span className="festival-spark s3" aria-hidden="true" />
      <span className="festival-spark s4" aria-hidden="true" />
      <span className="festival-spark s5" aria-hidden="true" />
      <span className="festival-spark s6" aria-hidden="true" />
    </div>
  );
}

export function useFestivalFx(
  state: GameState | null,
  seat: number | null,
  viewingSeat: number | null,
  onBoardFestival?: () => void,
) {
  const prevLog = useRef<string[] | null>(null);
  const prevPlayers = useRef<PlayerState[] | null>(null);
  const marks = useRef<Mark[]>([]);
  const timer = useRef<number | null>(null);
  const onBoardFestivalRef = useRef(onBoardFestival);
  const [show, setShow] = useState<FestivalShow | null>(null);
  onBoardFestivalRef.current = onBoardFestival;

  useEffect(() => {
    unlockSfx();
    const refresh = () => {
      const viewingRival = viewingSeat !== null && viewingSeat !== seat;
      marks.current = captureMarks(boardRoot(viewingRival));
    };
    window.addEventListener("scroll", refresh, true);
    window.addEventListener("resize", refresh);
    return () => {
      window.removeEventListener("scroll", refresh, true);
      window.removeEventListener("resize", refresh);
    };
  }, [seat, viewingSeat]);

  useLayoutEffect(() => {
    const viewingRival = viewingSeat !== null && viewingSeat !== seat;
    const root = boardRoot(viewingRival);
    const previous = prevLog.current;
    const previousPlayers = prevPlayers.current;
    prevLog.current = state?.log ?? null;
    prevPlayers.current = state?.players ?? null;
    if (!state || !previous) {
      marks.current = captureMarks(root);
      return;
    }
    const names = festivalNames(appendedLogLines(previous, state.log));
    const named = state.players.filter((player) => names.includes(player.name) && festivalSettled(player));
    const changed = named.filter((player) => {
      const before = previousPlayers?.find((item) => item.seat === player.seat);
      return !before || festivalKey(before) !== festivalKey(player);
    });
    const celebrants = changed.length > 0 ? changed : named;
    if (celebrants.length === 0) {
      marks.current = captureMarks(root);
      return;
    }

    const boardSeat = viewingSeat ?? seat;
    const onBoard = celebrants.some((player) => player.seat === boardSeat);
    const mine = celebrants.some((player) => player.seat === seat);
    const boardPlayer = celebrants.find((player) => player.seat === boardSeat);
    const title = onBoard && boardSeat === seat
      ? "Фестиваль"
      : onBoard && boardPlayer
        ? `${boardPlayer.name} устраивает фестиваль`
        : celebrants.length === 1
          ? `${celebrants[0].name} устраивает фестиваль`
          : `${celebrants.map((player) => player.name).join(", ")} устраивают фестиваль`;

    playFestivalSfx(mine || onBoard);
    if (onBoard) onBoardFestivalRef.current?.();
    if (onBoard && !prefersStill()) {
      const home = homeTarget(root);
      marks.current.forEach((mark, index) => flyMark(mark, index, home));
    }
    setShow({ title, onBoard });
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setShow(null);
    }, FESTIVAL_MS);
    marks.current = captureMarks(root);
  }, [state, seat, viewingSeat]);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  return show;
}
