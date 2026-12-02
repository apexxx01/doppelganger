import { describe, it, expect } from 'vitest';
import { haunt } from './haunt';
import type { BestiaryEntry } from '../core/bestiary';

const entry = (ruleId: string, sel: string, n = 1): BestiaryEntry => ({
  monsterName: 'x', ruleId, wcagSC: '1', impact: 'serious', selectors: [sel], elementCount: 1, earId: `DG-${ruleId}-${String(n)}`,
});

describe('haunt', () => {
  it('tags each failing element with its rule, injects one style, and is idempotent', () => {
    const doc = new DOMParser().parseFromString('<html><head></head><body><img id="a" src="x.jpg"><button id="b"></button></body></html>', 'text/html');
    const entries = [entry('image-alt', '#a'), entry('button-name', '#b')];
    expect(haunt(doc, entries)).toBe(2);
    expect(haunt(doc, entries)).toBe(2);
    expect(doc.getElementById('a')?.getAttribute('data-dg-haunt')).toBe('image-alt');
    expect(doc.getElementById('b')?.getAttribute('data-dg-haunt')).toBe('button-name');
    expect(doc.querySelectorAll('#dg-haunt')).toHaveLength(1);
  });

  it('clears old tags when the barriers are gone (the twin heals)', () => {
    const doc = new DOMParser().parseFromString('<html><head></head><body><img id="a" src="x.jpg"></body></html>', 'text/html');
    haunt(doc, [entry('image-alt', '#a')]);
    haunt(doc, []);
    expect(doc.querySelector('[data-dg-haunt]')).toBeNull();
  });

  it('skips selectors that do not resolve instead of throwing', () => {
    const doc = new DOMParser().parseFromString('<html><body></body></html>', 'text/html');
    expect(haunt(doc, [entry('image-alt', '#missing'), entry('label', ':::bad')])).toBe(0);
  });
});
