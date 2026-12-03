/** Pulses per second at one barrier. */
export const HEARTBEAT_MIN_RATE = 0.5
/** Upper bound on pulses per second. */
export const HEARTBEAT_MAX_RATE = 2
/** Added pulses per second for each barrier beyond the first. */
const STEP = 0.25

/**
 * Heartbeat_Vignette pulse rate in pulses per second.
 * 0.5 at 1 barrier, rising by 0.25 per extra barrier, capped at 2 (reached at 7).
 * Only called for counts of 1 or more; smaller or non-finite-low values return the minimum.
 */
export function heartbeatRate(barrierCount: number): number {
  if (!(barrierCount > 1)) return HEARTBEAT_MIN_RATE
  return Math.min(HEARTBEAT_MAX_RATE, HEARTBEAT_MIN_RATE + STEP * (barrierCount - 1))
}
