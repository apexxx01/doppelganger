/**
 * Ash particles shared by the Fading creature (its static ash shed) and the
 * "Hear it healed" dissolve. Pure and deterministic: no clock, no randomness. A
 * Frame_Loop effect samples `ashPose` and writes the result as inline styles.
 */

/** How long one banished Monster takes to rise into ash, in ms. */
export const ASH_MS = 1200;
/** Ash specks per dissolving Monster. */
export const ASH_COUNT = 24;

/** The three specks drawn on the static Fading creature, in its 48x32 viewBox. */
export const FADING_ASH: readonly { cx: number; cy: number; r: number; opacity: number }[] = [
  { cx: 34, cy: 22, r: 1.4, opacity: 0.6 },
  { cx: 39, cy: 27, r: 1.1, opacity: 0.45 },
  { cx: 30, cy: 28, r: 0.9, opacity: 0.35 },
];

export interface AshParticle {
  /** Start position as a fraction of the element's width and height (0 to 1). */
  x: number;
  y: number;
  /** Horizontal drift and rise in px over the particle's life. */
  drift: number;
  rise: number;
  /** Diameter in px. */
  size: number;
  /** Delay before the particle lets go, in ms. */
  delayMs: number;
}

/** Small seeded PRNG (mulberry32). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The same `count` and `seed` always give the same particles. */
export function ashParticles(count: number, seed: number): AshParticle[] {
  const next = mulberry32(seed);
  return Array.from({ length: Math.max(0, count) }, () => ({
    x: next(),
    y: next(),
    drift: (next() - 0.5) * 24,
    rise: 24 + next() * 36,
    size: 1.5 + next() * 2.5,
    delayMs: next() * (ASH_MS * 0.5),
  }));
}

export interface AshPose {
  dx: number;
  dy: number;
  opacity: number;
}

/** Pose of one particle `elapsedMs` after the dissolve starts. Invisible before its delay and after ASH_MS. */
export function ashPose(particle: AshParticle, elapsedMs: number): AshPose {
  const life = ASH_MS - particle.delayMs;
  const t = (elapsedMs - particle.delayMs) / life;
  if (t <= 0 || t >= 1) return { dx: 0, dy: 0, opacity: t <= 0 ? 0.7 : 0 };
  return { dx: particle.drift * t, dy: -particle.rise * t, opacity: 0.7 * (1 - t) };
}

/** How far a Monster has dissolved, 0 (whole) to 1 (gone), `elapsedMs` after the dissolve starts. */
export function dissolveAmount(elapsedMs: number): number {
  return Math.min(1, Math.max(0, elapsedMs / ASH_MS));
}
