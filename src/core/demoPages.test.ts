import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { sanitize } from './sanitize';

// DOMPurify drops any element whose text looks like markup (mXSS protection), so a CSS comment
// such as "/* <label> */" silently removes a whole stylesheet. Demo pages must survive sanitizing intact.
describe('demo pages survive sanitize with their styles and language', () => {
  for (const name of ['bakery', 'newsletter', 'events']) {
    it(name, () => {
      const raw = readFileSync(path.resolve(__dirname, `../../demo/pages/${name}.html`), 'utf8');
      const clean = sanitize(raw);
      expect((clean.match(/<style/g) ?? []).length).toBe((raw.match(/<style/g) ?? []).length);
      expect(/<html[^>]*\blang=/.test(clean)).toBe(/<html[^>]*\blang=/.test(raw));
    });
  }
});
