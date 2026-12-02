import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HonestyNote, HONESTY_TEXT } from './HonestyNote';

describe('HonestyNote (R8.2–R8.4)', () => {
  it('renders the exact text and is never hidden inline', () => {
    render(<HonestyNote />);
    const el = screen.getByText(HONESTY_TEXT);
    expect(el.textContent).toBe('Automated checks find only some barriers. A clean mirror is not a certificate.');
    const s = el.getAttribute('style') ?? '';
    expect(s).not.toMatch(/display:\s*none|visibility:\s*hidden|opacity:\s*0/);
    expect(el.hidden).toBe(false);
  });
});
