import { describe, expect, it } from 'vitest';
import { isStructuralRule } from './structuralRule';

describe('isStructuralRule', () => {
  it('accepts region', () => { expect(isStructuralRule('region')).toBe(true); });
  it('accepts landmark-* rules', () => { expect(isStructuralRule('landmark-banner')).toBe(true); });
  it('rejects element rules', () => { expect(isStructuralRule('color-contrast')).toBe(false); });
});
