import type { BestiaryEntry } from '../core/bestiary';
import styles from './MonsterMark.module.css';
import { cx } from './cx';

export interface MarkRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface MonsterMarkProps {
  entry: BestiaryEntry;
  rect: MarkRect;
  isHighlighted: boolean;
  showLabel: boolean;
}

/** A foxing scar drawn over one failing element on the twin side. */
export function MonsterMark({ entry, rect, isHighlighted, showLabel }: MonsterMarkProps) {
  const pad = 4;
  return (
    <div
      className={cx('mark', styles.mark, isHighlighted && styles.highlighted)}
      data-rule={entry.ruleId}
      role="img"
      aria-label={`${entry.monsterName} — ${entry.earId}`}
      style={{
        left: rect.left - pad,
        top: rect.top - pad,
        width: Math.max(rect.width, 14) + pad * 2,
        height: Math.max(rect.height, 14) + pad * 2,
      }}
    >
      {showLabel && <span className={styles.badge}>{entry.monsterName}</span>}
    </div>
  );
}

/** Finds each entry's element in the twin document and measures it. */
export function measureEntries(doc: Document, entries: BestiaryEntry[]): Map<string, MarkRect> {
  const out = new Map<string, MarkRect>();
  const view = doc.defaultView;
  const sx = view?.scrollX ?? 0;
  const sy = view?.scrollY ?? 0;
  for (const entry of entries) {
    const selector = entry.selectors[entry.selectors.length - 1];
    if (!selector) continue;
    let el: Element | null = null;
    try {
      el = doc.querySelector(selector);
    } catch {
      el = null;
    }
    if (!el) continue;
    const r = el.getBoundingClientRect();
    // Whole-page barriers (e.g. missing lang on <html>) get a frame around the top band
    const isRoot = el === doc.documentElement || el === doc.body;
    out.set(entry.earId, isRoot
      ? { left: 6, top: 6, width: Math.max(0, r.width - 12), height: 36 }
      : { left: r.left + sx, top: r.top + sy, width: r.width, height: r.height });
  }
  return out;
}
