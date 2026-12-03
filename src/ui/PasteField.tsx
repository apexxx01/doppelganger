import { useState, type KeyboardEvent, type Ref } from 'react';
import styles from './PasteField.module.css';

interface PasteFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Ref to the one textarea, so "Paste HTML" can call `focus()` on it. */
  textareaRef: Ref<HTMLTextAreaElement>;
  /** Collapses the panel (used by "Reveal the twin"). Changes whenever a collapse is requested. */
  collapseSignal?: number;
}

/**
 * The always-visible Paste_Field: one labelled textarea that is a one-row field
 * at rest and expands into a larger non-modal panel on focus (CSS `:focus-within`).
 * The panel is absolutely positioned, so the Mirror never shifts. Escape collapses
 * it and keeps the text.
 */
export function PasteField({ value, onChange, textareaRef, collapseSignal = 0 }: PasteFieldProps) {
  const [escaped, setEscaped] = useState(false);
  const [seenSignal, setSeenSignal] = useState(collapseSignal);
  // Derived state: a new collapse request collapses the panel without an effect.
  if (seenSignal !== collapseSignal) {
    setSeenSignal(collapseSignal);
    setEscaped(true);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setEscaped(true);
    } else if (escaped) {
      setEscaped(false);
    }
  }

  return (
    <div className={styles.slot} data-collapsed={escaped ? 'true' : undefined}>
      <label htmlFor="paste-input" className={styles.label}>Or paste your page&apos;s HTML</label>
      <textarea
        id="paste-input"
        ref={textareaRef}
        className={styles.field}
        rows={1}
        spellCheck={false}
        placeholder="Paste your page's HTML…"
        value={value}
        onChange={(e) => { onChange(e.target.value); }}
        onFocus={() => { setEscaped(false); }}
        onClick={() => { setEscaped(false); }}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
