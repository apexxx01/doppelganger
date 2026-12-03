import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import styles from './CrackSlider.module.css';

interface CrackSliderProps {
  position: number; // 0–100
  onChange: (position: number) => void;
}

const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/** WAI-ARIA APG slider: the crack that divides the living page from its twin. */
export function CrackSlider({ position, onChange }: CrackSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);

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
          fromPointer(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e);
        }}
        onPointerUp={(e) => {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
      >
        <span className={styles.crack} aria-hidden="true" />
        <span className={styles.grip} aria-hidden="true" />
      </div>
    </div>
  );
}
