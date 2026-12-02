import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { statusText } from './StatusLine';

describe('Property 13: status line format (R8.1, R8.5)', () => {
  it('states the count, agrees in number, and never claims accessibility', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 500 }), (n) => {
      const t = statusText(n);
      if (/accessible|compliant|certified/i.test(t)) return false;
      if (n === 0) return t === 'No detectable barriers of these kinds found.';
      return t.startsWith(`${String(n)} `) && (n === 1 ? t.includes('barrier holds') : t.includes('barriers hold')) && t.endsWith('Bind them with Kiro.');
    }));
  });
});
