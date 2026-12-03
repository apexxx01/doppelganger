import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BindPanel } from './BindPanel';
import { mapViolations } from '../core/bestiary';

const entries = mapViolations([{ id: 'button-name', impact: 'critical', description: '', nodes: [{ target: ['.cart'], html: '' }] }]);

describe('BindPanel', () => {
  it('offers the spec download and lists the four bundle files', () => {
    render(<BindPanel entries={entries} pageName="Foxglove Bakery" />);
    expect(screen.getByRole('button', { name: /Download Kiro spec \(1 task\)/ })).toBeTruthy();
    for (const f of ['requirements.md', 'design.md', 'tasks.md', 'wards.json']) {
      expect(screen.getByText(`.kiro/specs/foxglove-bakery-a11y/${f}`)).toBeTruthy();
    }
  });

  it('previews requirements with the EARS ID and follows the page path', () => {
    render(<BindPanel entries={entries} pageName="Foxglove Bakery" />);
    fireEvent.change(screen.getByLabelText('Page file in your repo'), { target: { value: 'site/home.html' } });
    fireEvent.click(screen.getByRole('button', { name: /Preview requirements.md/ }));
    const pre = screen.getByLabelText('requirements.md preview');
    expect(pre.textContent).toContain('DG-button-name-1');
    expect(pre.textContent).toContain('site/home.html');
  });

  it('renders nothing when there is nothing to bind', () => {
    const { container } = render(<BindPanel entries={[]} pageName="x" />);
    expect(container.innerHTML).toBe('');
  });
});
