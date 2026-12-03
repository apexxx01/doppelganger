import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { timerFallbackMs } from '../core/timerFallback';
import type { BestiaryEntry } from '../core/bestiary';
import {
  APPROXIMATION_LABEL,
  END_OF_PAGE,
  HEALED_NOTE,
  NOTHING_TO_HEAR,
  RATES,
  VOICE_UNAVAILABLE,
  VoicePlayer,
} from './VoicePlayer';

const NO_ENTRIES: BestiaryEntry[] = [];
const PAGE = '<h1>Hello</h1><p>World text</p>';

interface FakeUtterance {
  text: string;
  rate: number;
  lang: string;
  voice: unknown;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}

interface FakeSynth {
  log: string[];
  spoken: FakeUtterance[];
  speak: ReturnType<typeof vi.fn>;
  cancel: ReturnType<typeof vi.fn>;
  getVoices: () => unknown[];
  addEventListener: () => void;
  removeEventListener: () => void;
}

function installSpeech(): FakeSynth {
  const synth: FakeSynth = {
    log: [],
    spoken: [],
    speak: vi.fn(),
    cancel: vi.fn(),
    getVoices: () => [{ lang: 'en-US', localService: true, name: 'Test voice', default: true, voiceURI: 'test' }],
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  synth.speak.mockImplementation((u: FakeUtterance) => {
    synth.log.push('speak');
    synth.spoken.push(u);
  });
  synth.cancel.mockImplementation(() => {
    synth.log.push('cancel');
  });
  class FakeSpeechSynthesisUtterance {
    text: string;
    rate = 1;
    lang = '';
    voice: unknown = null;
    onend: (() => void) | null = null;
    onerror: ((e: { error: string }) => void) | null = null;
    constructor(text: string) {
      this.text = text;
    }
  }
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeSpeechSynthesisUtterance);
  return synth;
}

/** A twin document attached to a window, as the app's iframe provides. */
function makeTwin(html: string): () => Document {
  const iframe = document.createElement('iframe');
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument as Document;
  doc.body.innerHTML = html;
  return () => doc;
}

interface Opts {
  phase?: 'audited' | 'idle';
  getTwinDocument?: () => Document | null;
}

function ui({ phase = 'audited', getTwinDocument }: Opts = {}, twin = makeTwin(PAGE)) {
  return (
    <VoicePlayer
      getTwinDocument={getTwinDocument ?? twin}
      entries={NO_ENTRIES}
      phase={phase}
      reducedMotion={false}
      onSliderFloor={() => undefined}
    />
  );
}

async function hearIt() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Hear it' }));
    await Promise.resolve();
  });
}

