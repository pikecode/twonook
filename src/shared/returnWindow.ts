const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function isReturnInWindow(elapsedMs: number): boolean {
  return elapsedMs >= 20 * HOUR && elapsedMs < 48 * HOUR;
}

// Include the last room created before midnight in China, even if it was created at 23:59.
export function hasCompleteWindow(day: string, now: number): boolean {
  const start = Date.parse(day + 'T00:00:00+08:00');
  return now >= start + (24 + 48) * HOUR;
}

// Day-7 return window: returning once between day 6 (144h) and day 8 (192h) after room creation.
export function isDay7ReturnInWindow(elapsedMs: number): boolean {
  return elapsedMs >= 6 * DAY && elapsedMs < 8 * DAY;
}

export function hasCompleteDay7Window(day: string, now: number): boolean {
  const start = Date.parse(day + 'T00:00:00+08:00');
  return now >= start + 9 * DAY;
}
