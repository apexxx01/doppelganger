import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { timerFallbackMs } from './timerFallback.js';

describe('timerFallbackMs', () => {
  it('gives 1200 ms for a 1-word utterance at rate 1', () => {
    expect(timerFallbackMs(1, 1)).toBe(1200);
  });
});

/**
 * Feature: possession-voice, Property 7: Timer fallback duration is bounded and monotonic
 * **Validates: Requirements 9.8, 11.7**
 */
describe('Property 7: Timer fallback duration is bounded and monotonic', () => {
  const rateArb = fc.double({ min: 0.5, max: 2, noNaN: true });
  const wordsArb = fc.integer({ min: 1, max: 500 });

  it('is at least 1200 ms for every rate and word count', () => {
    fc.assert(
      fc.property(wordsArb, rateArb, (words, rate) => {
        expect(timerFallbackMs(words, rate)).toBeGreaterThanOrEqual(1200);
      }),
      { numRuns: 200 },
    );
  });

  it('does not increase as rate increases', () => {
    fc.assert(
      fc.property(wordsArb, rateArb, rateArb, (words, a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(timerFallbackMs(words, hi)).toBeLessThanOrEqual(timerFallbackMs(words, lo));
      }),
      { numRuns: 200 },
    );
  });
});
