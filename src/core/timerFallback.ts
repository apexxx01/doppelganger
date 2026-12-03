/**
 * Duration, in milliseconds, that the Timer_Fallback shows one caption before
 * advancing to the next utterance (DG possession-voice R9.2, R9.8).
 *
 * Pure: no DOM, no React, no clock. Reading time assumes 150 words per minute
 * at rate 1. The result is never below 1200 ms and never increases as `rate`
 * increases. A `wordCount` below 1 is treated as 1.
 */
export function timerFallbackMs(wordCount: number, rate: number): number {
  const words = Math.max(1, wordCount);
  return Math.max(1200, (60000 / (150 * rate)) * words);
}
