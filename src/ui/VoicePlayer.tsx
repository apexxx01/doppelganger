import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { a11yWalk } from '../core/a11yWalk';
import type { Utterance, WalkMode } from '../core/a11yWalk';
import type { BestiaryEntry } from '../core/bestiary';
import { timerFallbackMs } from '../core/timerFallback';
import type { AppState } from '../types';
import { Caption } from './Caption';
import styles from './VoicePlayer.module.css';

export interface VoicePlayerProps {
  /** Returns the Twin's contentDocument, or null when it is not loaded. */
  getTwinDocument: () => Document | null;
  entries: BestiaryEntry[];
  phase: AppState['phase'];
  /** True when the user agent reports `prefers-reduced-motion: reduce` (R7.5, R7.6). */
  reducedMotion: boolean;
  /** Asks the app to move the crack slider to this position or lower (R7.10). */
  onSliderFloor: (max: number) => void;
  /** Current crack position (0-100). The twin shows to the right of it. Defaults to the reveal position. */
  sliderPosition?: number;
  /** Called with the EARS id of the element being spoken, and with null when speech ends, pauses or stops (R6.1, R6.9). */
  onSpeaking?: (earId: string | null, healed?: boolean) => void;
}

const SPOKEN_ATTR = 'data-dg-spoken';
const SPOKEN_STYLE_ID = 'dg-spoken-style';
/** Slider position used when the spoken element sits behind the living side (R7.10). */
export const SLIDER_FLOOR = 35;
/**
 * Highlight colour pair. The twin document cannot read the app's custom properties, so these
 * mirror `--quicksilver` and `--ink`. The inner quicksilver ring clears 3:1 against `--tarnish`;
 * the outer ink ring clears 3:1 against `--silver` (R7.8).
 */
export const SPOKEN_INNER = '#F4F7F8';
export const SPOKEN_OUTER = '#1E2430';

export function spokenCss(reducedMotion: boolean): string {
  return `
[${SPOKEN_ATTR}] {
  box-shadow: 0 0 0 2px ${SPOKEN_INNER} !important;
  outline: 2px solid ${SPOKEN_OUTER} !important;
  outline-offset: 2px;
  ${reducedMotion ? 'transition: none !important;' : 'transition: box-shadow 200ms ease-out, outline-color 200ms ease-out;'}
}
`;
}

export interface SpokenHighlightOptions {
  reducedMotion: boolean;
  onSliderFloor?: (max: number) => void;
  /** Current crack position, used to detect an element hidden behind the living side. */
  sliderPosition?: number;
}

/**
 * Paints the spoken highlight on the twin document, or clears it when `selector` is null.
 * Runs from the parent page against the same-origin twin; nothing executes inside the iframe and
 * `srcdoc` is never touched (R7.9). At most one element carries the attribute (R7.2).
 */
