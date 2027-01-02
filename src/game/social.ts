export const TURN_LIMITS = [0, 60, 90, 120, 180] as const;
export type TurnLimitSec = (typeof TURN_LIMITS)[number];
export const DEFAULT_TURN_LIMIT_SEC: TurnLimitSec = 90;
export const ABSENT_AFTER_MS = 10 * 60 * 1000;
export const CHAT_TEXT_LIMIT = 200;
export const CHAT_HISTORY_LIMIT = 100;

export function turnLimitLabel(seconds: number) {
  if (!seconds) return "без таймера";
  if (seconds % 60 === 0) return `${seconds / 60} мин`;
  return `${seconds} с`;
}
