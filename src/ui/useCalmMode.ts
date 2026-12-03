import { useCallback, useState, useSyncExternalStore } from 'react';
import { loadCalmMode, storeCalmMode, type StorageLike } from '../core/calmMode';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export interface CalmModeState {
  /** True when all motion and flashing effects must be off. */
  calm: boolean;
  /** True when the system asks for reduced motion. The toggle is then locked on. */
  locked: boolean;
  /** Flips the user's choice. Has no visible effect while `locked`. */
  toggle: () => void;
}

function getStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    // Accessing localStorage can throw when storage is blocked. Fall back to memory.
    return null;
  }
}

function getReducedMotionList(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  try {
    return window.matchMedia(REDUCED_MOTION_QUERY);
  } catch {
    return null;
  }
}

function readReducedMotion(): boolean {
  return getReducedMotionList()?.matches ?? false;
}

function subscribeReducedMotion(onChange: () => void): () => void {
  const list = getReducedMotionList();
  if (!list) return () => undefined;
  list.addEventListener('change', onChange);
  return () => {
    list.removeEventListener('change', onChange);
  };
}

/**
 * Calm_Mode state. `prefers-reduced-motion: reduce` takes precedence and locks
 * the toggle on (R9.2, R9.10). Otherwise the user's choice is read from
 * localStorage at mount, written on change, and kept in memory when storage is
 * unavailable (R9.7, R9.8, R9.9).
 */
export function useCalmMode(): CalmModeState {
  const [userChoice, setUserChoice] = useState<boolean>(() => loadCalmMode(getStorage()));
  const reduced = useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => false);

  const toggle = useCallback(() => {
    setUserChoice((previous) => {
      const next = !previous;
      storeCalmMode(getStorage(), next);
      return next;
    });
  }, []);

  return { calm: reduced || userChoice, locked: reduced, toggle };
}
