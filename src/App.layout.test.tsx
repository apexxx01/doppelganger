import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import JSZip from 'jszip';
import { App } from './App';
import { downloadSpec } from './ui/downloadSpec';

vi.mock('./ui/downloadSpec', () => ({
  downloadSpec: vi.fn(() => Promise.resolve({ fileCount: 3 })),
}));

// jsdom never fires `load` for `srcdoc` iframes, so the audit would never start. This stand-in
// writes the same sanitised HTML into a real iframe document and then calls onLoad, as a browser would.
vi.mock('./ui/SafeFrame', async () => {
  const React = await import('react');
  const SafeFrame = React.forwardRef<HTMLIFrameElement, {
    html: string; title?: string; className?: string; onLoad?: (f: HTMLIFrameElement) => void;
  }>(function SafeFrame({ html, title, className, onLoad }, ref) {
    const inner = React.useRef<HTMLIFrameElement | null>(null);
    React.useEffect(() => {
      const frame = inner.current;
      const doc = frame?.contentDocument;
      if (!frame || !doc) return;
      const parsed = new DOMParser().parseFromString(html, 'text/html');
      doc.documentElement.replaceWith(doc.importNode(parsed.documentElement, true));
      onLoad?.(frame);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [html]);
    return React.createElement('iframe', {
      ref: (el: HTMLIFrameElement | null): void => {
        inner.current = el;
        if (typeof ref === 'function') ref(el); else if (ref) ref.current = el;
      },
      sandbox: 'allow-same-origin', title, className,
    });
  });
  return { SafeFrame };
});

const downloadSpy = vi.mocked(downloadSpec);
const DOWNLOAD = /Download Kiro spec/;
const AUDIT_TIMEOUT = 30_000;

function stubViewport(wide: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: wide && query === '(min-width: 900px)',
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }));
}

