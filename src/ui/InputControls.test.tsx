import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { computeAccessibleName } from 'dom-accessibility-api';
import { InputControls } from './InputControls';

describe('InputControls (R9)', () => {
  it('Property 14 example: reveal is disabled when both inputs are empty (R9.4)', () => {
    render(<InputControls busy={false} error={null} initialDemo="" onReveal={() => undefined} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Reveal the twin' }).disabled).toBe(true);
  });

  it('textarea and picker have accessible names (R9.1, R9.8) and the picker lists 3 demos (R9.2)', () => {
    render(<InputControls busy={false} error={null} onReveal={() => undefined} />);
    const ta = screen.getByRole('textbox');
    const sel = screen.getByRole('combobox');
    expect(computeAccessibleName(ta)).not.toBe('');
    expect(computeAccessibleName(sel)).not.toBe('');
    expect(sel.querySelectorAll('option[value]:not([value=""])')).toHaveLength(3);
  });

  it('prefers pasted HTML over the demo picker', () => {
    const onReveal = vi.fn();
    render(<InputControls busy={false} error={null} onReveal={onReveal} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '<p>hi</p>' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reveal the twin' }));
    expect(onReveal).toHaveBeenCalledWith({ source: 'paste', html: '<p>hi</p>' });
  });

  it('shows busy and error states (R9.6, R9.7)', () => {
    const { container, rerender } = render(<InputControls busy error={null} onReveal={() => undefined} />);
    expect(container.querySelector('form')?.getAttribute('aria-busy')).toBe('true');
    rerender(<InputControls busy={false} error="The page took too long to load. Try a smaller page." onReveal={() => undefined} />);
    expect(screen.getByRole('alert').textContent).toMatch(/took too long/);
  });
});
