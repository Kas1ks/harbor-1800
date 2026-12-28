export type MotionCard = { uid: string; defId: string };

export type MotionSnapshot = {
  hand: string[];
  played: MotionCard[];
};

export type CardMotionPlan =
  | { kind: "play"; cardId: string; playedUid: string; index: number }
  | { kind: "draw"; cardId: string; index: number }
  | { kind: "return"; cardId: string; playedUid: string; index: number }
  | { kind: "discard"; cardId: string; index: number };

export const CARD_MOTION_MS: Record<CardMotionPlan["kind"], number> = {
  play: 640,
  draw: 720,
  return: 580,
  discard: 460,
};

export function cardFlightTiming(plan: CardMotionPlan) {
  const step = plan.kind === "draw" && plan.index > 5 ? 36 : 52;
  const delay = (plan.kind === "draw" ? 60 : 0) + plan.index * step;
  return { delay, duration: CARD_MOTION_MS[plan.kind] };
}

export function planCardMotions(prev: MotionSnapshot | null, next: MotionSnapshot): CardMotionPlan[] {
  if (!prev) return [];
  const prevPlayed = new Set(prev.played.map((card) => card.uid));
  const nextPlayed = new Set(next.played.map((card) => card.uid));
  const prevHand = new Set(prev.hand);
  const nextHand = new Set(next.hand);
  const removedHand = prev.hand.filter((id) => !nextHand.has(id));
  const addedHand = next.hand.filter((id) => !prevHand.has(id));
  const addedPlayed = next.played.filter((card) => !prevPlayed.has(card.uid));
  const removedPlayed = prev.played.filter((card) => !nextPlayed.has(card.uid));
  const plans: CardMotionPlan[] = [];
  const usedHand = new Set<string>();
  const usedPlayed = new Set<string>();

  for (const card of addedPlayed) {
    if (usedHand.has(card.defId) || !removedHand.includes(card.defId)) continue;
    usedHand.add(card.defId);
    usedPlayed.add(card.uid);
    plans.push({ kind: "play", cardId: card.defId, playedUid: card.uid, index: 0 });
  }

  for (const id of addedHand) {
    const fromPlayed = removedPlayed.find((card) => card.defId === id && !usedPlayed.has(card.uid));
    if (fromPlayed) {
      usedPlayed.add(fromPlayed.uid);
      plans.push({ kind: "return", cardId: id, playedUid: fromPlayed.uid, index: 0 });
      continue;
    }
    plans.push({ kind: "draw", cardId: id, index: 0 });
  }

  for (const id of removedHand) {
    if (usedHand.has(id)) continue;
    plans.push({ kind: "discard", cardId: id, index: 0 });
  }

  const counts: Record<CardMotionPlan["kind"], number> = { play: 0, draw: 0, return: 0, discard: 0 };
  return plans.map((plan) => ({ ...plan, index: counts[plan.kind]++ }));
}
