import { useContext, useEffect, type RefObject } from 'react';
import { FrameLoopContext } from './useFrameLoop';

/** Length of one shiver in ms. Requirement 6.2 allows 250 ms or less. */
export const SHIVER_MS = 240;
/** Widest colour fringe in px. */
const MAX_FRINGE_PX = 3;

/**
 * Colour-fringe width in px at `elapsedMs` into a shiver. Pure and deterministic:
 * a triangle envelope with a fast sign flip so the fringes jitter. Zero outside the shiver.
 */
export function shiverFringe(elapsedMs: number): number {
  if (elapsedMs < 0 || elapsedMs >= SHIVER_MS) return 0;
  const envelope = 1 - Math.abs((2 * elapsedMs) / SHIVER_MS - 1);
  const flip = Math.floor(elapsedMs / 40) % 2 === 0 ? 1 : -1;
  return envelope * MAX_FRINGE_PX * flip;
}

function clear(el: HTMLElement): void {
  el.style.removeProperty('--shiver-offset');
  el.style.removeProperty('opacity');
}

/**
 * On each utterance start (`speakingEarId` becomes a new non-null id) one Frame_Loop
 * effect drives a chromatic-aberration fringe on `overlayRef` for SHIVER_MS (R6.2).
 * The shiver is a brightness change, so it asks the shared flash budget first; a refused
 * request drops the shiver (R6.3, R11.1, R11.3). Calm_Mode never registers it (R6.8).
 * Cleanup unregisters, so Stop or the next utterance ends it at once.
 */
export function useShiverEffect(
  overlayRef: RefObject<HTMLElement | null>,
  speakingEarId: string | null,
  calm: boolean,
): void {
  const context = useContext(FrameLoopContext);
  const loop = context?.loop;
  const flashBudget = context?.flashBudget;

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || !loop || !flashBudget || calm || speakingEarId === null) return;
    let startMs: number | null = null;
    const effect = (_deltaMs: number, nowMs: number): void => {
      if (startMs === null) {
        if (!flashBudget.request(nowMs)) {
          unregister();
          return;
        }
        startMs = nowMs;
      }
      const elapsed = nowMs - startMs;
      if (elapsed >= SHIVER_MS) {
        clear(overlay);
        unregister();
        return;
      }
      overlay.style.setProperty('--shiver-offset', `${shiverFringe(elapsed).toFixed(2)}px`);
      overlay.style.setProperty('opacity', '1');
    };
    const unregister: () => void = loop.register(effect);
    return () => {
      unregister();
      clear(overlay);
    };
  }, [overlayRef, loop, flashBudget, calm, speakingEarId]);
}
