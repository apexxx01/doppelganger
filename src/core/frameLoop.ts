/**
 * Shared frame loop. Pure state machine: the clock and scheduler are injected,
 * so this module touches no DOM global and tests drive it with a fake clock.
 */

/** Time source and frame scheduler. The real one wraps performance.now and requestAnimationFrame. */
export interface Clock {
  /** Current time in milliseconds. */
  now(): number;
  /** Schedules `callback` for the next frame and returns a handle for `cancel`. */
  request(callback: () => void): number;
  /** Cancels a frame scheduled by `request`. */
  cancel(handle: number): void;
}

/** Called once per frame. `deltaMs` is the time since the previous frame (0 on the first frame after a start). */
export type Effect = (deltaMs: number, nowMs: number) => void;

export interface FrameLoop {
  /** Adds an effect and starts the loop if it is stopped and visible. Returns a function that removes it. */
  register(effect: Effect): () => void;
  /** Removes an effect. Does nothing if it is not registered. */
  unregister(effect: Effect): void;
  /** Tells the loop whether frames may run. A hidden loop schedules no frames. */
  setVisible(visible: boolean): void;
  /** True while a frame is scheduled: at least one effect is registered and the loop is visible. */
  isRunning(): boolean;
}

export interface FrameLoopOptions {
  /** Called whenever `isRunning()` changes. Used to expose the Test_Seam. */
  onRunningChange?: (running: boolean) => void;
}

export function createFrameLoop(clock: Clock, options: FrameLoopOptions = {}): FrameLoop {
  const effects = new Set<Effect>();
  let visible = true;
  let handle: number | null = null;
  let last = 0;
  let inFrame = false;

  const notify = (): void => {
    options.onRunningChange?.(handle !== null);
  };

  const schedule = (): void => {
    handle = clock.request(frame);
  };

  function frame(): void {
    handle = null;
    inFrame = true;
    const now = clock.now();
    const delta = Math.max(0, now - last);
    last = now;
    for (const effect of [...effects]) {
      if (!effects.has(effect)) continue; // removed earlier in this same frame
      try {
        effect(delta, now);
      } catch (error) {
        effects.delete(effect);
        console.error('Frame_Loop removed an effect that threw. The other effects keep running.', error);
      }
    }
    inFrame = false;
    if (visible && effects.size > 0) schedule();
    else notify();
  }

  const start = (): void => {
    if (inFrame || handle !== null || !visible || effects.size === 0) return;
    last = clock.now();
    schedule();
    notify();
  };

  const stop = (): void => {
    if (handle === null) return;
    clock.cancel(handle);
    handle = null;
    notify();
  };

  const unregister = (effect: Effect): void => {
    effects.delete(effect);
    if (effects.size === 0) stop();
  };

  return {
    register(effect) {
      effects.add(effect);
      start();
      return () => {
        unregister(effect);
      };
    },
    unregister,
    setVisible(next) {
      visible = next;
      if (next) start();
      else stop();
    },
    isRunning() {
      return handle !== null;
    },
  };
}
