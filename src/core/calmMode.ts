/**
 * Calm_Mode persistence (mirror-redesign R9.7, R9.8, R9.9).
 *
 * Pure: the storage object is injected. Nothing here throws, and a `null`
 * storage (unavailable or blocked) is accepted. The caller keeps the state in
 * memory when `storeCalmMode` reports that it could not persist.
 */

/** The `localStorage` key that holds the Calm_Mode state ("1" on, "0" off). */
export const CALM_MODE_STORAGE_KEY = 'doppelganger.calmMode';

/** The subset of `Storage` that Calm_Mode uses. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Reads the stored state. Returns `false` when nothing is stored, storage is `null`, or reading throws. */
export function loadCalmMode(storage: StorageLike | null): boolean {
  if (storage === null) return false;
  try {
    return storage.getItem(CALM_MODE_STORAGE_KEY) === '1';
  } catch {
    // Storage may be blocked (private mode, policy). The caller's in-memory state stays authoritative.
    return false;
  }
}

/** Writes the state. Returns `true` when it was persisted, `false` when storage is `null` or throws. */
export function storeCalmMode(storage: StorageLike | null, value: boolean): boolean {
  if (storage === null) return false;
  try {
    storage.setItem(CALM_MODE_STORAGE_KEY, value ? '1' : '0');
    return true;
  } catch {
    // Quota or policy failure: keep the state in memory only, show the user nothing (R9.8).
    return false;
  }
}
