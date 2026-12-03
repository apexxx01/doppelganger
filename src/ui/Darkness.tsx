import { forwardRef, useContext, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { FrameLoopContext } from './useFrameLoop';
import styles from './Darkness.module.css';

/** Base Candle_Glow diameter in px (R2.2: 220 plus or minus 20). Matches --candle-diameter. */
export const CANDLE_DIAMETER = 220;
/** Largest diameter change from the base. A swing of +5% to -5% is 10% in total (R2.4). */
const FLICKER_AMPLITUDE = 0.05;
/** One change at most every 340 ms is under 3 per second (R2.4, R11.1). The flash budget gates each one too. */
const FLICKER_INTERVAL_MS = 340;
/** Fixed cycle of diameter offsets, as a fraction of FLICKER_AMPLITUDE, so the flicker is deterministic. */
const FLICKER_STEPS = [0.8, -0.6, 1, -1, 0.4, -0.8, 0.2, -0.3];
/** Time constant of the glide to a focused element. */
const GLIDE_TAU_MS = 90;

export interface DarknessHandle {
  /** Moves the Light_Target to a point in window (client) coordinates, at once. */
  lightAt(clientX: number, clientY: number): void;
}

interface DarknessProps {
  /** True while the Darkness is on. When false nothing is rendered. */
  on: boolean;
  /** Calm_Mode: no flicker and no glide. The Darkness itself is turned off by the caller. */
  calm?: boolean | undefined;
}

const FOCUS_TARGETS = '.mark, [data-bestiary-row]';

/**
 * The Darkness and Candle_Glow. A near-black cover over the Twin with a radial mask
 * centred on the Light_Target (`--glow-x`, `--glow-y`). It is decoration only: no
 * pointer events, no content, never `inert` or `visibility: hidden`, so the Marks,
 * rows and Seam under and beside it stay focusable and in the accessibility tree.
 */
export const Darkness = forwardRef<DarknessHandle, DarknessProps>(function Darkness({ on, calm = false }, handle) {
  const rootRef = useRef<HTMLDivElement>(null);
  const context = useContext(FrameLoopContext);
  const loop = context?.loop;
  const flashBudget = context?.flashBudget;
  /** Where the glow is drawn now, and where it is heading. Local (layer) coordinates; null until first set. */
  const current = useRef<{ x: number; y: number } | null>(null);
  const goal = useRef<{ x: number; y: number } | null>(null);
  const diameter = useRef(CANDLE_DIAMETER);
  const warmth = useRef(0.18);

  const paint = (): void => {
    const el = rootRef.current;
    if (!el) return;
    if (current.current) {
      el.style.setProperty('--glow-x', `${current.current.x.toFixed(1)}px`);
      el.style.setProperty('--glow-y', `${current.current.y.toFixed(1)}px`);
    }
    el.style.setProperty('--glow-d', `${diameter.current.toFixed(1)}px`);
    el.style.setProperty('--glow-warmth', warmth.current.toFixed(3));
  };

  const toLocal = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const box = rootRef.current?.getBoundingClientRect();
    return box ? { x: clientX - box.left, y: clientY - box.top } : null;
  };

  useImperativeHandle(handle, () => ({
    lightAt(clientX, clientY) {
      const point = toLocal(clientX, clientY);
      if (!point) return;
      current.current = point;
      goal.current = point;
      paint();
    },
  }));

  // The glow keeps its last position across off/on and remounts (R2.7).
  useLayoutEffect(() => {
    if (on) paint();
  }, [on]);

  // Focus on a Bestiary_Row or Mark glides the Light_Target to that element's centre (R2.6).
  useEffect(() => {
    if (!on) return;
    const onFocusIn = (event: FocusEvent): void => {
      const target = event.target instanceof Element ? event.target.closest(FOCUS_TARGETS) : null;
      if (!target) return;
      const box = target.getBoundingClientRect();
      const point = toLocal(box.left + box.width / 2, box.top + box.height / 2);
      if (!point) return;
      goal.current = point;
      if (!current.current || calm || !loop) {
        current.current = point; // no Frame_Loop to glide on: snap
        paint();
      }
    };
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [on, calm, loop]);

  // Glide and flicker are one Frame_Loop effect (R12.1). Each flicker change asks the flash budget first.
  useEffect(() => {
    if (!on || calm || !loop) return;
    let lastChange = -Infinity;
    let step = 0;
    const effect = (deltaMs: number, nowMs: number): void => {
      let dirty = false;
      const from = current.current;
      const to = goal.current;
      if (from && to && (Math.abs(to.x - from.x) > 0.5 || Math.abs(to.y - from.y) > 0.5)) {
        const k = 1 - Math.exp(-deltaMs / GLIDE_TAU_MS);
        current.current = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
        dirty = true;
      } else if (from && to && (from.x !== to.x || from.y !== to.y)) {
        current.current = to;
        dirty = true;
      }
      if (nowMs - lastChange >= FLICKER_INTERVAL_MS && (flashBudget?.request(nowMs) ?? true)) {
        lastChange = nowMs;
        const offset = (FLICKER_STEPS[step % FLICKER_STEPS.length] ?? 0) * FLICKER_AMPLITUDE;
        step += 1;
        diameter.current = CANDLE_DIAMETER * (1 + offset);
        warmth.current = 0.18 + offset * 0.6;
        dirty = true;
      }
      if (dirty) paint();
    };
    const unregister = loop.register(effect);
    return () => {
      unregister();
      diameter.current = CANDLE_DIAMETER;
      warmth.current = 0.18;
      paint();
    };
  }, [on, calm, loop, flashBudget]);

  if (!on) return null;
  return (
    <div ref={rootRef} className={styles.root} data-testid="darkness" aria-hidden="true">
      <div className={styles.darkness} />
      <div className={styles.warmth} />
    </div>
  );
});

interface LightTheRoomProps {
  lit: boolean;
  calm: boolean;
  onToggle: () => void;
}

/** "Light the room": pressed means the Darkness is off. Under Calm_Mode the room is always lit. */
export function LightTheRoom({ lit, calm, onToggle }: LightTheRoomProps) {
  return (
    <button
      type="button"
      className={styles.lightButton}
      aria-pressed={lit || calm}
      disabled={calm}
      onClick={onToggle}
    >
      Light the room
    </button>
  );
}
