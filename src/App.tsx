import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FrameLoopContext, useCreateFrameLoop } from './ui/useFrameLoop';
import { createFlashBudget } from './core/flashBudget';
import { sanitize } from './core/sanitize';
import { mapViolations } from './core/bestiary';
import type { AppState } from './types';
import { DEMO_HTML } from './demoPages';
import { TopBar, DEMO_LABELS, type RevealRequest } from './ui/TopBar';
import { useCalmMode } from './ui/useCalmMode';
import { Mirror } from './ui/Mirror';
import { BestiaryDrawer } from './ui/BestiaryDrawer';
import { Dock } from './ui/Dock';
import { BindDialog } from './ui/BindDialog';
import { Arrival } from './ui/arrival/Arrival';
import type { ShatterRequest } from './ui/Shatter';
import { useSound } from './ui/sound';
import styles from './App.module.css';

const LOAD_TIMEOUT_MS = 8000;
interface AppProps {
  /** Test_Seam: fixes the Shatter seed. Production never sets it. */
  shatterSeedOverride?: number | undefined;
}

export function App({ shatterSeedOverride }: AppProps = {}) {
  const [state, setState] = useState<AppState>({ phase: 'idle' });
  const [showStructural, setShowStructural] = useState(false);
  const [bindOpen, setBindOpen] = useState(false);
  const [entered, setEntered] = useState(false);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const focusWorkspace = useRef(false);
  const enter = useCallback(() => {
    focusWorkspace.current = true;
    setEntered(true);
  }, []);
  useLayoutEffect(() => {
    if (entered && focusWorkspace.current) {
      focusWorkspace.current = false;
      workspaceRef.current?.focus();
    }
  }, [entered]);
  const bindDialog = useRef<HTMLDialogElement>(null);
  const bindButton = useRef<HTMLButtonElement>(null);
  const [shatter, setShatter] = useState<ShatterRequest | null>(null);
  const [speakingEarId, setSpeakingEarId] = useState<string | null>(null);
  const [healedEarId, setHealedEarId] = useState<string | null>(null);
  const onSpeaking = useCallback((earId: string | null, healed = false) => {
    setSpeakingEarId(earId);
    setHealedEarId(healed ? earId : null);
  }, []);
  const runId = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const twinDoc = useRef<Document | null>(null);
  const focusOnReveal = useRef(false);
  const focusMirror = useCallback((viewport: HTMLDivElement | null) => {
    if (viewport && focusOnReveal.current) {
      focusOnReveal.current = false;
      viewport.focus({ preventScroll: true });
    }
  }, []);
  const sound = useSound();
  const { crack } = sound;
  const { calm, locked: calmLocked, toggle: toggleCalm } = useCalmMode();

  const loop = useCreateFrameLoop(calm);
  const [flashBudget] = useState(() => createFlashBudget());
  const frameLoopValue = useMemo(() => ({ loop, flashBudget }), [loop, flashBudget]);

  const getTwinDocument = useCallback(() => twinDoc.current, []);
  const onTwinReady = useCallback((doc: Document) => { twinDoc.current = doc; }, []);
  const onSliderFloor = useCallback((max: number) => {
    setState((s) => (s.phase === 'audited' && s.sliderPosition > max ? { ...s, sliderPosition: max } : s));
  }, []);

  // The only place the dialog opens: the click handler of "Bind with Kiro".
  const openBind = useCallback(() => {
    setBindOpen(true);
    bindDialog.current?.showModal();
  }, []);
  const closeBind = useCallback(() => {
    setBindOpen(false);
    bindButton.current?.focus();
  }, []);

  const reveal = useCallback((req: RevealRequest, origin: { x: number; y: number } | null) => {
    setEntered(true);
    const raw = req.source === 'paste' ? req.html : DEMO_HTML[req.demo];
    const label = req.source === 'paste' ? 'your page' : DEMO_LABELS[req.demo];
    const cleanHtml = sanitize(raw);
    // sanitize() returns a whole document, so an emptied page is "<html><head></head><body></body></html>", not ''.
    const body = new DOMParser().parseFromString(cleanHtml, 'text/html').body;
    if (cleanHtml.trim() === '' || body.innerHTML.trim() === '') {
      setState({ phase: 'error', message: 'Nothing was left after removing scripts. Paste a full HTML page.' });
      return;
    }
    // The Shatter plays while the audit runs in parallel; it never delays it.
    setShatter((prev) => ({ id: (prev?.id ?? 0) + 1, origin }));
    crack();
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
  }, [crack]);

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

  const selectRule = (ruleId: string) => {
    setState((s) => (s.phase === 'audited' ? { ...s, selectedRuleId: s.selectedRuleId === ruleId ? null : ruleId, sliderPosition: Math.min(s.sliderPosition, 30) } : s));
  };
  return (
    <FrameLoopContext.Provider value={frameLoopValue}>
    <div className={styles.app} data-arrival={!entered ? '' : undefined} data-calm={calm ? '' : undefined}>
      <main className={styles.main}>
        {!entered && <Arrival calm={calm} onEnter={enter} />}
        <div className={styles.workspace} ref={workspaceRef} role="region" aria-label="Audit workspace" tabIndex={-1}>
          <TopBar
            busy={busy}
            error={state.phase === 'error' ? state.message : null}
            onReveal={reveal}
            calm={calm}
            calmLocked={calmLocked}
            onToggleCalm={toggleCalm}
          />
          <section className={styles.stage} aria-label="The mirror">
          <div className={styles.mirrorWrap} data-audit={showMirror ? '' : undefined}>
          {showMirror ? (
            <Mirror
              ref={focusMirror}
              showStructural={showStructural}
              calm={calm}
              shatter={shatter}
              shatterSeedOverride={shatterSeedOverride}
              cleanHtml={state.cleanHtml}
              label={state.label}
              entries={state.phase === 'audited' ? state.entries : []}
              selectedRuleId={state.phase === 'audited' ? state.selectedRuleId : null}
              sliderPosition={state.phase === 'audited' ? state.sliderPosition : 35}
              onSliderChange={(p) => { setState((s) => (s.phase === 'audited' ? { ...s, sliderPosition: p } : s)); }}
              onLivingReady={onLivingReady}
              onTwinReady={onTwinReady}
              busy={busy}
              onSelectRule={selectRule}
              speakingEarId={speakingEarId}
              healedEarId={healedEarId}
            />
          ) : (
            <div className={styles.empty}>
              <div className={styles.heroCopy}>
                <p className={styles.heroLabel}>Web accessibility audit</p>
                <h2 className={styles.emptyLead}>The glass is still.</h2>
                <p className={styles.emptyBody}>Choose a demo or paste your HTML. Find the barriers and turn them into repair tasks for Kiro.</p>
                <button
                  type="button"
                  className={styles.heroAction}
                  onClick={(event) => {
                    focusOnReveal.current = true;
                    reveal(
                      { source: 'demo', demo: 'bakery' },
                      event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                    );
                  }}
                >
                  Try Foxglove Bakery <span aria-hidden="true">↗</span>
                </button>
              </div>
            </div>
          )}
          <BestiaryDrawer
            phase={state.phase}
            entries={state.phase === 'audited' ? state.entries : []}
            selectedRuleId={state.phase === 'audited' ? state.selectedRuleId : null}
            onSelect={selectRule}
            showStructural={showStructural}
            onToggleStructural={() => { setShowStructural((v) => !v); }}
          />
          </div>
          </section>
        </div>
      </main>

      <Dock
        audit={state.phase === 'audited' ? { entries: state.entries, pageName: state.label, sliderPosition: state.sliderPosition } : null}
        bindOpen={bindOpen}
        onBind={openBind}
        bindButtonRef={bindButton}
        getTwinDocument={getTwinDocument}
        reducedMotion={calm}
        onSliderFloor={onSliderFloor}
        onSpeaking={onSpeaking}
        sound={sound}
      />
      <BindDialog
        open={bindOpen}
        entries={state.phase === 'audited' ? state.entries : []}
        pageName={state.phase === 'audited' ? state.label : ''}
        dialogRef={bindDialog}
        onClose={closeBind}
      />
    </div>
    </FrameLoopContext.Provider>
  );
}
