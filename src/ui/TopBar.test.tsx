import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { computeAccessibleName } from 'dom-accessibility-api';
import { TopBar } from './TopBar';

const noop = () => undefined;
function bar(over: Partial<React.ComponentProps<typeof TopBar>> = {}) {
  return (
    <TopBar busy={false} error={null} onReveal={noop} calm={false} calmLocked={false} onToggleCalm={noop} {...over} />
  );
}

describe('TopBar', () => {
  it('reveal is disabled when both inputs are empty', () => {
    render(bar({ initialDemo: '' }));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Reveal the twin' }).disabled).toBe(true);
  });

  it('has the h1, a named picker with 3 demos, and one labelled textarea', () => {
    const { container } = render(bar());
    expect(screen.getByRole('heading', { level: 1, name: 'Doppelgänger' })).toBeTruthy();
    const sel = screen.getByRole('combobox');
    expect(computeAccessibleName(sel)).toBe('Pick a demo page');
    expect(sel.querySelectorAll('option[value]:not([value=""])')).toHaveLength(3);
    expect(computeAccessibleName(screen.getByRole('textbox'))).toBe("Or paste your page's HTML");
    expect(container.querySelectorAll('textarea')).toHaveLength(1);
    expect(container.querySelector('dialog')).toBeNull();
  });

  it('prefers pasted HTML over the demo picker', () => {
    const onReveal = vi.fn();
    render(bar({ onReveal }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '<p>hi</p>' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reveal the twin' }));
    expect(onReveal).toHaveBeenCalledWith({ source: 'paste', html: '<p>hi</p>' }, null);
  });

  it('shows busy and error states', () => {
    const { container, rerender } = render(bar({ busy: true }));
    expect(container.querySelector('form')?.getAttribute('aria-busy')).toBe('true');
    rerender(bar({ error: 'Nothing was left after removing scripts. Paste a full HTML page.' }));
    expect(screen.getByRole('alert').textContent).toMatch(/Nothing was left/);
  });

  it('"Paste HTML" focuses the textarea', () => {
    render(bar());
    fireEvent.click(screen.getByRole('button', { name: 'Paste HTML' }));
    expect(document.activeElement).toBe(screen.getByRole('textbox'));
  });

  it('Escape collapses the panel and keeps the text; typing re-expands it', () => {
    const { container } = render(bar());
    const ta = screen.getByRole<HTMLTextAreaElement>('textbox');
    const slot = container.querySelector('textarea')?.parentElement;
    ta.focus();
    fireEvent.change(ta, { target: { value: '<p>keep</p>' } });
    fireEvent.keyDown(ta, { key: 'Escape' });
    expect(slot?.getAttribute('data-collapsed')).toBe('true');
    expect(ta.value).toBe('<p>keep</p>');
    fireEvent.keyDown(ta, { key: 'a' });
    expect(slot?.hasAttribute('data-collapsed')).toBe(false);
  });

  it('"Reveal the twin" collapses the panel', () => {
    const { container } = render(bar());
    const ta = screen.getByRole('textbox');
    fireEvent.change(ta, { target: { value: '<p>x</p>' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reveal the twin' }));
    expect(container.querySelector('textarea')?.parentElement?.getAttribute('data-collapsed')).toBe('true');
  });

  it('Calm mode toggle reflects aria-pressed and calls back', () => {
    const onToggleCalm = vi.fn();
    const { rerender } = render(bar({ onToggleCalm }));
    const btn = screen.getByRole('button', { name: 'Calm mode' });
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(btn);
    expect(onToggleCalm).toHaveBeenCalledTimes(1);
    rerender(bar({ onToggleCalm, calm: true }));
    expect(screen.getByRole('button', { name: 'Calm mode' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('explains the lock when pressed under a system reduced-motion preference', () => {
    render(bar({ calm: true, calmLocked: true }));
    expect(screen.queryByText('Your system asks for reduced motion.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Calm mode' }));
    expect(screen.getByText('Your system asks for reduced motion.')).toBeTruthy();
  });
});
