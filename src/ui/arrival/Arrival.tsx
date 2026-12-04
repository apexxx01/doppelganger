import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useFrameLoop } from '../useFrameLoop';
import type { ArrivalFrame, ArrivalRenderer } from './arrivalRenderer.mjs';
import { createSoftMirror } from './softMirror';
import styles from './Arrival.module.css';

const ENTRY_MS = 815;
const WRITE_MS = 2950;

interface ArrivalProps {
  calm: boolean;
  onEnter: () => void;
}

export function Arrival({ calm, onEnter }: ArrivalProps) {
  const [enteredMotion, setEnteredMotion] = useState(false);
  const [written, setWritten] = useState(false);
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const root = useRef<HTMLElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ArrivalRenderer | null>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const frame = useRef<ArrivalFrame>({ seconds: 0, aimX: 0, aimY: 0, dolly: 0, calm });
  const loop = useFrameLoop();

  useEffect(() => {
    const canvas = surface.current;
    const section = root.current;
    if (!canvas || !section || typeof ResizeObserver === 'undefined') return;

    let disposed = false;
    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      if (bounds.width === 0 || bounds.height === 0) return;
      renderer.current?.resize(bounds.width, bounds.height, Math.min(window.devicePixelRatio || 1, 2));
      renderer.current?.draw(frame.current);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(section);
    const visibility = new IntersectionObserver(([entry]) => {
      setVisible(Boolean(entry?.isIntersecting));
    });
    visibility.observe(section);

    const attach = (created: ArrivalRenderer | null) => {
      if (!created) return;
      renderer.current = created;
      resize();
      setReady(true);
    };
    void import('./arrivalRenderer.mjs').then(({ createArrivalRenderer }) => {
      if (!disposed) attach(createArrivalRenderer(canvas) ?? createSoftMirror(canvas));
    }).catch(() => {
      if (!disposed) attach(createSoftMirror(canvas));
    });

    return () => {
      disposed = true;
      observer.disconnect();
      visibility.disconnect();
      renderer.current?.dispose();
      renderer.current = null;
    };
  }, []);

  useEffect(() => {
    const pose = frame.current;
    pose.calm = calm;
    if (calm) {
      pose.aimX = 0;
      pose.aimY = 0;
      pose.dolly = 0;
      renderer.current?.draw(pose);
      return;
    }
    if (!ready || !visible) return;
    return loop.register((delta) => {
      pose.seconds += delta / 1000;
      pose.aimX += (pointer.current.x - pose.aimX) * 0.075;
      pose.aimY += (pointer.current.y - pose.aimY) * 0.075;
      if (enteredMotion) pose.dolly = Math.min(1, pose.dolly + delta / ENTRY_MS);
      renderer.current?.draw(pose);
    });
  }, [calm, enteredMotion, loop, ready, visible]);

  const playing = !written && !calm;
  useEffect(() => {
    if (!playing) return;
    const finishWriting = () => {
      frame.current.seconds = Math.max(frame.current.seconds, 0.95);
      setWritten(true);
    };
    const timer = window.setTimeout(finishWriting, WRITE_MS);
    window.addEventListener('keydown', finishWriting, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', finishWriting);
    };
  }, [playing]);

  useEffect(() => {
    if (!enteredMotion) return;
    const timer = window.setTimeout(onEnter, calm ? 0 : ENTRY_MS);
    return () => { window.clearTimeout(timer); };
  }, [calm, enteredMotion, onEnter]);

  function aim(event: PointerEvent<HTMLElement>) {
    if (calm || event.pointerType === 'touch') return;
    const box = event.currentTarget.getBoundingClientRect();
    pointer.current = {
      x: (event.clientX - box.left) / box.width * 2 - 1,
      y: (event.clientY - box.top) / box.height * 2 - 1,
    };
  }

  return (
    <section
      ref={root}
      className={styles.arrival}
      aria-label="The candlelit room"
      data-testid="intro"
      data-intro={playing ? 'playing' : 'done'}
      data-entering={enteredMotion ? '' : undefined}
      onPointerMove={aim}
      onPointerLeave={() => { pointer.current = { x: 0, y: 0 }; }}
    >
      <canvas ref={surface} className={styles.world} aria-hidden="true" />
      <p className={styles.mark} aria-hidden="true">DOPPELGÄNGER</p>
      <div className={styles.inscription}>
        <h2 className={styles.line}>
          <span>Every website has an</span>{' '}
          <em>evil twin.</em>{' '}
          <span>Kiro banishes it, for good.</span>
        </h2>
        <svg className={styles.steam} viewBox="0 0 360 36" aria-hidden="true" focusable="false">
          <path
            d="M10 23 C66 10 95 9 138 16 S217 31 259 18 S316 9 351 16 M134 27 C170 23 208 25 227 28"
            pathLength="1"
          />
        </svg>
      </div>
      <div className={styles.controls}>
        <button
          type="button"
          className={styles.enter}
          aria-disabled={enteredMotion || undefined}
          onClick={() => {
            if (calm) onEnter();
            else setEnteredMotion(true);
          }}
        >
          Look into the mirror <span aria-hidden="true">↘</span>
        </button>
        <span className={styles.hint}>Press any key to skip the opening animation</span>
      </div>
    </section>
  );
}
