import { useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import type { DemoName } from '../types';
import { PasteField } from './PasteField';
import { cx } from './cx';
import styles from './TopBar.module.css';

export const DEMO_LABELS: Record<DemoName, string> = {
  bakery: 'Foxglove Bakery',
  newsletter: 'Fernwood Newsletter',
  events: 'Saltmarsh Events',
};

export type RevealRequest = { source: 'paste'; html: string } | { source: 'demo'; demo: DemoName };

interface TopBarProps {
  busy: boolean;
  error: string | null;
  initialDemo?: DemoName | '' | undefined;
  /** `origin` is the click point (client coordinates), or null for keyboard activation. */
  onReveal: (req: RevealRequest, origin: { x: number; y: number } | null) => void;
  calm: boolean;
  /** True when the system asks for reduced motion, which locks Calm_Mode on. */
  calmLocked: boolean;
  onToggleCalm: () => void;
  /** The Intro's last beat: a glow on the demo picker. */
  glowPicker?: boolean | undefined;
}

export function TopBar({ busy, error, initialDemo = 'bakery', onReveal, calm, calmLocked, onToggleCalm, glowPicker = false }: TopBarProps) {
  const [html, setHtml] = useState('');
  const [demo, setDemo] = useState<DemoName | ''>(initialDemo);
  const [collapseSignal, setCollapseSignal] = useState(0);
  const [lockedNotice, setLockedNotice] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const originRef = useRef<{ x: number; y: number } | null>(null);
  const pasteRef = useRef<HTMLTextAreaElement>(null);
  const editorRef = useRef<HTMLDialogElement>(null);
  const editorTrigger = useRef<HTMLButtonElement>(null);
  const editorTitle = useId();
  const editorField = useId();
  const hasPaste = html.trim().length > 0;
  const disabled = !hasPaste && demo === '';
  useLayoutEffect(() => {
    if (editorOpen) editorRef.current?.showModal();
  }, [editorOpen]);

  function submit(e: FormEvent) {
    e.preventDefault();
    setCollapseSignal((n) => n + 1);
    const origin = originRef.current;
    originRef.current = null;
    if (hasPaste) onReveal({ source: 'paste', html }, origin);
    else if (demo !== '') onReveal({ source: 'demo', demo }, origin);
  }

  function toggleCalm() {
    // The system preference wins. Tell the user why the press changed nothing.
    setLockedNotice(calmLocked);
    onToggleCalm();
  }

  return (
    <header className={styles.bar}>
      <form className={styles.form} onSubmit={submit} aria-busy={busy ? 'true' : undefined}>
        <h1 className={styles.title}>Doppelgänger</h1>
        <div className={styles.field}>
          <label htmlFor="demo-picker" className={styles.pickerLabel}>Pick a demo page</label>
          <select
            id="demo-picker"
            className={cx(styles.picker, glowPicker && styles.pickerGlow)}
            value={demo}
            onChange={(e) => { setDemo(e.target.value as DemoName | ''); }}
          >
            <option value="">— choose —</option>
            {(Object.keys(DEMO_LABELS) as DemoName[]).map((d) => (
              <option key={d} value={d}>{DEMO_LABELS[d]}</option>
            ))}
          </select>
        </div>
        <PasteField value={html} onChange={setHtml} textareaRef={pasteRef} collapseSignal={collapseSignal} />
        <button type="button" className={styles.secondary} onClick={() => { pasteRef.current?.focus(); }}>
          Paste HTML
        </button>
        <button
          type="button"
          ref={editorTrigger}
          className={cx(styles.secondary, styles.editorTrigger)}
          aria-label="Open full HTML editor"
          aria-haspopup="dialog"
          title="Open full HTML editor"
          onClick={() => { setEditorOpen(true); }}
        >
          <span aria-hidden="true">⤢</span>
        </button>
        <button
          type="submit"
          className={styles.reveal}
          disabled={disabled}
          onClick={(e) => {
            // detail is 0 for keyboard activation (and implicit submit), so the Shatter starts at the Mirror centre.
            originRef.current = e.detail === 0 ? null : { x: e.clientX, y: e.clientY };
          }}
        >
          {busy ? 'Looking…' : 'Reveal the twin'}
        </button>
        <button
          type="button"
          className={styles.secondary}
          aria-pressed={calm}
          onClick={toggleCalm}
        >
          Calm mode
        </button>
      </form>
      {editorOpen && <dialog
        className={styles.editor}
        ref={editorRef}
        aria-labelledby={editorTitle}
        onClose={() => {
          setEditorOpen(false);
          editorTrigger.current?.focus();
        }}
      >
        <h2 id={editorTitle}>Paste HTML</h2>
        <label htmlFor={editorField}>HTML to audit</label>
        <textarea
          id={editorField}
          rows={11}
          spellCheck={false}
          value={html}
          onChange={(event) => { setHtml(event.target.value); }}
        />
        <button type="button" className={styles.reveal} onClick={() => { editorRef.current?.close(); }}>
          Use this HTML
        </button>
      </dialog>}
      {calmLocked && lockedNotice && (
        <p className={styles.notice} role="status">Your system asks for reduced motion.</p>
      )}
      {error && (
        <div role="alert" className={styles.error}>
          {error}
        </div>
      )}
    </header>
  );
}
