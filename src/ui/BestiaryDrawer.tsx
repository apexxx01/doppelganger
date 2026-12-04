import { useRef, useState, type KeyboardEvent } from 'react';
import type { BestiaryEntry } from '../core/bestiary';
import type { AppState } from '../types';
import styles from './BestiaryDrawer.module.css';
import { cx } from './cx';
import { BARRIER_DESCRIPTIONS, groupEntries, totalEntryCount } from './bestiaryGroups';

const DEFAULT_DESCRIPTION = 'This barrier blocks some visitors from using the page.';
const RULE_TYPES: Record<string, string> = {
  'color-contrast': 'Contrast',
  'image-alt': 'Text alternative',
  label: 'Form label',
  'link-name': 'Link name',
  'button-name': 'Button name',
  'html-has-lang': 'Language',
};
const WIDE_QUERY = '(min-width: 900px)';

/** Read once at mount (R1.6). A later resize never changes the drawer. */
function initialOpen(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(WIDE_QUERY).matches;
}

interface BestiaryDrawerProps {
  phase?: AppState['phase'];
  entries: BestiaryEntry[];
  selectedRuleId: string | null;
  onSelect: (ruleId: string) => void;
  showStructural: boolean;
  onToggleStructural: () => void;
}

export function BestiaryDrawer({ phase = 'idle', entries, selectedRuleId, onSelect, showStructural, onToggleStructural }: BestiaryDrawerProps) {
  const [open, setOpen] = useState(initialOpen);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Counts always come from every entry, never from the structural filter (R1.16).
  const groups = groupEntries(entries);
  const total = totalEntryCount(entries);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
      toggleRef.current?.focus();
    }
  };

  const onRow = (ruleId: string) => {
    setExpanded((cur) => {
      const next = new Set(cur);
      if (next.has(ruleId)) next.delete(ruleId); else next.add(ruleId);
      return next;
    });
    onSelect(ruleId);
  };

  // `inert` is set as a string attribute because React 18 has no boolean support for it.
  const closedAttrs = open ? {} : { inert: '' };

  return (
    <section className={styles.drawer} data-phase={phase} aria-label="Bestiary" onKeyDown={onKeyDown}>
      <button
        ref={toggleRef}
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls="bestiary-panel"
        onClick={() => { setOpen((o) => !o); }}
      >
        Bestiary ({total})
      </button>
      <div id="bestiary-panel" className={cx(styles.panel, !open && styles.closed)} {...closedAttrs}>
        <h2 className={styles.heading}>Findings</h2>
        <button type="button" className={styles.structural} aria-pressed={showStructural} onClick={onToggleStructural}>
          Show structural barriers
        </button>
        {groups.length === 0 ? (
          <p className={styles.empty}>
            {phase === 'audited' ? 'This audit found no barriers.' : 'Findings will appear here after the audit.'}
          </p>
        ) : (
          <ul className={styles.list}>
            {groups.map((g) => {
              const isOpen = expanded.has(g.ruleId);
              const ruleEntries = entries.filter((e) => e.ruleId === g.ruleId);
              const ids = ruleEntries.map((e) => e.earId);
              const impact = ruleEntries[0]?.impact ?? 'minor';
              return (
                <li key={g.ruleId} data-impact={impact} className={cx(styles.row, g.ruleId === selectedRuleId && styles.selected)}>
                  <button
                    type="button"
                    className={styles.rowButton}
                    data-bestiary-row=""
                    aria-expanded={isOpen}
                    onClick={() => { onRow(g.ruleId); }}
                  >
                    <span className={styles.name}>{g.monsterName}</span>
                    <span className={styles.meta}>
                      {g.count} {g.count === 1 ? 'element' : 'elements'}, WCAG {g.wcagSC}
                    </span>
                  </button>
                  <p className={styles.kind}>
                    <span className={styles.impact}>{impact}</span>
                    <span>{RULE_TYPES[g.ruleId] ?? 'Barrier'}</span>
                  </p>
                  {isOpen && (
                    <div className={styles.details}>
                      <p className={styles.desc}>{BARRIER_DESCRIPTIONS[g.ruleId] ?? DEFAULT_DESCRIPTION}</p>
                      <p className={styles.rule}>Rule: <code>{g.ruleId}</code></p>
                      <ul className={styles.ids}>
                        {ids.map((id) => <li key={id}><code>{id}</code></li>)}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
