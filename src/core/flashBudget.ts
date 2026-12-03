/**
 * Shared flash budget. Every effect that changes brightness asks here first, so
 * the whole app admits at most `maxPerWindow` brightness events in any rolling
 * `windowMs` span. The caller supplies the time, so this stays deterministic.
 */
export interface FlashBudget {
  /** Returns true and records the event when it fits the budget. Returns false otherwise. */
  request(nowMs: number): boolean;
}

export function createFlashBudget(maxPerWindow = 3, windowMs = 1000): FlashBudget {
  /** Timestamps of admitted events, oldest first. */
  let admitted: number[] = [];
  return {
    request(nowMs: number): boolean {
      // An event at time t counts against any window (nowMs - windowMs, nowMs] that contains t.
      admitted = admitted.filter((t) => t > nowMs - windowMs);
      if (admitted.length >= maxPerWindow) return false;
      admitted.push(nowMs);
      return true;
    },
  };
}