// jsdom does not implement HTMLDialogElement.showModal/close. This minimal stub mimics what a
// browser does: showModal() sets `open` and moves focus to the first focusable child, close()
// removes `open` and fires `close`. showModal calls are recorded so tests can assert on them.
const showModalCalls: HTMLDialogElement[] = [];
function stubDialog() {
  showModalCalls.length = 0;
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    showModalCalls.push(this);
    this.setAttribute('open', '');
    this.querySelector<HTMLElement>('button, input, [tabindex]')?.focus();
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

/** Escape in a browser makes a modal dialog fire `cancel`, then close. jsdom has neither, so emulate it. */
function pressEscapeInDialog(dialog: HTMLDialogElement) {
  fireEvent.keyDown(dialog, { key: 'Escape' });
  act(() => { dialog.close(); });
}

async function reveal() {
  fireEvent.click(screen.getByRole('button', { name: 'Reveal the twin' }));
  return screen.findByRole('button', { name: 'Bind with Kiro' }, { timeout: AUDIT_TIMEOUT });
}

beforeEach(() => {
  stubViewport(true);
  stubDialog();
  downloadSpy.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('layout without prior interaction (R1.5, R1.6, R13.5)', () => {
  it('shows the paste label, demo picker and Bestiary toggle at 1280px', () => {
    render(<App />);
    expect(screen.getByLabelText("Or paste your page's HTML")).toBeTruthy();
    expect(screen.getByLabelText('Pick a demo page')).toBeTruthy();
    const toggle = screen.getByRole('button', { name: /^Bestiary \(/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('finds Bestiary rows with no click at 1280px', async () => {
    render(<App />);
    await reveal();
    expect(screen.getAllByRole('button', { name: /The Blind Eye/ })).toHaveLength(1);
  }, AUDIT_TIMEOUT + 5000);

  it('starts closed below 900px and keeps rows out of the accessibility tree', async () => {
    stubViewport(false);
    render(<App />);
    const toggle = screen.getByRole('button', { name: /^Bestiary \(/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await reveal();
    const rows = document.querySelectorAll('#bestiary-panel ul button');
    expect(rows.length).toBeGreaterThan(0);
    // `inert` removes the whole panel (rows included) from the accessibility tree and tab order.
    expect(document.getElementById('bestiary-panel')?.hasAttribute('inert')).toBe(true);
    for (const row of rows) expect(row.closest('[inert]')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Bestiary \(/ }));
    expect(screen.getByRole('button', { name: /^Bestiary \(/ }).getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById('bestiary-panel')?.hasAttribute('inert')).toBe(false);
  }, AUDIT_TIMEOUT + 5000);
});

describe('Paste_Field (R1.5, R10.11, R10.12)', () => {
  it('expands on focus and on "Paste HTML" with no dialog involved', () => {
    const { container } = render(<App />);
    const field = screen.getByLabelText<HTMLTextAreaElement>("Or paste your page's HTML");
    const slot = field.parentElement as HTMLElement;
    expect(container.querySelector('dialog[open]')).toBeNull();

    act(() => { field.focus(); });
    expect(document.activeElement).toBe(field);
    expect(slot.getAttribute('data-collapsed')).toBeNull();

    fireEvent.keyDown(field, { key: 'Escape' });
    expect(slot.getAttribute('data-collapsed')).toBe('true');

    act(() => { field.blur(); });
    fireEvent.click(screen.getByRole('button', { name: 'Paste HTML' }));
    expect(document.activeElement).toBe(field);
    expect(slot.getAttribute('data-collapsed')).toBeNull();
    expect(showModalCalls).toHaveLength(0);
    expect(container.querySelector('dialog[open]')).toBeNull();
  });

  it('Escape collapses and keeps the text; "Reveal the twin" collapses it', () => {
    render(<App />);
    const field = screen.getByLabelText<HTMLTextAreaElement>("Or paste your page's HTML");
    const slot = field.parentElement as HTMLElement;
    act(() => { field.focus(); });
    fireEvent.change(field, { target: { value: '<p>Hello</p>' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(slot.getAttribute('data-collapsed')).toBe('true');
    expect(field.value).toBe('<p>Hello</p>');

    fireEvent.click(field);
    expect(slot.getAttribute('data-collapsed')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Reveal the twin|Looking/ }));
    expect(slot.getAttribute('data-collapsed')).toBe('true');
  });

  it('shows a role="alert" message when nothing is left after sanitising', () => {
    render(<App />);
    const field = screen.getByLabelText("Or paste your page's HTML");
    fireEvent.change(field, { target: { value: '<script>alert(1)</script>' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reveal the twin' }));
    expect(screen.getByRole('alert').textContent).toBe('Nothing was left after removing scripts. Paste a full HTML page.');
  });
});

describe('Dock gating, no auto-open and the Bind_Dialog (R1.11, R1.13, R1.19, R1.20, R10.3-R10.6)', () => {
  it('omits the download, Bind and Possession controls before an audit', () => {
    render(<App />);
    expect(screen.queryAllByRole('button', { name: DOWNLOAD })).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Bind with Kiro' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Hear it' })).toBeNull();
  });

  it('opens nothing after the audit, then opens through "Bind with Kiro" and restores focus on Escape', async () => {
    const { container } = render(<App />);
    const bind = await reveal();
    expect(container.querySelector('dialog[open]')).toBeNull();
    expect(showModalCalls).toHaveLength(0);

    act(() => { bind.focus(); });
    fireEvent.click(bind);
    expect(showModalCalls).toHaveLength(1);
    const dialog = container.querySelector<HTMLDialogElement>('dialog[open]');
    expect(dialog).not.toBeNull();
    expect(dialog?.contains(document.activeElement)).toBe(true);

    pressEscapeInDialog(dialog as HTMLDialogElement);
    expect(container.querySelector('dialog[open]')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Bind with Kiro' }));
  }, AUDIT_TIMEOUT + 5000);

  it('keeps exactly one download button: Dock, dialog, then Dock again', async () => {
    const { container } = render(<App />);
    expect(screen.queryAllByRole('button', { name: DOWNLOAD })).toHaveLength(0);
    const bind = await reveal();

    const dock = screen.getByRole('contentinfo');
    let buttons = screen.getAllByRole('button', { name: DOWNLOAD });
    expect(buttons).toHaveLength(1);
    expect(dock.contains(buttons[0] ?? null)).toBe(true);
    fireEvent.click(buttons[0] as HTMLElement);
    await waitFor(() => { expect(downloadSpy).toHaveBeenCalledTimes(1); });
    const saved = await within(dock).findByText(/^Saved 3 files/);
    expect(saved.getAttribute('role')).toBe('status');
    expect(saved.textContent).not.toMatch(/barriers? holds? this page/);

    fireEvent.click(bind);
    const dialog = container.querySelector<HTMLDialogElement>('dialog[open]') as HTMLDialogElement;
    buttons = screen.getAllByRole('button', { name: DOWNLOAD });
    expect(buttons).toHaveLength(1);
    expect(dialog.contains(buttons[0] ?? null)).toBe(true);
    fireEvent.click(buttons[0] as HTMLElement);
    await waitFor(() => { expect(downloadSpy).toHaveBeenCalledTimes(2); });

    pressEscapeInDialog(dialog);
    buttons = screen.getAllByRole('button', { name: DOWNLOAD });
    expect(buttons).toHaveLength(1);
    expect(dock.contains(buttons[0] ?? null)).toBe(true);

    // Both buttons call downloadSpec with the same entries and page name.
    const [dockCall, panelCall] = downloadSpy.mock.calls;
    expect(dockCall?.[0]).toEqual(panelCall?.[0]);
    expect(dockCall?.[1]).toBe(panelCall?.[1]);
    expect(dockCall?.[0].length).toBeGreaterThan(0);

    // Same input gives byte-identical archive contents. The anchor click and blob URL are the only stubs.
    const blobs: Blob[] = [];
    vi.stubGlobal('URL', Object.assign(URL, {
      createObjectURL: (b: Blob) => { blobs.push(b); return 'blob:test'; },
      revokeObjectURL: () => undefined,
    }));
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const { downloadSpec: actual } = await vi.importActual<typeof import('./ui/downloadSpec')>('./ui/downloadSpec');
    await actual(dockCall?.[0] ?? [], dockCall?.[1] ?? '');
    await actual(dockCall?.[0] ?? [], dockCall?.[1] ?? '');
    clickSpy.mockRestore();
    expect(blobs).toHaveLength(2);
    const contents = await Promise.all(blobs.map(async (b) => {
      const data = await new Promise<ArrayBuffer>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => { resolve(r.result as ArrayBuffer); };
        r.onerror = () => { reject(new Error('read failed')); };
        r.readAsArrayBuffer(b);
      });
      const zip = await JSZip.loadAsync(data);
      const names = Object.keys(zip.files).sort();
      return Promise.all(names.map(async (n) => [n, await zip.files[n]?.async('string')]));
    }));
    expect(contents[0]?.length).toBeGreaterThan(0);
    expect(contents[0]).toEqual(contents[1]);
  }, AUDIT_TIMEOUT + 10000);
});
