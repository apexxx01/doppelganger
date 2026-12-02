import { useState, type FormEvent } from 'react';
import type { DemoName } from '../types';
import styles from './InputControls.module.css';

export const DEMO_LABELS: Record<DemoName, string> = {
  bakery: 'Foxglove Bakery',
  newsletter: 'Fernwood Newsletter',
  events: 'Saltmarsh Events',
};

export type RevealRequest = { source: 'paste'; html: string } | { source: 'demo'; demo: DemoName };

interface InputControlsProps {
  busy: boolean;
  error: string | null;
  initialDemo?: DemoName | '' | undefined;
  onReveal: (req: RevealRequest) => void;
}

export function InputControls({ busy, error, initialDemo = 'bakery', onReveal }: InputControlsProps) {
  const [html, setHtml] = useState('');
  const [demo, setDemo] = useState<DemoName | ''>(initialDemo);
  const hasPaste = html.trim().length > 0;
  const disabled = !hasPaste && demo === '';

  function submit(e: FormEvent) {
    e.preventDefault();
    if (hasPaste) onReveal({ source: 'paste', html });
    else if (demo !== '') onReveal({ source: 'demo', demo });
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-busy={busy ? 'true' : undefined}>
      <div className={styles.field}>
        <label htmlFor="demo-picker">Pick a demo page</label>
        <select
          id="demo-picker"
          value={demo}
          onChange={(e) => { setDemo(e.target.value as DemoName | ''); }}
        >
          <option value="">— choose —</option>
          {(Object.keys(DEMO_LABELS) as DemoName[]).map((d) => (
            <option key={d} value={d}>{DEMO_LABELS[d]}</option>
          ))}
        </select>
      </div>
      <div className={styles.field}>
        <label htmlFor="paste-input">Or paste your page&apos;s HTML</label>
        <textarea
          id="paste-input"
          rows={6}
          spellCheck={false}
          placeholder="<!doctype html>…"
          value={html}
          onChange={(e) => { setHtml(e.target.value); }}
        />
        <p className={styles.hint}>
          {hasPaste ? 'Your pasted HTML will be used.' : 'Scripts are stripped and nothing leaves your browser.'}
        </p>
      </div>
      <button type="submit" className={styles.reveal} disabled={disabled}>
        {busy ? 'Looking…' : 'Reveal the twin'}
      </button>
      {error && (
        <div role="alert" className={styles.error}>
          {error}
        </div>
      )}
    </form>
  );
}
