import { useContext, useEffect, useRef, type RefObject } from 'react';
import { animatedCreatureIds, type MarkRect } from '../core/creatureCulling';
import {
  CREATURE_ANIMATION_LIMIT,
  blinkAmount,
  blinkInterval,
  firstBlinkAt,
  pupilDirection,
  slowPose,
} from '../core/creatureMotion';
import { CANDLE_DIAMETER } from './Darkness';
import { FrameLoopContext } from './useFrameLoop';

const PROPERTIES = ['--c-blink', '--c-px', '--c-py', '--c-ash', '--c-smudge', '--c-hole', '--c-swirl', '--c-wisp'] as const;

function clear(el: HTMLElement): void {
  for (const name of PROPERTIES) el.style.removeProperty(name);
  el.removeAttribute('data-animated');
}

/**
 * One Frame_Loop effect drives every Creature (R5.9, R12.1). Each frame it writes
 * custom properties on each `[data-ear-id]` mark; the CSS reads them, so there are
 * no free-running keyframes. Above CREATURE_ANIMATION_LIMIT Creatures, only those
 * near the view or the glow animate and the rest keep the static pose (R5.16).
 * Calm_Mode registers nothing, so every Creature keeps its static pose (R9.4).
 * Each blink asks the shared flash budget first.
 */
export function useCreatureAnimation(
  layerRef: RefObject<HTMLElement | null>,
  /** Latest pointer position in client coordinates, or null before the pointer has moved. */
  pointerRef: RefObject<{ x: number; y: number } | null>,
  rects: ReadonlyMap<string, MarkRect>,
  calm: boolean,
): void {
  const context = useContext(FrameLoopContext);
  const loop = context?.loop;
  const flashBudget = context?.flashBudget;
  const rectsRef = useRef(rects);
  useEffect(() => {
    rectsRef.current = rects;
  }, [rects]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || calm || !loop) return;
    const nextBlink = new Map<string, number>();
    const blinkStart = new Map<string, number>();
    let origin: number | null = null;

    const effect = (_deltaMs: number, nowMs: number): void => {
      origin ??= nowMs;
      const marks = layer.querySelectorAll<HTMLElement>('[data-ear-id]');
      const all = rectsRef.current;
      const box = layer.getBoundingClientRect();
      const viewport = layer.closest<HTMLElement>('[role="region"]');
      const pointer = pointerRef.current ? { x: pointerRef.current.x - box.left, y: pointerRef.current.y - box.top } : null;

      let animated: ReadonlySet<string> | null = null;
      if (all.size > CREATURE_ANIMATION_LIMIT) {
        const view: MarkRect = viewport
          ? { left: viewport.scrollLeft, top: viewport.scrollTop, width: viewport.clientWidth, height: viewport.clientHeight }
          : { left: 0, top: 0, width: box.width, height: box.height };
        animated = animatedCreatureIds(all, view, pointer ? { ...pointer, radius: CANDLE_DIAMETER / 2 } : null, CREATURE_ANIMATION_LIMIT);
      }

      marks.forEach((el, index) => {
        const id = el.dataset.earId ?? '';
        if (animated && !animated.has(id)) {
          if (el.hasAttribute('data-animated')) clear(el);
          return;
        }
        el.setAttribute('data-animated', '');

        let due = nextBlink.get(id);
        if (due === undefined) {
          due = firstBlinkAt(index, origin ?? nowMs);
          nextBlink.set(id, due);
        }
        if (nowMs >= due && (flashBudget?.request(nowMs) ?? true)) {
          blinkStart.set(id, nowMs);
          nextBlink.set(id, nowMs + blinkInterval(index));
        }
        const blink = blinkAmount(nowMs - (blinkStart.get(id) ?? -Infinity));

        const rect = all.get(id);
        const dir = rect
          ? pupilDirection({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, pointer)
          : { x: 0, y: 0 };
        const slow = slowPose(nowMs, index);

        const set = (name: (typeof PROPERTIES)[number], value: number): void => {
          el.style.setProperty(name, value.toFixed(3));
        };
        set('--c-blink', blink);
        set('--c-px', dir.x);
        set('--c-py', dir.y);
        set('--c-ash', slow.ash);
        set('--c-smudge', slow.smudge);
        set('--c-hole', slow.hole);
        set('--c-swirl', slow.swirl);
        set('--c-wisp', slow.wisp);
      });
    };

    const unregister = loop.register(effect);
    return () => {
      unregister();
      layer.querySelectorAll<HTMLElement>('[data-ear-id]').forEach(clear);
    };
  }, [layerRef, pointerRef, calm, loop, flashBudget]);
}
