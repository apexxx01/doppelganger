import { useContext, useEffect, useRef, type RefObject } from 'react';
import { heartbeatRate } from '../core/heartbeatRate';
import { FrameLoopContext } from './useFrameLoop';
import styles from './Atmosphere.module.css';

/** Mote count bounds (R7.1). The count inside them follows the canvas area. */
export const MOTE_MIN = 150;
export const MOTE_MAX = 400;
/** CSS pixels of canvas area per mote. */
const AREA_PER_MOTE = 5000;
/** Vignette opacity: resting level, and the largest rise per pulse (R7.4: 0.15 or less). */
const VIGNETTE_BASE = 0.3;
export const VIGNETTE_PULSE_STEP = 0.15;
/** How long one pulse takes to fade back to rest. */
const PULSE_FADE_MS = 380;
/** Candle_Glow reach for brightening motes (matches the glow diameter of 220px). */
const GLOW_RADIUS = 110;

interface Mote {
  /** Position as a fraction of the canvas, so resizing needs no regeneration. */
  x: number;
  y: number;
  /** Drift in fractions of the canvas per second. */
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

/** Mote count for a canvas of the given CSS size, within 150 to 400. */
export function moteCountFor(width: number, height: number): number {
  return Math.min(MOTE_MAX, Math.max(MOTE_MIN, Math.round((width * height) / AREA_PER_MOTE)));
}

/** Small seeded generator (mulberry32), so the same mote field appears every load. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeMotes(): Mote[] {
  const rand = seeded(7331);
  return Array.from({ length: MOTE_MAX }, () => ({
    x: rand(),
    y: rand(),
    vx: (rand() - 0.5) * 0.012,
    vy: -0.004 - rand() * 0.012,
    size: 0.6 + rand() * 1.4,
    phase: rand() * Math.PI * 2,
  }));
}

interface AtmosphereProps {
  /** Total barrier count, including structural ones. The vignette is drawn only for 1 or more. */
  barrierCount: number;
  /** Light_Target in client coordinates, or null. Motes brighten inside the glow. */
  pointerRef: RefObject<{ x: number; y: number } | null>;
  calm: boolean;
}

/**
 * Motes, low fog and the Heartbeat_Vignette on one Decorative_Canvas, drawn by one
 * Frame_Loop effect. The loop pauses while the document is hidden, so nothing here
 * listens for visibility itself. Calm_Mode renders nothing.
 */
export function Atmosphere({ barrierCount, pointerRef, calm }: AtmosphereProps) {
  const ctx = useContext(FrameLoopContext);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const countRef = useRef(barrierCount);

  useEffect(() => {
    countRef.current = barrierCount;
  });

  useEffect(() => {
    if (calm || !ctx) return;
    const canvas = canvasRef.current;
    const c2d = canvas?.getContext('2d');
    if (!canvas || !c2d) return;
    const { loop, flashBudget } = ctx;
    const motes = makeMotes();
    let cssW = 1;
    let cssH = 1;

    // Backing store is CSS size times devicePixelRatio, redone on any change (R12.5).
    const size = (): void => {
      const dpr = window.devicePixelRatio || 1;
      const box = canvas.getBoundingClientRect();
      cssW = Math.max(1, box.width);
      cssH = Math.max(1, box.height);
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
    };
    size();
    window.addEventListener('resize', size);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(size);
    ro?.observe(canvas);

    let nextBeat: number | null = null;
    let pulseAt = -Infinity;
    let pulseOn = false;

    const effect = (deltaMs: number, nowMs: number): void => {
      const dt = Math.min(deltaMs, 100) / 1000;
      const dpr = canvas.width / cssW || 1;
      c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      c2d.clearRect(0, 0, cssW, cssH);

      // Motes drift and wrap. They glow warmer inside the Candle_Glow.
      const box = canvas.getBoundingClientRect();
      const glow = pointerRef.current
        ? { x: pointerRef.current.x - box.left, y: pointerRef.current.y - box.top }
        : null;
      const count = moteCountFor(cssW, cssH);
      for (let i = 0; i < count; i += 1) {
        const m = motes[i];
        if (!m) continue;
        m.x = (m.x + m.vx * dt + 1) % 1;
        m.y = (m.y + m.vy * dt + 1) % 1;
        const px = m.x * cssW;
        const py = m.y * cssH;
        const twinkle = 0.5 + 0.5 * Math.sin(nowMs / 900 + m.phase);
        const lit = glow && Math.hypot(px - glow.x, py - glow.y) < GLOW_RADIUS ? 1 : 0;
        c2d.fillStyle = `rgb(244 226 190 / ${String(0.08 + twinkle * 0.12 + lit * 0.35)})`;
        c2d.beginPath();
        c2d.arc(px, py, m.size, 0, Math.PI * 2);
        c2d.fill();
      }

      // Fog: soft ellipses rolling sideways along the bottom edge.
      for (let i = 0; i < 3; i += 1) {
        const cx = ((((nowMs / (26000 + i * 9000)) + i * 0.37) % 1) * 1.4 - 0.2) * cssW;
        const g = c2d.createRadialGradient(cx, cssH, 0, cx, cssH, cssW * 0.4);
        g.addColorStop(0, 'rgb(221 227 230 / 0.16)');
        g.addColorStop(1, 'rgb(221 227 230 / 0)');
        c2d.fillStyle = g;
        c2d.fillRect(0, cssH * 0.7, cssW, cssH * 0.3);
      }

      // Heartbeat_Vignette: one beat per period. A beat that does not fit the shared flash budget is skipped.
      const barriers = countRef.current;
      if (barriers >= 1) {
        const period = 1000 / heartbeatRate(barriers);
        nextBeat ??= nowMs;
        if (nowMs >= nextBeat) {
          nextBeat = nowMs + period;
          pulseOn = flashBudget.request(nowMs);
          if (pulseOn) pulseAt = nowMs;
        }
        const rise = pulseOn ? VIGNETTE_PULSE_STEP * Math.max(0, 1 - (nowMs - pulseAt) / PULSE_FADE_MS) : 0;
        const opacity = VIGNETTE_BASE + rise;
        const v = c2d.createRadialGradient(cssW / 2, cssH / 2, Math.min(cssW, cssH) * 0.35, cssW / 2, cssH / 2, Math.hypot(cssW, cssH) / 2);
        v.addColorStop(0, 'rgb(36 26 23 / 0)');
        v.addColorStop(1, `rgb(36 26 23 / ${opacity.toFixed(3)})`);
        c2d.fillStyle = v;
        c2d.fillRect(0, 0, cssW, cssH);
      } else {
        nextBeat = null;
      }
    };

    const unregister = loop.register(effect);
    return () => {
      unregister();
      window.removeEventListener('resize', size);
      ro?.disconnect();
      c2d.setTransform(1, 0, 0, 1, 0, 0);
      c2d.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [calm, ctx, pointerRef]);

  if (calm) return null;
  return <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" data-testid="atmosphere" />;
}
