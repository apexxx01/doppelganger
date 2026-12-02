import type { BestiaryEntry } from '../core/bestiary';
import styles from './BestiaryRail.module.css';
import { cx } from './cx';

export const BARRIER_DESCRIPTIONS: Record<string, string> = {
  'color-contrast': 'Text this faint fades away for anyone with low vision, glare, or an old screen.',
  'image-alt': 'An image with no words. A screen reader can only read out its file name, or nothing.',
  label: 'A field with no name. A screen reader announces "edit text" and leaves the visitor guessing.',
  'link-name': 'A link with no words. It leads somewhere, but nobody can hear where.',
  'button-name': 'To a screen reader, this button has no face. It says "button" and nothing more.',
  'html-has-lang': 'The page never says what language it speaks, so the voice may pronounce every word wrong.',
};
const DEFAULT_DESCRIPTION = 'This barrier blocks some visitors from using the page.';

export interface RailGroup {
  ruleId: string;
  monsterName: string;
  wcagSC: string;
  count: number;
  firstEarId: string;
  lastEarId: string;
}

/** Groups entries by rule, preserving the deterministic order from mapViolations. */
export function groupEntries(entries: BestiaryEntry[]): RailGroup[] {
  const groups: RailGroup[] = [];
  const index = new Map<string, RailGroup>();
  for (const e of entries) {
    const g = index.get(e.ruleId);
    if (g) {
      g.count += 1;
      g.lastEarId = e.earId;
    } else {
      const ng = { ruleId: e.ruleId, monsterName: e.monsterName, wcagSC: e.wcagSC, count: 1, firstEarId: e.earId, lastEarId: e.earId };
      index.set(e.ruleId, ng);
      groups.push(ng);
    }
  }
  return groups;
}

interface BestiaryRailProps {
  entries: BestiaryEntry[];
  selectedRuleId: string | null;
  onSelect: (ruleId: string) => void;
}

export function BestiaryRail({ entries, selectedRuleId, onSelect }: BestiaryRailProps) {
  const groups = groupEntries(entries);
  return (
    <section className={styles.rail} aria-labelledby="bestiary-heading">
      <h2 id="bestiary-heading" className={styles.heading}>Bestiary</h2>
      {groups.length === 0 ? (
        <p className={styles.empty}>Nothing has surfaced yet. Reveal a page to see what lives behind it.</p>
      ) : (
        <ul className={styles.list}>
          {groups.map((g) => {
            const selected = g.ruleId === selectedRuleId;
            const ids = g.count > 1 ? `${g.firstEarId} … ${g.lastEarId}` : g.firstEarId;
            return (
              <li key={g.ruleId}>
                <button
                  type="button"
                  className={cx(styles.card, selected && styles.selected)}
                  aria-pressed={selected}
                  onClick={() => { onSelect(g.ruleId); }}
                >
                  <span className={styles.name}>{g.monsterName}</span>
                  <span className={styles.desc}>{BARRIER_DESCRIPTIONS[g.ruleId] ?? DEFAULT_DESCRIPTION}</span>
                  <span className={styles.meta}>
                    <span>{g.count} {g.count === 1 ? 'element' : 'elements'}</span>
                    <span>WCAG {g.wcagSC}</span>
                    <code>{g.ruleId}</code>
                  </span>
                  <code className={styles.ids}>{ids}</code>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
