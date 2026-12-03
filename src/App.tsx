import { useCallback, useEffect, useRef, useState } from 'react';
import { sanitize } from './core/sanitize';
import { mapViolations } from './core/bestiary';
import type { AppState } from './types';
import { DEMO_HTML } from './demoPages';
import { InputControls, DEMO_LABELS, type RevealRequest } from './ui/InputControls';
import { MirrorFrame } from './ui/MirrorFrame';
import { BestiaryRail } from './ui/BestiaryRail';
import { StatusLine } from './ui/StatusLine';
import { HonestyNote } from './ui/HonestyNote';
import { BindPanel } from './ui/BindPanel';
import { VoicePlayer } from './ui/VoicePlayer';
import styles from './App.module.css';

const LOAD_TIMEOUT_MS = 8000;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Tracks the user's `prefers-reduced-motion` setting. */
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(REDUCED_MOTION_QUERY);
    const onChange = (e: MediaQueryListEvent) => { setReduced(e.matches); };
    mql.addEventListener('change', onChange);
    return () => { mql.removeEventListener('change', onChange); };
  }, []);
  return reduced;
}

export function App() {
  const [state, setState] = useState<AppState>({ phase: 'idle' });
  const mirrorRef = useRef<HTMLDivElement>(null);
  const runId = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const twinDoc = useRef<Document | null>(null);
  const reducedMotion = useReducedMotion();

  const getTwinDocument = useCallback(() => twinDoc.current, []);
  const onTwinReady = useCallback((doc: Document) => { twinDoc.current = doc; }, []);
  const onSliderFloor = useCallback((max: number) => {
    setState((s) => (s.phase === 'audited' && s.sliderPosition > max ? { ...s, sliderPosition: max } : s));
  }, []);

  const reveal = useCallback((req: RevealRequest) => {
    const raw = req.source === 'paste' ? req.html : DEMO_HTML[req.demo];
    const label = req.source === 'paste' ? 'your page' : DEMO_LABELS[req.demo];
    const cleanHtml = sanitize(raw);
    if (cleanHtml.trim() === '') {
      setState({ phase: 'error', message: 'Nothing was left after removing scripts. Paste a full HTML page.' });
      return;
    }
    runId.current += 1;
    twinDoc.current = null;
    const id = runId.current;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (runId.current === id) {
        setState({ phase: 'error', message: 'The page took too long to load. Try a smaller page.' });
      }
    }, LOAD_TIMEOUT_MS);
    setState({ phase: 'loading', cleanHtml, label });
  }, []);

  const onLivingReady = useCallback((doc: Document) => {
    const id = runId.current;
    setState((s) => {
      if (s.phase !== 'loading') return s;
      void import('./core/audit').then(({ audit }) => audit(doc)).then(
        (results) => {
          if (runId.current !== id) return;
          window.clearTimeout(timer.current);
          setState((cur) =>
            cur.phase === 'loading'
              ? { phase: 'audited', cleanHtml: cur.cleanHtml, label: cur.label, entries: mapViolations(results), selectedRuleId: null, sliderPosition: 35 }
              : cur,
          );
        },
        (err: unknown) => {
          if (runId.current !== id) return;
          window.clearTimeout(timer.current);
          setState({ phase: 'error', message: err instanceof Error ? err.message : String(err) });
        },
      );
      return s;
    });
  }, []);

  const busy = state.phase === 'loading';
  const showMirror = state.phase === 'loading' || state.phase === 'audited';

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1 className={styles.title}>Doppelgänger</h1>
        <p className={styles.tagline}>Every website has an evil twin. Kiro banishes it, for good.</p>
      </header>

      <main className={styles.main}>
        <aside className={styles.controls} aria-label="Choose a page">
          <InputControls busy={busy} error={state.phase === 'error' ? state.message : null} onReveal={reveal} />
        </aside>

        <section className={styles.stage} aria-label="The mirror">
          {showMirror ? (
            <MirrorFrame
              ref={mirrorRef}
              cleanHtml={state.cleanHtml}
              label={state.label}
              entries={state.phase === 'audited' ? state.entries : []}
              selectedRuleId={state.phase === 'audited' ? state.selectedRuleId : null}
              sliderPosition={state.phase === 'audited' ? state.sliderPosition : 35}
              onSliderChange={(p) => { setState((s) => (s.phase === 'audited' ? { ...s, sliderPosition: p } : s)); }}
              onLivingReady={onLivingReady}
              onTwinReady={onTwinReady}
              busy={busy}
            />
          ) : (
            <div className={styles.empty}>
              <p className={styles.emptyLead}>The glass is still.</p>
              <p>Pick a demo page or paste your own HTML, then reveal its twin: the page as some of its visitors meet it.</p>
            </div>
          )}
          {state.phase === 'audited' && (
            <div className={styles.verdict}>
              <StatusLine entryCount={state.entries.length} />
              <VoicePlayer
                getTwinDocument={getTwinDocument}
                entries={state.entries}
                phase={state.phase}
                reducedMotion={reducedMotion}
                onSliderFloor={onSliderFloor}
                sliderPosition={state.sliderPosition}
              />
              <HonestyNote />
            </div>
          )}
          {state.phase === 'audited' && <BindPanel entries={state.entries} pageName={state.label} />}
        </section>

        <aside className={styles.rail}>
          <BestiaryRail
            entries={state.phase === 'audited' ? state.entries : []}
            selectedRuleId={state.phase === 'audited' ? state.selectedRuleId : null}
            onSelect={(ruleId) => {
              setState((s) => (s.phase === 'audited' ? { ...s, selectedRuleId: s.selectedRuleId === ruleId ? null : ruleId, sliderPosition: Math.min(s.sliderPosition, 30) } : s));
              mirrorRef.current?.focus();
            }}
          />
        </aside>
      </main>

      <footer className={styles.footer}>
        Everything runs in your browser: no uploads, no network calls, no AI. Built spec-first with Kiro.
      </footer>
    </div>
  );
}
