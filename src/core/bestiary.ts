import type { AuditResult } from './audit.js';

export interface BestiaryEntry {
  monsterName: string;
  ruleId: string;
  wcagSC: string;
  impact: string;
  selectors: string[];
  elementCount: number;
  earId: string; // "DG-<ruleId>-<n>"
}

const MONSTER_MAP: Record<string, { monsterName: string; wcagSC: string }> = {
  'color-contrast': { monsterName: 'The Fading',    wcagSC: '1.4.3' },
  'image-alt':      { monsterName: 'The Blind Eye',  wcagSC: '1.1.1' },
  'label':          { monsterName: 'The Nameless',   wcagSC: '1.3.1 / 4.1.2' },
  'link-name':      { monsterName: 'The Void Link',  wcagSC: '2.4.4 / 4.1.2' },
  'button-name':    { monsterName: 'The Faceless',   wcagSC: '4.1.2' },
  'html-has-lang':  { monsterName: 'The Babbler',    wcagSC: '3.1.1' },
};
const WRAITH = { monsterName: 'The Wraith', wcagSC: 'per rule' } as const;

/**
 * Maps AuditResult[] → BestiaryEntry[].
 * Pure, deterministic, no globals.
 *
 * EARS_ID assignment:
 * 1. Sort results by ruleId lexicographically (stable).
 * 2. Within each ruleId, iterate through nodes in original (DOM) order.
 * 3. Number entries from 1 within each ruleId group: DG-<ruleId>-1, DG-<ruleId>-2, …
 */
export function mapViolations(results: AuditResult[]): BestiaryEntry[] {
  // Stable lexicographic sort by ruleId — spread to avoid mutating the input array
  const sorted = [...results].sort((a, b) => a.id.localeCompare(b.id));

  const entries: BestiaryEntry[] = [];
  // Null-prototype map so keys like "toString", "__proto__", "valueOf" are safe
  const counters: Record<string, number> = Object.create(null) as Record<string, number>;

  for (const result of sorted) {
    const ruleId = result.id;
    // Use Object.hasOwn to guard against prototype-chain collisions
    const monster = Object.hasOwn(MONSTER_MAP, ruleId) ? MONSTER_MAP[ruleId]! : WRAITH;

    for (const node of result.nodes) {
      counters[ruleId] = ((counters[ruleId] as number | undefined) ?? 0) + 1;

      entries.push({
        monsterName: monster.monsterName,
        ruleId,
        wcagSC: monster.wcagSC,
        impact: result.impact,
        selectors: node.target,
        elementCount: result.nodes.length,
        earId: `DG-${ruleId}-${counters[ruleId] as number}`,
      });
    }
  }

  return entries;
}
