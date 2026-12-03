import type { KeyboardEvent, ReactElement } from 'react';
import type { BestiaryEntry } from '../core/bestiary';
import styles from './Creature.module.css';
import { cx } from './cx';
import { FADING_ASH } from './particles';

export interface MarkRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Each sub-component draws its static pose. Custom properties set by the Frame_Loop (see useCreatureAnimation) move the parts; without them the pose is static. */
function CreatureBlindEye() {
  return (
    <svg className={styles.art} viewBox="0 0 48 32" aria-hidden="true" focusable="false" data-pose="blind-eye">
      <path d="M3 16 Q24 2 45 16 Q24 30 3 16 Z" fill="none" stroke="currentColor" strokeWidth="2" />
      <g className={styles.pupil}>
        <circle cx="24" cy="16" r="7" fill="currentColor" opacity="0.35" />
        <circle cx="24" cy="16" r="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </g>
      <path className={styles.lid} d="M3 16 Q24 2 45 16 Q24 30 3 16 Z" fill="var(--tarnish)" />
    </svg>
  );
}

function CreatureFading() {
  return (
    <svg className={styles.art} viewBox="0 0 48 32" aria-hidden="true" focusable="false" data-pose="fading">
      <text x="4" y="18" fontSize="14" fill="currentColor" opacity="0.4" fontFamily="serif">text</text>
      <g className={styles.ash}>
        {FADING_ASH.map((s) => (
          <circle key={`${String(s.cx)}-${String(s.cy)}`} cx={s.cx} cy={s.cy} r={s.r} fill="currentColor" opacity={s.opacity} />
        ))}
      </g>
    </svg>
  );
}

function CreatureFaceless() {
  return (
    <svg className={styles.art} viewBox="0 0 48 32" aria-hidden="true" focusable="false" data-pose="faceless">
      <ellipse cx="24" cy="16" rx="11" ry="14" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function CreatureNameless() {
  return (
    <svg className={styles.art} viewBox="0 0 48 32" aria-hidden="true" focusable="false" data-pose="nameless">
      <path className={styles.smudge} d="M8 18 Q10 8 20 11 Q28 5 36 12 Q44 16 37 24 Q28 29 18 25 Q6 26 8 18 Z" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

function CreatureVoidLink() {
  return (
    <svg className={styles.art} viewBox="0 0 48 32" aria-hidden="true" focusable="false" data-pose="void-link">
      <defs>
        <radialGradient id="dg-void-hole">
          <stop offset="0" stopColor="#000" stopOpacity="0.95" />
          <stop offset="0.6" stopColor="#000" stopOpacity="0.6" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className={styles.hole} cx="24" cy="16" rx="22" ry="15" fill="url(#dg-void-hole)" />
    </svg>
  );
}

function CreatureBabbler() {
  return (
    <svg className={styles.art} viewBox="0 0 48 32" aria-hidden="true" focusable="false" data-pose="babbler">
      <g className={styles.swirl} fill="currentColor" fontSize="9" fontFamily="serif">
        <text x="6" y="12" transform="rotate(-18 6 12)">ǂ</text>
        <text x="17" y="22" transform="rotate(12 17 22)">ʘ</text>
        <text x="27" y="12" transform="rotate(25 27 12)">Ж</text>
        <text x="35" y="25" transform="rotate(-10 35 25)">§</text>
      </g>
    </svg>
  );
}

function CreatureWraith() {
  return (
    <svg className={styles.art} viewBox="0 0 48 32" aria-hidden="true" focusable="false" data-pose="wraith">
      <path className={styles.wisp} d="M10 28 C4 20 18 18 14 10 C12 5 22 4 24 3 C20 9 30 12 26 18 C24 22 34 22 38 29" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

const SUBCOMPONENTS: Record<string, () => ReactElement> = {
  'image-alt': CreatureBlindEye,
  'color-contrast': CreatureFading,
  'button-name': CreatureFaceless,
  label: CreatureNameless,
  'link-name': CreatureVoidLink,
  'html-has-lang': CreatureBabbler,
};

interface CreatureProps {
  entry: BestiaryEntry;
  rect: MarkRect;
  isHighlighted: boolean;
  /** Draw the text label naming the Monster. Always drawn in Calm_Mode. */
  showLabel: boolean;
  calm?: boolean | undefined;
  /** True while this Creature's element is being read aloud (R6.1). */
  speaking?: boolean | undefined;
  /** When set, the Creature is focusable and selects its Monster on Enter or Space. */
  onSelect?: ((ruleId: string) => void) | undefined;
}

/** A static creature drawn over one failing element on the twin side. */
export function Creature({ entry, rect, isHighlighted, showLabel, calm = false, speaking = false, onSelect }: CreatureProps) {
  const pad = 4;
  const Art = Object.hasOwn(SUBCOMPONENTS, entry.ruleId) ? SUBCOMPONENTS[entry.ruleId] ?? CreatureWraith : CreatureWraith;
  const selectable = onSelect !== undefined;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect?.(entry.ruleId);
    }
  };

  return (
    <div
      className={cx('mark', styles.mark, isHighlighted && styles.highlighted, speaking && styles.speaking)}
      data-speaking={speaking ? '' : undefined}
      data-rule={entry.ruleId}
      data-ear-id={entry.earId}
      role="img"
      aria-label={`${entry.monsterName} — ${entry.earId}`}
      tabIndex={selectable ? 0 : undefined}
      onKeyDown={selectable ? onKeyDown : undefined}
      style={{
        left: rect.left - pad,
        top: rect.top - pad,
        width: Math.max(rect.width, 14) + pad * 2,
        height: Math.max(rect.height, 14) + pad * 2,
      }}
    >
      <Art />
      {(showLabel || calm) && <span className={styles.badge}>{entry.monsterName}</span>}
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
