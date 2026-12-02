import { describe, it, expect } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { CrackSlider } from './CrackSlider';

function Harness({ start = 50 }: { start?: number }) {
  const [pos, setPos] = useState(start);
  return <CrackSlider position={pos} onChange={setPos} />;
}

describe('CrackSlider (R6.2–R6.8)', () => {
  it('exposes the WAI-ARIA slider contract', () => {
    render(<Harness />);
    const s = screen.getByRole('slider', { name: 'Mirror reveal' });
    expect(s.getAttribute('aria-valuemin')).toBe('0');
    expect(s.getAttribute('aria-valuemax')).toBe('100');
    expect(s.getAttribute('aria-valuenow')).toBe('50');
    expect(s.tabIndex).toBe(0);
  });

  it('moves by 1 with arrows and clamps at the ends', () => {
    render(<Harness start={99} />);
    const s = screen.getByRole('slider');
    fireEvent.keyDown(s, { key: 'ArrowRight' });
    expect(s.getAttribute('aria-valuenow')).toBe('100');
    fireEvent.keyDown(s, { key: 'ArrowRight' });
    expect(s.getAttribute('aria-valuenow')).toBe('100');
    fireEvent.keyDown(s, { key: 'ArrowLeft' });
    expect(s.getAttribute('aria-valuenow')).toBe('99');
  });

  it('jumps with Home and End', () => {
    render(<Harness />);
    const s = screen.getByRole('slider');
    fireEvent.keyDown(s, { key: 'Home' });
    expect(s.getAttribute('aria-valuenow')).toBe('0');
    fireEvent.keyDown(s, { key: 'ArrowLeft' });
    expect(s.getAttribute('aria-valuenow')).toBe('0');
    fireEvent.keyDown(s, { key: 'End' });
    expect(s.getAttribute('aria-valuenow')).toBe('100');
  });
});