function caption(): string | null {
  return screen.queryByTestId('caption-line')?.textContent ?? null;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('VoicePlayer shell', () => {
  it('shows "Hear it" only in the audited phase', () => {
    const { rerender, container } = render(ui({ phase: 'idle' }));
    expect(screen.queryByRole('button', { name: 'Hear it' })).toBeNull();
    expect(container.innerHTML).toBe('');
    rerender(ui({ phase: 'audited' }, makeTwin(PAGE)));
    expect(screen.getByRole('button', { name: 'Hear it' })).toBeTruthy();
  });

  it('labels the player as an approximation and points aria-describedby at the label', () => {
    render(ui());
    const label = screen.getByText(APPROXIMATION_LABEL);
    expect(APPROXIMATION_LABEL).toMatch(/approximation of a screen reader/i);
    const group = screen.getByRole('group', { name: 'Possession' });
    expect(group.getAttribute('aria-describedby')).toBe(label.id);
  });

  it('offers the speaking rate from 0.5 to 2 in quarter steps, defaulting to 1', () => {
    render(ui());
    const select = screen.getByLabelText<HTMLSelectElement>('Speaking rate');
    const values = Array.from(select.options).map((o) => Number(o.value));
    expect(values).toEqual([...RATES]);
    expect(values[0]).toBe(0.5);
    expect(values.at(-1)).toBe(2);
    for (let i = 1; i < values.length; i++) expect((values[i] as number) - (values[i - 1] as number)).toBe(0.25);
    expect(select.value).toBe('1');
  });

  it('toggles "Hear it healed" with aria-pressed and describes it with the healed note', () => {
    render(ui());
    const toggle = screen.getByRole('button', { name: 'Hear it healed' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText(HEALED_NOTE).id).toBe(toggle.getAttribute('aria-describedby'));
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });
});

describe('VoicePlayer messages', () => {
  it('says so when the page has nothing to speak', async () => {
    installSpeech();
    render(ui({}, makeTwin('')));
    await hearIt();
    expect(screen.getByText(NOTHING_TO_HEAR).getAttribute('role')).toBe('status');
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
  });

  it('reports a walk failure and tells the visitor what to do', async () => {
    installSpeech();
    // A document with no window makes computeAccessibleName throw.
    const detached = document.implementation.createHTMLDocument('x');
    detached.body.innerHTML = PAGE;
    render(ui({ getTwinDocument: () => detached }));
    await hearIt();
    const status = screen.getByRole('status');
    expect(status.textContent).toMatch(/Couldn.t read this page for Possession/);
    expect(status.textContent).toMatch(/Reveal the page again/);
  });

  it('reports a twin that has not loaded', async () => {
    installSpeech();
    render(ui({ getTwinDocument: () => null }));
    await hearIt();
    expect(screen.getByRole('status').textContent).toMatch(/twin has not loaded/);
  });
});

describe('VoicePlayer speech playback', () => {
  it('hides the caption container from assistive technology', async () => {
    installSpeech();
    render(ui());
    await hearIt();
    const box = screen.getByTestId('caption-line').parentElement as HTMLElement;
    expect(box.getAttribute('aria-hidden')).toBe('true');
    expect(caption()).toBe('heading, Hello');
  });

  it('cancels before every speak so at most one utterance is queued', async () => {
    const synth = installSpeech();
    render(ui());
    await hearIt();
    expect(synth.spoken).toHaveLength(1);
    act(() => { synth.spoken[0]?.onend?.(); });
    expect(synth.spoken).toHaveLength(2);
    // Each speak is immediately preceded by a cancel.
    synth.log.forEach((entry, i) => {
      if (entry === 'speak') expect(synth.log[i - 1]).toBe('cancel');
    });
    expect(synth.spoken[1]?.text).toBe('World text');
  });

  it('shows "End of page" after the last utterance', async () => {
    const synth = installSpeech();
    render(ui());
    await hearIt();
    act(() => { synth.spoken[0]?.onend?.(); });
    act(() => { synth.spoken[1]?.onend?.(); });
    expect(caption()).toBe(END_OF_PAGE);
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
  });

  it('speaks with the chosen rate, applied to the next utterance only', async () => {
    const synth = installSpeech();
    render(ui());
    await hearIt();
    expect(synth.spoken[0]?.rate).toBe(1);
    fireEvent.change(screen.getByLabelText('Speaking rate'), { target: { value: '1.5' } });
    expect(synth.spoken).toHaveLength(1);
    act(() => { synth.spoken[0]?.onend?.(); });
    expect(synth.spoken[1]?.rate).toBe(1.5);
  });

  it('stops with a message naming a non-benign error', async () => {
    const synth = installSpeech();
    render(ui());
    await hearIt();
    act(() => { synth.spoken[0]?.onerror?.({ error: 'synthesis-failed' }); });
    const status = screen.getByRole('status');
    expect(status.textContent).toContain('synthesis-failed');
    expect(status.textContent).toMatch(/Hear it/);
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
  });

  it('ignores canceled and interrupted errors', async () => {
    const synth = installSpeech();
    render(ui());
    await hearIt();
    act(() => { synth.spoken[0]?.onerror?.({ error: 'canceled' }); });
    act(() => { synth.spoken[0]?.onerror?.({ error: 'interrupted' }); });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  });

  it('pauses and resumes on one button that keeps keyboard focus', async () => {
    const synth = installSpeech();
    render(ui());
    await hearIt();
    const pause = screen.getByRole('button', { name: 'Pause' });
    pause.focus();
    fireEvent.click(pause);
    const resume = screen.getByRole('button', { name: 'Resume' });
    expect(resume).toBe(pause);
    expect(document.activeElement).toBe(resume);
    expect(synth.cancel).toHaveBeenCalled();
    expect(caption()).toBe('heading, Hello');
    const before = synth.spoken.length;
    fireEvent.click(resume);
    expect(screen.getByRole('button', { name: 'Pause' })).toBe(resume);
    expect(document.activeElement).toBe(resume);
    expect(synth.spoken).toHaveLength(before + 1);
    expect(synth.spoken.at(-1)?.text).toBe('heading, Hello');
  });

  it('Stop ends playback and moves focus to "Hear it"', async () => {
    installSpeech();
    render(ui());
    await hearIt();
    const stop = screen.getByRole('button', { name: 'Stop' });
    stop.focus();
    fireEvent.click(stop);
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Hear it' }));
    expect(caption()).toBeNull();
  });

  it('treats Escape as Stop while playing', async () => {
    const synth = installSpeech();
    render(ui());
    await hearIt();
    synth.cancel.mockClear();
    fireEvent.keyDown(screen.getByRole('group', { name: 'Possession' }), { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    expect(synth.cancel).toHaveBeenCalled();
  });

  it('ignores Escape when nothing is playing', () => {
    installSpeech();
    render(ui());
    fireEvent.keyDown(screen.getByRole('group', { name: 'Possession' }), { key: 'Escape' });
    expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'Hear it' }));
  });

  it('shows no voice-unavailable note when a voice is speaking', async () => {
    installSpeech();
    render(ui());
    await hearIt();
    expect(screen.queryByText(VOICE_UNAVAILABLE)).toBeNull();
  });
});

describe('VoicePlayer timer fallback', () => {
  it('shows the unavailable note and advances captions by timerFallbackMs when speech is absent', async () => {
    vi.useFakeTimers();
    expect('speechSynthesis' in window).toBe(false);
    render(ui());
    await hearIt();
    const note = screen.getByText(VOICE_UNAVAILABLE);
    expect(note.getAttribute('role')).toBe('status');
    expect(caption()).toBe('heading, Hello');

    const first = timerFallbackMs(2, 1);
    act(() => { vi.advanceTimersByTime(first - 1); });
    expect(caption()).toBe('heading, Hello');
    act(() => { vi.advanceTimersByTime(1); });
    expect(caption()).toBe('World text');

    act(() => { vi.advanceTimersByTime(timerFallbackMs(2, 1)); });
    expect(caption()).toBe(END_OF_PAGE);
    expect(screen.queryByText(VOICE_UNAVAILABLE)).toBeNull();
  });
});

describe('VoicePlayer teardown', () => {
  it('cancels speech on unmount', async () => {
    const synth = installSpeech();
    const { unmount } = render(ui());
    await hearIt();
    synth.cancel.mockClear();
    unmount();
    expect(synth.cancel).toHaveBeenCalled();
  });

  it('cancels speech and resets when the phase leaves audited', async () => {
    const synth = installSpeech();
    const twin = makeTwin(PAGE);
    const { rerender, container } = render(ui({}, twin));
    await hearIt();
    synth.cancel.mockClear();
    rerender(ui({ phase: 'idle' }, twin));
    expect(synth.cancel).toHaveBeenCalled();
    expect(container.innerHTML).toBe('');
    rerender(ui({ phase: 'audited' }, twin));
    expect(caption()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
  });

  it('clears pending fallback timers on unmount', async () => {
    vi.useFakeTimers();
    const { unmount } = render(ui());
    await hearIt();
    const playing = vi.getTimerCount();
    unmount();
    expect(vi.getTimerCount()).toBeLessThan(playing);
  });
});

describe('VoicePlayer copy', () => {
  it('never uses "accessible", "compliant" or "certified" in any UI string', async () => {
    const synth = installSpeech();
    const { container } = render(ui());
    const seen: string[] = [
      APPROXIMATION_LABEL, NOTHING_TO_HEAR, HEALED_NOTE, END_OF_PAGE, VOICE_UNAVAILABLE,
      container.textContent,
    ];
    await hearIt();
    seen.push(container.textContent);
    act(() => { synth.spoken[0]?.onerror?.({ error: 'synthesis-failed' }); });
    seen.push(container.textContent);
    for (const text of seen) expect(text).not.toMatch(/accessible|compliant|certified/i);
  });
});
