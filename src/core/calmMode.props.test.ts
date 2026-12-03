import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  CALM_MODE_STORAGE_KEY,
  loadCalmMode,
  storeCalmMode,
  type StorageLike,
} from './calmMode';

type Mode = 'working' | 'getThrows' | 'setThrows' | 'null';

function makeStorage(mode: Mode): StorageLike | null {
  if (mode === 'null') return null;
  const data = new Map<string, string>();
  return {
    getItem(key) {
      if (mode === 'getThrows') throw new Error('SecurityError: storage blocked');
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      if (mode === 'setThrows') throw new Error('QuotaExceededError');
      data.set(key, value);
    },
  };
}

const modeArb = fc.constantFrom<Mode>('working', 'getThrows', 'setThrows', 'null');

describe('calmMode persistence properties', () => {
  // Feature: mirror-redesign, Property 6: Calm_Mode persistence round-trips, even when storage throws
  // **Validates: Requirements 9.7, 9.8, 9.9, 13.9**
  it('load/store never throw, and a working storage round-trips the value', () => {
    fc.assert(
      fc.property(fc.boolean(), modeArb, (value, mode) => {
        const storage = makeStorage(mode);

        let stored: boolean | undefined;
        expect(() => {
          stored = storeCalmMode(storage, value);
        }).not.toThrow();

        let loaded: boolean | undefined;
        expect(() => {
          loaded = loadCalmMode(storage);
        }).not.toThrow();

        // store persists unless setItem throws or storage is null.
        expect(stored).toBe(mode === 'working' || mode === 'getThrows');
        if (mode === 'working') expect(loaded).toBe(value);
        if (mode === 'setThrows') expect(loaded).toBe(false);
        if (mode === 'getThrows' || mode === 'null') expect(loaded).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it('uses the documented storage key', () => {
    const storage = makeStorage('working')!;
    storeCalmMode(storage, true);
    expect(storage.getItem(CALM_MODE_STORAGE_KEY)).toBe('1');
  });
});
