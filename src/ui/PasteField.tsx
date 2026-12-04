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
 * at rest and expands into a larger non-modal panel on focus. Escape collapses
 * it and keeps the text. On narrow screens it stays expanded until explicitly
 * closed so moving focus to a control below the editor does not move that control.
 */
export function PasteField({ value, onChange, textareaRef, collapseSignal = 0 }: PasteFieldProps) {
  const [editor, setEditor] = useState<'pristine' | 'expanded' | 'collapsed'>('pristine');
  const [seenSignal, setSeenSignal] = useState(collapseSignal);
  // Derived state: a new collapse request collapses the panel without an effect.
  if (seenSignal !== collapseSignal) {
    setSeenSignal(collapseSignal);
    setEditor('collapsed');
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setEditor('collapsed');
    } else if (editor === 'collapsed') {
      setEditor('expanded');
    }
  }

  return (
    <div
      className={styles.slot}
      data-expanded={editor === 'expanded' ? '' : undefined}
      data-collapsed={editor === 'collapsed' ? 'true' : undefined}
    >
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
        onFocus={() => { setEditor('expanded'); }}
        onClick={() => { setEditor('expanded'); }}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
