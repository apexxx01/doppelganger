import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { SafeFrame } from './SafeFrame';

afterEach(cleanup);

describe('SafeFrame', () => {
  it('sets sandbox to exactly "allow-same-origin"', () => {
    const { container } = render(<SafeFrame html="<p>hello</p>" />);
    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe!.getAttribute('sandbox')).toBe('allow-same-origin');
  });

  it('never includes "allow-scripts" in the sandbox attribute', () => {
    const { container } = render(<SafeFrame html="<p>hello</p>" />);
    const iframe = container.querySelector('iframe')!;
    expect(iframe.getAttribute('sandbox')).not.toContain('allow-scripts');
  });

  it('sets srcdoc to the passed html prop', () => {
    const html = '<p>test content</p>';
    const { container } = render(<SafeFrame html={html} />);
    const iframe = container.querySelector('iframe')!;
    expect(iframe.getAttribute('srcdoc')).toBe(html);
  });

  it('defaults the title to "Page under audit"', () => {
    const { container } = render(<SafeFrame html="<p>hello</p>" />);
    const iframe = container.querySelector('iframe')!;
    expect(iframe.getAttribute('title')).toBe('Page under audit');
  });

  it('uses a custom title when provided', () => {
    const { container } = render(<SafeFrame html="<p>hello</p>" title="Bakery demo" />);
    const iframe = container.querySelector('iframe')!;
    expect(iframe.getAttribute('title')).toBe('Bakery demo');
  });
});
