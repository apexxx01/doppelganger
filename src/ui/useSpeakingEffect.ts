import { useContext, useEffect, type RefObject } from 'react';
import { FrameLoopContext } from './useFrameLoop';

/** Tremble amplitude in px. Small enough to read as a shudder, not a jump. */
const TREMBLE_PX = 1.5;

/**
 * Tremble offset for a time in ms. Pure and deterministic; two out-of-phase waves
 * so the shudder is not a straight line.
 */
export function trembleOffset(nowMs: number): { x: number; y: number } {
  return {
    x: Math.sin(nowMs / 23) * TREMBLE_PX,
    y: Math.cos(nowMs / 31) * TREMBLE_PX,
  };
}

function clear(el: HTMLElement): void {
  el.style.removeProperty('--c-tx');
  el.style.removeProperty('--c-ty');
}

/**
 * While `speakingEarId` is set, one Frame_Loop effect trembles the matching Creature
 * through custom properties (R6.1, R12.1). Calm_Mode registers nothing: the static
 * oxblood outline on the Creature carries the signal (R6.8). When `speakingEarId`
 * becomes null the effect unregisters in this cleanup, so Stop ends it on the next
 * render (R6.9).
 */
export function useSpeakingEffect(
  layerRef: RefObject<HTMLElement | null>,
  speakingEarId: string | null,
  calm: boolean,
): void {
  const loop = useContext(FrameLoopContext)?.loop;

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || !loop || calm || speakingEarId === null) return;
    const effect = (_deltaMs: number, nowMs: number): void => {
      const { x, y } = trembleOffset(nowMs);
      layer.querySelectorAll<HTMLElement>('[data-ear-id]').forEach((el) => {
        if (el.dataset.earId !== speakingEarId) return;
        el.style.setProperty('--c-tx', `${x.toFixed(2)}px`);
        el.style.setProperty('--c-ty', `${y.toFixed(2)}px`);
      });
    };
    const unregister = loop.register(effect);
    return () => {
      unregister();
      layer.querySelectorAll<HTMLElement>('[data-ear-id]').forEach(clear);
    };
  }, [layerRef, loop, calm, speakingEarId]);
}
