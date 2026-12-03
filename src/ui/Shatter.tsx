import { useContext, useEffect, useReducer, useRef, type RefObject } from 'react';
import { generateShatter, SHATTER_MAX_DELAY_MS, type ShatterSegment } from '../core/shatterGeometry';
import { initialShatterRunState, isActiveShatterRun, shatterRunReducer } from '../core/shatterRun';
import { FrameLoopContext } from './useFrameLoop';
import styles from './Shatter.module.css';

/** One reveal. `origin` is a viewport (client) point for pointer activation, or null for the Mirror centre. */
export interface ShatterRequest {
  id: number;
  origin: { x: number; y: number } | null;
}

interface ShatterProps {
  request: ShatterRequest | null;
  /** The Mirror element that receives `data-shatter="done"`. */
  hostRef: RefObject<HTMLElement | null>;
  calm: boolean;
  /** Test_Seam: fixes the seed. Production never sets it. */
  shatterSeedOverride?: number | undefined;
}

/** Total run time in ms (R4.1: 900 ms plus or minus 100 ms). */
const DURATION_MS = SHATTER_MAX_DELAY_MS;
const FLASH_AT_MS = [0, 380];
const FLASH_LENGTH_MS = 90;

/** Seeds come from the UI layer, never from src/core. */
function freshSeed(): number {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return bytes[0] ?? 1;
}

/** Decorative_Canvas: silver cracks race out from the click point across the Mirror. */
export function Shatter({ request, hostRef, calm, shatterSeedOverride }: ShatterProps) {
  const ctx = useContext(FrameLoopContext);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [run, dispatch] = useReducer(shatterRunReducer, initialShatterRunState);
  const runRef = useRef(run);
  const requestRef = useRef<ShatterRequest | null>(null);
  const seedRef = useRef(shatterSeedOverride);

  // Refs are synced in an effect, declared before the run effect so it sees current values.
  useEffect(() => {
    runRef.current = run;
    seedRef.current = shatterSeedOverride;
  });

  // Size the backing store as CSS size times devicePixelRatio, and again whenever either changes.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size = (): void => {
      const dpr = window.devicePixelRatio || 1;
      const box = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(box.width * dpr));
      canvas.height = Math.max(1, Math.round(box.height * dpr));
    };
    size();
    window.addEventListener('resize', size);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(size);
    ro?.observe(canvas);
    return () => {
      window.removeEventListener('resize', size);
      ro?.disconnect();
    };
  }, []);

  // A new request starts a run, which cancels any run still playing.
  useEffect(() => {
    if (!request) return;
    requestRef.current = request;
    hostRef.current?.removeAttribute('data-shatter');
    dispatch({ type: 'start' });
  }, [request, hostRef]);

  useEffect(() => {
    const req = requestRef.current;
    if (!req || !run.running) return;
    const runId = run.activeRunId;
    const canvas = canvasRef.current;
    const finish = (): void => {
      const c2d = canvas?.getContext('2d');
      if (canvas && c2d) {
        c2d.setTransform(1, 0, 0, 1, 0, 0);
        c2d.clearRect(0, 0, canvas.width, canvas.height);
      }
      hostRef.current?.setAttribute('data-shatter', 'done');
      dispatch({ type: 'finish', runId });
    };
    if (calm || !ctx || !canvas) {
      finish();
      return;
    }
    const c2d = canvas.getContext('2d');
    if (!c2d) {
      finish();
      return;
    }
    hostRef.current?.setAttribute('data-shatter', 'running');

    // Convert the client point into Mirror (canvas) coordinates. Keyboard activation uses the centre.
    const box = canvas.getBoundingClientRect();
    const origin = req.origin
      ? { x: req.origin.x - box.left, y: req.origin.y - box.top }
      : { x: box.width / 2, y: box.height / 2 };
    const segments: ShatterSegment[] = generateShatter(
      seedRef.current ?? freshSeed(),
      origin,
      { width: box.width, height: box.height },
    );

    let startMs: number | null = null;
    let flashesDone = 0;
    let flashUntil = -1;
    const effect = (_delta: number, nowMs: number): void => {
      if (!isActiveShatterRun(runRef.current, runId)) return; // stale runs draw nothing
      startMs ??= nowMs;
      const elapsed = nowMs - startMs;
      if (elapsed >= DURATION_MS) {
        ctx.loop.unregister(effect);
        finish();
        return;
      }
      const dpr = canvas.width / Math.max(1, box.width) || 1;
      c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      c2d.clearRect(0, 0, box.width, box.height);

      // Each silver flash must fit the shared budget, or it is skipped.
      const next = FLASH_AT_MS[flashesDone];
      if (next !== undefined && elapsed >= next) {
        flashesDone += 1;
        if (ctx.flashBudget.request(nowMs)) flashUntil = elapsed + FLASH_LENGTH_MS;
      }
      if (elapsed < flashUntil) {
        c2d.fillStyle = 'rgb(244 247 248 / 0.22)';
        c2d.fillRect(0, 0, box.width, box.height);
      }

      c2d.lineCap = 'round';
      for (const s of segments) {
        if (s.delayMs > elapsed) continue;
        const age = Math.min(1, (elapsed - s.delayMs) / 200);
        c2d.strokeStyle = `rgb(244 247 248 / ${String(0.95 - age * 0.35)})`;
        c2d.lineWidth = 1.5 - age * 0.5;
        c2d.beginPath();
        c2d.moveTo(s.x1, s.y1);
        c2d.lineTo(s.x2, s.y2);
        c2d.stroke();
      }
    };
    const unregister = ctx.loop.register(effect);
    return () => {
      unregister();
    };
  }, [run.activeRunId, run.running, calm, ctx, hostRef]);

  return <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />;
}
