/**
 * Damped spring for the Seam. Pure and deterministic: fixed sub-steps, no clock,
 * no DOM. Underdamped on purpose so a released Seam wobbles before it settles.
 */

export interface SpringState {
  /** Current position, in slider percent (0 to 100). */
  x: number;
  /** Velocity, in percent per second. */
  v: number;
}

export interface SpringConfig {
  stiffness: number;
  damping: number;
}

/**
 * Damping ratio about 0.54, natural frequency about 13 rad/s. The envelope
 * decays as e^(-7t), so a full-width 100% displacement is under 0.03% after 1100 ms.
 */
export const SEAM_SPRING: SpringConfig = { stiffness: 170, damping: 14 };

/** Settle thresholds, in percent and percent per second. */
export const SETTLE_POSITION = 0.05;
export const SETTLE_VELOCITY = 0.5;

const SUBSTEP_MS = 1000 / 240;
/** A long gap (a hidden tab, a slow frame) is capped so the integrator stays stable. */
const MAX_DT_MS = 100;

/** Advances the spring by `dtMs` toward `target`. */
export function stepSpring(
  state: SpringState,
  target: number,
  dtMs: number,
  config: SpringConfig = SEAM_SPRING,
): SpringState {
  let { x, v } = state;
  let remaining = Math.min(Math.max(dtMs, 0), MAX_DT_MS);
  while (remaining > 0) {
    const step = Math.min(SUBSTEP_MS, remaining) / 1000;
    v += (config.stiffness * (target - x) - config.damping * v) * step;
    x += v * step;
    remaining -= SUBSTEP_MS;
  }
  return { x, v };
}

export function isSettled(state: SpringState, target: number): boolean {
  return Math.abs(state.x - target) < SETTLE_POSITION && Math.abs(state.v) < SETTLE_VELOCITY;
}
