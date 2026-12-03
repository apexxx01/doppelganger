import { useContext, useEffect, useId, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { isSettled, stepSpring, type SpringState } from '../core/spring';
import { FrameLoopContext } from './useFrameLoop';
import { StaticSeam } from './StaticSeam';
import styles from './Seam.module.css';

interface SeamProps {
  position: number; // 0–100
  onChange: (position: number) => void;
  /** Calm_Mode: render the still silver line, with no ripple, wobble or spring (R3.9). */
  calm?: boolean | undefined;
  /** Test_Seam: forces the result of the filter capability check. Production never sets it. */
  filterSupported?: boolean | undefined;
}

const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/** The largest displacement in px the filter may apply, ripple and bulge together (R3.2). */
export const MAX_DISPLACEMENT_PX = 6;
/** A released or moved Seam is forced to rest after this long without motion, inside the 1200 ms limit (R3.4). */
export const SETTLE_CAP_MS = 1100;

/** True when the browser can run the SVG turbulence and displacement filter (R3.10). */
export function supportsSeamFilter(): boolean {
  return (
    typeof SVGFETurbulenceElement !== 'undefined' &&
    typeof SVGFEDisplacementMapElement !== 'undefined' &&
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('filter', 'url(#seam)')
  );
}

/**
 * WAI-ARIA APG slider: the mercury seam that divides the living page from its twin.
 * Position and keyboard behaviour are the slider's. The mercury look is a band that
 * ripples and lags the position on the shared Frame_Loop.
 */
export function Seam({ position, onChange, calm = false, filterSupported }: SeamProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLSpanElement>(null);
  const turbulenceRef = useRef<SVGFETurbulenceElement>(null);
  const displacementRef = useRef<SVGFEDisplacementMapElement>(null);
  const filterId = `seam-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const loop = useContext(FrameLoopContext)?.loop;

  const supported = filterSupported ?? supportsSeamFilter();
  const animated = supported && !calm;

  const targetRef = useRef(position);
  useEffect(() => {
    targetRef.current = position;
  }, [position]);
  const draggingRef = useRef(false);

  // Ripple, spring and bulge are one Frame_Loop effect (R12.1). It lags the band behind the position.
  useEffect(() => {
    if (!animated || !loop) return;
    let spring: SpringState = { x: targetRef.current, v: 0 };
    let lastTarget = targetRef.current;
    let quietMs = 0;
    const effect = (deltaMs: number, nowMs: number): void => {
      const target = targetRef.current;
      if (draggingRef.current || target !== lastTarget) quietMs = 0;
      else quietMs += deltaMs;
      lastTarget = target;

      spring = stepSpring(spring, target, deltaMs);
      if (isSettled(spring, target) || (quietMs >= SETTLE_CAP_MS && !draggingRef.current)) {
        spring = { x: target, v: 0 };
      }

      const width = trackRef.current?.offsetWidth ?? 0;
      const lagPx = ((spring.x - target) / 100) * width;
      const t = nowMs / 1000;
      const ripple = 2.5 + 1.5 * Math.sin(t * 2.3) * Math.cos(t * 0.7);
      const bulge = Math.min(2, Math.abs(lagPx) / 12);
      const scale = Math.min(MAX_DISPLACEMENT_PX, Math.max(0, ripple + bulge));

      displacementRef.current?.setAttribute('scale', scale.toFixed(2));
      turbulenceRef.current?.setAttribute('baseFrequency', `0.015 ${(0.07 + 0.02 * Math.sin(t * 1.3)).toFixed(4)}`);
      const stretch = 1 + Math.min(0.6, Math.abs(lagPx) / 40);
      const band = bandRef.current;
      if (band) band.style.transform = `translateX(${lagPx.toFixed(2)}px) scaleX(${stretch.toFixed(3)})`;
    };
    const unregister = loop.register(effect);
    const bandEl = bandRef.current;
    return () => {
      unregister();
      if (bandEl) bandEl.style.transform = '';
    };
  }, [animated, loop]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? 10 : 1;
    const next =
      e.key === 'ArrowRight' || e.key === 'ArrowUp' ? position + step
      : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? position - step
      : e.key === 'PageUp' ? position + 10
      : e.key === 'PageDown' ? position - 10
      : e.key === 'Home' ? 0
      : e.key === 'End' ? 100
      : null;
    if (next === null) return;
    e.preventDefault();
    onChange(clamp(next));
  }

  function fromPointer(e: PointerEvent<HTMLElement>) {
    const track = trackRef.current;
    if (!track) return;
    const box = track.getBoundingClientRect();
    if (box.width === 0) return;
    onChange(clamp(((e.clientX - box.left) / box.width) * 100));
  }

  return (
    <div ref={trackRef} className={styles.track}>
      {animated && (
        <svg className={styles.filterDefs} width="0" height="0" aria-hidden="true" focusable="false">
          <filter id={filterId} x="-200%" y="0" width="500%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence ref={turbulenceRef} type="fractalNoise" baseFrequency="0.015 0.07" numOctaves={2} seed={7} result="noise" />
            <feDisplacementMap ref={displacementRef} in="SourceGraphic" in2="noise" scale="3" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      <div
        className={styles.thumb}
        role="slider"
        aria-label="Mirror reveal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={position}
        aria-valuetext={`${String(100 - position)}% of the twin revealed`}
        tabIndex={0}
        style={{ left: `${String(position)}%` }}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          fromPointer(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e);
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
      >
        {animated ? (
          <StaticSeam ref={bandRef} className={styles.band} style={{ filter: `url(#${filterId})` }} />
        ) : (
          <StaticSeam />
        )}
        <span className={styles.grip} aria-hidden="true" />
      </div>
    </div>
  );
}
