import type { BestiaryEntry } from './bestiary.js';

/**
 * Runs `fn` against the global jsdom `document` with `<body>` replaced by
 * `bodyHtml`, then restores the original body markup, even if `fn` throws.
 *
 * The global document is used instead of `createHTMLDocument` because
 * `computeAccessibleName` needs a Document attached to a window.
 */
export function withBodyHtml<T>(bodyHtml: string, fn: (doc: Document) => T): T {
  const original = globalThis.document.body.innerHTML;
  globalThis.document.body.innerHTML = bodyHtml;
  try {
    return fn(globalThis.document);
  } finally {
    globalThis.document.body.innerHTML = original;
  }
}

/** Builds a BestiaryEntry that points at `selector`. */
export function makeEntry(selector: string, earId: string, overrides: Partial<BestiaryEntry> = {}): BestiaryEntry {
  const ruleId = /^DG-(.+)-\d+$/.exec(earId)?.[1] ?? 'unknown';
  return {
    monsterName: 'The Wraith',
    ruleId,
    wcagSC: 'per rule',
    impact: 'serious',
    selectors: [selector],
    elementCount: 1,
    earId,
    ...overrides,
  };
}
