/**
 * Pure motion curves for the Creatures. The Frame_Loop effect in the UI samples
 * these each frame and writes the results as CSS custom properties. No clock,
 * no randomness: the same time and index always give the same pose.
 */

/** More Creatures than this and only the ones near the view or the glow animate (R5.16). */
export const CREATURE_ANIMATION_LIMIT = 150;
/** How long one blink lasts. */
export const BLINK_MS = 180;
/** Gap between blinks for the first Creature. Each index adds a little so they do not blink together. */
export const BLINK_BASE_INTERVAL_MS = 3400;

export function blinkInterval(index: number): number {
  return BLINK_BASE_INTERVAL_MS + (index % 5) * 310;
}

/** First blink time for a Creature, spread across the first interval. */
export function firstBlinkAt(index: number, startMs: number): number {
  return startMs + 400 + ((index * 733) % 3000);
}

/** 0 = lid open, 1 = lid shut. A triangle over BLINK_MS. */
export function blinkAmount(sinceStartMs: number): number {
  if (sinceStartMs < 0 || sinceStartMs >= BLINK_MS) return 0;
  const half = BLINK_MS / 2;
  return sinceStartMs < half ? sinceStartMs / half : (BLINK_MS - sinceStartMs) / half;
}

/** Unit vector (clamped to length 1) from a Creature's centre toward the pointer. Zero when the pointer is unknown or on the centre. */
export function pupilDirection(
  centre: { x: number; y: number },
  pointer: { x: number; y: number } | null,
): { x: number; y: number } {
  if (!pointer) return { x: 0, y: 0 };
  const dx = pointer.x - centre.x;
  const dy = pointer.y - centre.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return { x: 0, y: 0 };
  const scale = Math.min(1, length / 120) / length;
  return { x: dx * scale, y: dy * scale };
}

export interface SlowPose {
  /** Fading: ash flecks drift down and fade, 0..1 per cycle. */
  ash: number;
  /** Nameless: smudge breathes, 0..1. */
  smudge: number;
  /** Void Link: hole shading depth, 0..1. */
  hole: number;
  /** Babbler: glyph swirl in degrees. */
  swirl: number;
  /** Wraith: wisp sway in svg units. */
  wisp: number;
}

const TAU = Math.PI * 2;

/** The slow, continuous motions. All are smooth, with periods of 2.5 s or more. */
export function slowPose(nowMs: number, index: number): SlowPose {
  const t = nowMs / 1000 + index * 0.37;
  return {
    ash: (t / 2.6) % 1,
    smudge: 0.5 + 0.5 * Math.sin((t / 3.2) * TAU),
    hole: 0.5 + 0.5 * Math.sin((t / 4.1) * TAU),
    swirl: 14 * Math.sin((t / 5) * TAU),
    wisp: 2.5 * Math.sin((t / 3.6) * TAU),
  };
}
