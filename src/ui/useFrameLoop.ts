import { createContext, useContext, useEffect, useState } from 'react';
import { createFrameLoop, type Clock, type FrameLoop } from '../core/frameLoop';
import type { FlashBudget } from '../core/flashBudget';

/**
 * What the provider in App shares with every animated effect: the one Frame_Loop
 * and the one flash budget, so every effect reads the same instances from context.
 */
export interface FrameLoopContextValue {
  loop: FrameLoop;
  flashBudget: FlashBudget;
}

export const FrameLoopContext = createContext<FrameLoopContextValue | null>(null);

/**
 * Test_Seam: the loop mirrors `isRunning()` into this attribute on <html>
 * ("running" or "stopped"). Nothing in the UI reads it, so it changes nothing visitors see.
 */
export const FRAME_LOOP_ATTRIBUTE = 'data-frame-loop';

/** The only place in the app that calls requestAnimationFrame (R12.1). */
const realClock: Clock = {
  now: () => performance.now(),
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => {
    cancelAnimationFrame(handle);
  },
};

function reportRunning(running: boolean): void {
  document.documentElement.setAttribute(FRAME_LOOP_ATTRIBUTE, running ? 'running' : 'stopped');
}

/**
 * Creates the one real Frame_Loop for the app. It pauses while the document is
 * hidden (R12.4) and while Calm_Mode is on (R9.6).
 */
export function useCreateFrameLoop(calm: boolean): FrameLoop {
  const [loop] = useState(() => {
    const created = createFrameLoop(realClock, { onRunningChange: reportRunning });
    reportRunning(false);
    return created;
  });
  const [hidden, setHidden] = useState(() => document.hidden);

  useEffect(() => {
    const onChange = (): void => {
      setHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', onChange);
    return () => {
      document.removeEventListener('visibilitychange', onChange);
    };
  }, []);

  useEffect(() => {
    loop.setVisible(!hidden && !calm);
  }, [loop, hidden, calm]);

  return loop;
}

/** Returns the shared Frame_Loop. Throws with a fix if no provider is above. */
export function useFrameLoop(): FrameLoop {
  const value = useContext(FrameLoopContext);
  if (!value) throw new Error('useFrameLoop needs a FrameLoopContext.Provider above it. Render the component inside <App />.');
  return value.loop;
}
