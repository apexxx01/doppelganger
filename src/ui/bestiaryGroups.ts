import type { BestiaryEntry } from '../core/bestiary';

export const BARRIER_DESCRIPTIONS: Record<string, string> = {
  'color-contrast': 'Text this faint fades away for anyone with low vision, glare, or an old screen.',
  'image-alt': 'An image with no words. A screen reader can only read out its file name, or nothing.',
  label: 'A field with no name. A screen reader announces "edit text" and leaves the visitor guessing.',
  'link-name': 'A link with no words. It leads somewhere, but nobody can hear where.',
  'button-name': 'To a screen reader, this button has no face. It says "button" and nothing more.',
  'html-has-lang': 'The page never says what language it speaks, so the voice may pronounce every word wrong.',
};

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

/** Total number of entries (elements) across all groups. */
export function totalEntryCount(entries: readonly BestiaryEntry[]): number {
  return entries.length;
}
