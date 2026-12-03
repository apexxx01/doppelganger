import { useContext, useEffect, useRef, type RefObject } from 'react';
import type { MarkRect } from '../core/creatureCulling';
import { ASH_COUNT, ASH_MS, ashParticles, ashPose, dissolveAmount } from './particles';
import { FrameLoopContext } from './useFrameLoop';

/** Stable per-Monster seed from its EARS id, so the same Monster always sheds the same ash. */
function seedFor(earId: string): number {
  let h = 2166136261;
  for (let i = 0; i < earId.length; i++) h = Math.imul(h ^ earId.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * "Hear it healed": while `healedEarId` is set, one Frame_Loop effect fades that Monster
 * and lifts ash specks off it for ASH_MS (R6.7, R12.1). The specks live in `ashRef`, a
 * decorative layer (aria-hidden, no pointer events). Calm_Mode registers nothing, so the
 * static spoken highlight carries the signal (R6.8). The cleanup removes the specks and
 * restores the Monster, so Stop ends it at once.
 */
export function useAshDissolve(
  layerRef: RefObject<HTMLElement | null>,
  ashRef: RefObject<HTMLElement | null>,
  rects: ReadonlyMap<string, MarkRect>,
  healedEarId: string | null,
  calm: boolean,
): void {
  const loop = useContext(FrameLoopContext)?.loop;
  const rectsRef = useRef(rects);
  useEffect(() => {
    rectsRef.current = rects;
  }, [rects]);

  useEffect(() => {
    const layer = layerRef.current;
    const ash = ashRef.current;
    if (!layer || !ash || !loop || calm || healedEarId === null) return;
    const rect = rectsRef.current.get(healedEarId);
    const mark = Array.from(layer.querySelectorAll<HTMLElement>('[data-ear-id]')).find((el) => el.dataset.earId === healedEarId);
    if (!rect || !mark) return;

    const particles = ashParticles(ASH_COUNT, seedFor(healedEarId));
    const specks = particles.map((p) => {
      const el = document.createElement('span');
      el.style.left = `${(rect.left + p.x * rect.width).toFixed(1)}px`;
      el.style.top = `${(rect.top + p.y * rect.height).toFixed(1)}px`;
      el.style.width = `${p.size.toFixed(1)}px`;
      el.style.height = `${p.size.toFixed(1)}px`;
      el.style.opacity = '0';
      ash.appendChild(el);
      return el;
    });

    let start: number | null = null;
    const effect = (_deltaMs: number, nowMs: number): void => {
      start ??= nowMs;
      const elapsed = nowMs - start;
      mark.style.setProperty('--c-dissolve', dissolveAmount(elapsed).toFixed(3));
      particles.forEach((p, i) => {
        const pose = ashPose(p, elapsed);
        const el = specks[i];
        if (!el) return;
        el.style.transform = `translate(${pose.dx.toFixed(1)}px, ${pose.dy.toFixed(1)}px)`;
        el.style.opacity = pose.opacity.toFixed(2);
      });
      if (elapsed >= ASH_MS) unregister();
    };
    const unregister: () => void = loop.register(effect);
    return () => {
      unregister();
      specks.forEach((el) => { el.remove(); });
      mark.style.removeProperty('--c-dissolve');
    };
  }, [layerRef, ashRef, loop, calm, healedEarId]);
}
