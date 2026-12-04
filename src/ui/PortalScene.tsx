import { useContext, useEffect, useRef, type PointerEvent } from 'react';
import { FrameLoopContext } from './useFrameLoop';
import { drawPortal } from './drawPortal';
import styles from './PortalScene.module.css';

export function PortalScene({ calm }: { calm: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const aim = useRef<[number, number]>([0, 0]);
  const frameLoop = useContext(FrameLoopContext)?.loop;

  useEffect(() => {
    const surface = canvas.current;
    if (!surface || typeof ResizeObserver === 'undefined') return;
    const ctx = surface.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let elapsed = 0;
    const view: [number, number] = [0, 0];
    const render = () => {
      if (width > 0 && height > 0) drawPortal(ctx, width, height, elapsed, view);
    };
    const resize = () => {
      const bounds = surface.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      surface.width = Math.max(1, Math.round(width * ratio));
      surface.height = Math.max(1, Math.round(height * ratio));
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      render();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(surface);
    const unregister = !calm ? frameLoop?.register((delta) => {
      elapsed += delta / 1000;
      view[0] += (aim.current[0] - view[0]) * 0.09;
      view[1] += (aim.current[1] - view[1]) * 0.09;
      render();
    }) : undefined;
    return () => {
      observer.disconnect();
      unregister?.();
    };
  }, [calm, frameLoop]);

  function aimAt(event: PointerEvent<HTMLDivElement>) {
    if (calm || event.pointerType === 'touch') return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    if (width === 0 || height === 0) return;
    aim.current = [(event.clientX - left) / width * 2 - 1, (event.clientY - top) / height * 2 - 1];
  }

  return (
    <div aria-hidden="true" className={styles.scene} onPointerMove={aimAt} onPointerLeave={() => { aim.current = [0, 0]; }}>
      <div className={styles.grid} />
      <div className={styles.halo} />
      <div className={styles.shadow} />
      <canvas ref={canvas} className={styles.portal} />
    </div>
  );
}
