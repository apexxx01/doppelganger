import { useContext, useEffect, useRef, useState } from 'react';
import { FrameLoopContext } from './useFrameLoop';
import styles from './Intro.module.css';

/** The Tagline. It is real DOM text from the first render, so assistive technology reads it during the Intro (R8.4). */
export const TAGLINE = 'Every website has an evil twin. Kiro banishes it, for good.';

/** Timeline in ms: dark screen, candle lights the mirror, Tagline stroke, picker glow, end. */
const DARK_MS = 700;
const LIT_MS = 1800;
const STROKE_MS = 4800;
const END_MS = 6800;

/** One brightness change at most every 340 ms is under 3 per second (R8.9). The flash budget gates each one too. */
const CANDLE_INTERVAL_MS = 340;
const STROKE_GLOW_INTERVAL_MS = 400;
/** Fixed cycle, so the candle is deterministic. Each value is a fraction of full candle brightness. */
const CANDLE_STEPS = [1, 0.78, 0.92, 0.7, 1, 0.85];
const STROKE_GLOW_STEPS = [0.6, 1, 0.8];

interface IntroProps {
  calm: boolean;
  /** True while no mirror is shown. The Tagline stays on the empty screen after the Intro, and leaves once a reveal starts. */
  idle: boolean;
  /** True while the demo picker should glow (R8.3). */
  onGlow: (glow: boolean) => void;
}

/**
 * The arrival. A fixed overlay with `pointer-events: none`, below the Top_Bar, so no
 * control is ever blocked (R8.6). Any key, click or tap ends it at once (R8.5), which
 * includes "Reveal the twin" (R8.10). It plays once per mount, and Calm_Mode skips it.
 * Animation runs as one Frame_Loop effect; the listeners are on the window so the
 * overlay itself never needs to receive input.
 */
export function Intro({ calm, idle, onGlow }: IntroProps) {
  const context = useContext(FrameLoopContext);
  const loop = context?.loop;
  const flashBudget = context?.flashBudget;
  const [ended, setEnded] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // Calm_Mode skips the Intro, and turning it on mid-Intro ends it for good (R8.8, R8.7).
  if (calm && !ended) setEnded(true);
  // With no Frame_Loop to animate on, the final state shows at once.
  const active = !ended && !calm && loop !== undefined;

  // Any input ends it at once (R8.5, R8.10). Nothing is prevented, so the input still does its normal job.
  useEffect(() => {
    if (!active) return;
    const end = (): void => {
      setEnded(true);
    };
    const events = ['keydown', 'pointerdown', 'click'] as const;
    for (const name of events) window.addEventListener(name, end);
    return () => {
      for (const name of events) window.removeEventListener(name, end);
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const root = rootRef.current;
    if (!root) return;
    let elapsed = 0;
    let lastCandle = -Infinity;
    let lastGlow = -Infinity;
    let candleStep = 0;
    let glowStep = 0;
    let candle = 0;
    let strokeGlow = 0.6;
    let glowing = false;
    let finished = false;

    const effect = (deltaMs: number, nowMs: number): void => {
      if (finished) return;
      elapsed += deltaMs;
      const lit = Math.min(1, Math.max(0, (elapsed - DARK_MS) / (LIT_MS - DARK_MS)));
      if (lit > 0 && nowMs - lastCandle >= CANDLE_INTERVAL_MS && (flashBudget?.request(nowMs) ?? true)) {
        lastCandle = nowMs;
        candle = CANDLE_STEPS[candleStep % CANDLE_STEPS.length] ?? 1;
        candleStep += 1;
      }
      const stroke = Math.min(1, Math.max(0, (elapsed - LIT_MS) / (STROKE_MS - LIT_MS)));
      if (stroke > 0 && stroke < 1 && nowMs - lastGlow >= STROKE_GLOW_INTERVAL_MS && (flashBudget?.request(nowMs) ?? true)) {
        lastGlow = nowMs;
        strokeGlow = STROKE_GLOW_STEPS[glowStep % STROKE_GLOW_STEPS.length] ?? 1;
        glowStep += 1;
      }
      root.style.setProperty('--intro-lit', lit.toFixed(3));
      root.style.setProperty('--intro-candle', (candle * lit).toFixed(3));
      root.style.setProperty('--intro-stroke', stroke.toFixed(3));
      root.style.setProperty('--intro-stroke-glow', strokeGlow.toFixed(2));
      if (!glowing && elapsed >= STROKE_MS) {
        glowing = true;
        onGlow(true);
      }
      if (elapsed >= END_MS) {
        finished = true;
        setEnded(true);
      }
    };
    const unregister = loop.register(effect);
    return () => {
      unregister();
      onGlow(false);
    };
  }, [active, loop, flashBudget, onGlow]);

  const showTagline = active || idle;
  if (!showTagline) return null;

  return (
    <section
      ref={rootRef}
      aria-label="Welcome"
      className={styles.root}
      data-testid="intro"
      data-intro={active ? 'playing' : 'done'}
    >
      {active && (
        <>
          <div className={styles.glass} aria-hidden="true" />
          <div className={styles.candle} aria-hidden="true" />
        </>
      )}
      <div className={styles.writing}>
        <p className={styles.tagline}>{TAGLINE}</p>
        {active && (
          <svg className={styles.stroke} viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d="M4 14 C 50 2, 96 22, 150 12 S 250 4, 300 14 S 370 18, 396 8" pathLength={1} />
          </svg>
        )}
      </div>
    </section>
  );
}