export function setSpokenHighlight(doc: Document, selector: string | null, options: SpokenHighlightOptions): void {
  doc.querySelectorAll(`[${SPOKEN_ATTR}]`).forEach((el) => { el.removeAttribute(SPOKEN_ATTR); });
  if (selector === null) return;

  let style = doc.getElementById(SPOKEN_STYLE_ID);
  if (!style) {
    style = doc.createElement('style');
    style.id = SPOKEN_STYLE_ID;
    doc.head.appendChild(style);
  }
  style.textContent = spokenCss(options.reducedMotion);

  let el: Element | null = null;
  try {
    el = doc.querySelector(selector);
  } catch {
    // An unparsable selector means there is nothing to outline; the caption still plays.
    el = null;
  }
  if (!el) return;
  el.setAttribute(SPOKEN_ATTR, '');

  const view = doc.defaultView;
  const rect = el.getBoundingClientRect();
  const viewW = view?.innerWidth || doc.documentElement.clientWidth;
  const viewH = view?.innerHeight || doc.documentElement.clientHeight;
  const outside = viewH > 0 && (rect.bottom < 0 || rect.top > viewH || rect.right < 0 || rect.left > viewW);
  if (outside && typeof el.scrollIntoView === 'function') {
    el.scrollIntoView({ behavior: options.reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
  }

  // The twin shows to the right of the crack; an element centred left of it is behind the living side.
  const position = options.sliderPosition ?? SLIDER_FLOOR;
  if (viewW > 0 && rect.left + rect.width / 2 < (viewW * position) / 100) {
    options.onSliderFloor?.(SLIDER_FLOOR);
  }
}

export type PlaybackState = 'idle' | 'playing' | 'paused' | 'stopped';

export const APPROXIMATION_LABEL =
  'An approximation of a screen reader, not a real one. Real screen readers differ in voice, verbosity and keyboard commands.';
export const NOTHING_TO_HEAR = 'Nothing on this page reaches the speech voice. Try a page with visible content.';
export const HEALED_NOTE =
  'Healed speech is an illustration of the names that would be announced. Any generated or fallback name needs human review.';
/** Speaking rates offered, 0.5 to 2 in steps of 0.25 (R8.7). */
export const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;
export const END_OF_PAGE = 'End of page';
export const VOICE_UNAVAILABLE = 'Voice is unavailable in this browser. Captions will keep going without sound.';

/** How long to wait for voices to load before using the Timer_Fallback (R9.5). */
const VOICE_WAIT_MS = 1000;

type Engine = { kind: 'speech'; voice: SpeechSynthesisVoice; lang: string } | { kind: 'timer' };

function speechApiAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

/**
 * Picks a voice for the document language, preferring a local one (R9.6).
 * Falls back to any voice when none match the language. Returns null when there are no voices.
 */
export function pickVoice(voices: readonly SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const primary = lang.trim().toLowerCase().split('-')[0] ?? '';
  const matching = primary ? voices.filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === primary) : [];
  const pool = matching.length > 0 ? matching : voices;
  return pool.find((v) => v.localService) ?? pool[0] ?? null;
}

/** Resolves the speech engine: a voice when one is available within 1000 ms, otherwise the timer (R9.1, R9.5). */
function resolveEngine(lang: string): Promise<Engine> {
  if (!speechApiAvailable()) return Promise.resolve({ kind: 'timer' });
  const synth = window.speechSynthesis;
  return new Promise<Engine>((resolve) => {
    const timeout = setTimeout(() => { finish(); }, VOICE_WAIT_MS);
    const finish = () => {
      synth.removeEventListener('voiceschanged', finish);
      clearTimeout(timeout);
      const voice = pickVoice(synth.getVoices(), lang);
      resolve(voice ? { kind: 'speech', voice, lang } : { kind: 'timer' });
    };
    if (synth.getVoices().length > 0) {
      finish();
      return;
    }
    synth.addEventListener('voiceschanged', finish);
  });
}

/** "Hear it": reads the twin aloud with live captions. Always labelled as an approximation. */
export function VoicePlayer({ getTwinDocument, entries, phase, reducedMotion, onSliderFloor, sliderPosition, onSpeaking }: VoicePlayerProps) {
  const labelId = useId();
  const healedNoteId = useId();
  const [playback, setPlayback] = useState<PlaybackState>('idle');
  const [mode, setMode] = useState<WalkMode>('as-met');
  const [utterances, setUtterances] = useState<Utterance[]>([]);
  const [index, setIndex] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [rate, setRate] = useState(1);
  // The rate is read when an utterance starts, so a change only affects the next one (R8.8).
  const rateRef = useRef(rate);
  const runRef = useRef(0);
  const docRef = useRef<Document | null>(null);
  const hearItRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    rateRef.current = rate;
  }, [rate]);

  // Latest highlight inputs, read by the effect below without re-running it on every slider tick.
  const highlightRef = useRef({ reducedMotion, onSliderFloor, sliderPosition });
  useEffect(() => {
    highlightRef.current = { reducedMotion, onSliderFloor, sliderPosition };
  });

  // Spoken highlight: follows the current utterance while playing or paused, cleared otherwise (R7.1-R7.3).
  const activeSelector =
    playback === 'playing' || playback === 'paused' ? (utterances[index]?.selector ?? null) : null;
  useEffect(() => {
    const doc = getTwinDocument();
    if (!doc?.documentElement) return;
    const { reducedMotion: rm, onSliderFloor: floor, sliderPosition: pos } = highlightRef.current;
    setSpokenHighlight(doc, activeSelector, {
      reducedMotion: rm,
      onSliderFloor: floor,
      ...(pos === undefined ? {} : { sliderPosition: pos }),
    });
  }, [activeSelector, getTwinDocument]);

  // Speaking signal: the matching Creature trembles and glows while its utterance plays.
  // Pause, Stop and the end of the page all make this null, so the effects end on the next render (R6.9).
  const speakingEarId = playback === 'playing' ? (utterances[index]?.earId ?? null) : null;
  const onSpeakingRef = useRef(onSpeaking);
  useEffect(() => {
    onSpeakingRef.current = onSpeaking;
  });
  useEffect(() => {
    onSpeakingRef.current?.(speakingEarId, mode === 'healed' && speakingEarId !== null);
  }, [speakingEarId, mode]);
  useEffect(() => () => { onSpeakingRef.current?.(null); }, []);

  // Teardown (R8.13, R8.14). The cleanup runs when the phase changes, when the audited page changes
  // (a new audit produces a new `entries` array), and on unmount. It cancels speech, clears the
  // highlight and resets playback. Pending timers belong to the playback loop effect, whose own
  // cleanup clears them when `playback` resets or the component unmounts.
  const engineRef = useRef<Engine | null>(null);
  const getTwinDocumentRef = useRef(getTwinDocument);
  useEffect(() => {
    getTwinDocumentRef.current = getTwinDocument;
  });
  useEffect(() => {
    const run = runRef;
    const walked = docRef;
    const engineNow = engineRef;
    const twin = getTwinDocumentRef;
    return () => {
      run.current += 1; // drop any pending engine resolution
      if (engineNow.current?.kind === 'speech' && speechApiAvailable()) window.speechSynthesis.cancel();
      for (const doc of new Set([walked.current, twin.current()])) {
        if (doc?.documentElement) setSpokenHighlight(doc, null, { reducedMotion: false });
      }
      walked.current = null;
      engineNow.current = null;
      setPlayback('idle');
      setUtterances([]);
      setIndex(0);
      setMessage(null);
      setEngine(null);
    };
  }, [phase, entries]);

  // Playback loop: speak (or time) the current utterance, then advance.
  useEffect(() => {
    const utterance = utterances[index];
    if (playback !== 'playing' || !engine || !utterance) return;
    let active = true;
    const advance = () => {
      if (!active) return;
      const next = index + 1;
      setIndex(next);
      if (next >= utterances.length) setPlayback('stopped');
    };

    if (engine.kind === 'timer') {
      const words = utterance.text.split(/\s+/).filter(Boolean).length;
      const timer = setTimeout(advance, timerFallbackMs(words, rateRef.current));
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }

    const synth = window.speechSynthesis;
    const spoken = new SpeechSynthesisUtterance(utterance.text);
    spoken.voice = engine.voice;
    spoken.lang = engine.voice.lang || engine.lang;
    spoken.rate = rateRef.current;
    spoken.onend = advance;
    spoken.onerror = (event) => {
      // Cancelling the previous utterance is how we keep one in the queue, so these are expected.
      if (!active || event.error === 'canceled' || event.error === 'interrupted') return;
      active = false;
      synth.cancel();
      setPlayback('stopped');
      setMessage(`Speech stopped because the voice reported \u201C${event.error}\u201D. Press \u201CHear it\u201D to try again.`);
    };
    synth.cancel(); // at most one queued utterance (R6.9)
    synth.speak(spoken);
    return () => {
      active = false;
      spoken.onend = null;
      spoken.onerror = null;
    };
  }, [playback, index, utterances, engine]);

  if (phase !== 'audited') return null;

  function cancelSpeech() {
    if (engine?.kind === 'speech' && speechApiAvailable()) window.speechSynthesis.cancel();
  }

  function pause() {
    setPlayback('paused');
    cancelSpeech(); // the current utterance is spoken again from its start on Resume
  }

  function resume() {
    setPlayback('playing');
  }

  function stop() {
    runRef.current += 1; // drop any pending engine resolution
    cancelSpeech();
    setPlayback('stopped');
    setIndex(0);
    // The Stop button disappears, so hand focus to its replacement (R8.11).
    hearItRef.current?.focus();
  }

  function toggleHealed() {
    const next: WalkMode = mode === 'healed' ? 'as-met' : 'healed';
    runRef.current += 1;
    cancelSpeech();
    setMode(next);
    setIndex(0);
    setMessage(null);
    if (playback === 'playing' || playback === 'paused') setPlayback('stopped');
    const doc = docRef.current;
    if (!doc) return;
    try {
      setUtterances(a11yWalk(doc, entries, next));
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      setUtterances([]);
      setPlayback('idle');
      setMessage(`Couldn\u2019t read this page for Possession (${reason}). Reveal the page again.`);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && (playback === 'playing' || playback === 'paused')) {
      event.preventDefault();
      stop();
    }
  }

  async function hearIt() {
    const run = ++runRef.current;
    setMessage(null);
    const doc = getTwinDocument();
    if (!doc) {
      setPlayback('idle');
      setMessage('Couldn\u2019t read this page for Possession because the twin has not loaded. Reveal the page again.');
      return;
    }
    docRef.current = doc;
    let walked: Utterance[];
    try {
      walked = a11yWalk(doc, entries, mode);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      setPlayback('idle');
      setMessage(`Couldn\u2019t read this page for Possession (${reason}). Reveal the page again.`);
      return;
    }
    if (walked.length === 0) {
      setPlayback('idle');
      setUtterances([]);
      setMessage(NOTHING_TO_HEAR);
      return;
    }
    const resolved = await resolveEngine(doc.documentElement.lang || document.documentElement.lang || '');
    if (run !== runRef.current) return; // superseded or unmounted while waiting for voices
    engineRef.current = resolved;
    setEngine(resolved);
    setUtterances(walked);
    setIndex(0);
    setPlayback('playing');
  }

  const current: Utterance | undefined = utterances[index];
  const finished = playback === 'stopped' && utterances.length > 0 && index >= utterances.length;
  const caption = playback === 'playing' || playback === 'paused' ? current?.text : finished ? END_OF_PAGE : undefined;

  return (
    <div className={styles.player} role="group" aria-label="Possession" aria-describedby={labelId} onKeyDown={onKeyDown}>
      <div className={styles.row}>
        <button ref={hearItRef} type="button" className={styles.primary} onClick={() => void hearIt()}>
          Hear it
        </button>
        <button
          type="button"
          className={styles.toggle}
          aria-pressed={mode === 'healed'}
          aria-describedby={healedNoteId}
          onClick={toggleHealed}
        >
          Hear it healed
        </button>
        <p id={healedNoteId} className={styles.healedNote}>{HEALED_NOTE}</p>
      </div>
      <p id={labelId} className={styles.approximation}>{APPROXIMATION_LABEL}</p>
      <div className={styles.row}>
        {(playback === 'playing' || playback === 'paused') && (
          <>
            {/* One element for both labels, so keyboard focus stays put when Pause becomes Resume. */}
            <button
              type="button"
              className={styles.control}
              onClick={playback === 'playing' ? pause : resume}
            >
              {playback === 'playing' ? 'Pause' : 'Resume'}
            </button>
            <button type="button" className={styles.control} onClick={stop}>Stop</button>
          </>
        )}
        <label className={styles.rate}>
          Speaking rate
          <select value={rate} onChange={(e) => { setRate(Number(e.target.value)); }}>
            {RATES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
      </div>
      {engine?.kind === 'timer' && (playback === 'playing' || playback === 'paused') && (
        <p className={styles.message} role="status">{VOICE_UNAVAILABLE}</p>
      )}
      {message && <p className={styles.message} role="status">{message}</p>}
      {caption !== undefined && <Caption text={caption} calm={reducedMotion} />}
    </div>
  );
}
