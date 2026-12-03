import type { BestiaryEntry } from './bestiary';

/**
 * Turns a bestiary into a Kiro spec bundle a developer drops into their repo:
 *   .kiro/specs/<slug>-a11y/requirements.md  one EARS criterion per barrier
 *   .kiro/specs/<slug>-a11y/design.md        remediation approach per barrier type
 *   .kiro/specs/<slug>-a11y/tasks.md         one Kiro task per criterion
 *   .kiro/specs/<slug>-a11y/wards.json       machine-readable wards for `ward`
 *
 * Pure and deterministic: same input → byte-identical output. No dates, no randomness, no AI.
 */

export interface Ward {
  earId: string;
  ruleId: string;
  monster: string;
  wcag: string;
  selector: string;
}

export interface WardFile {
  version: 1;
  source: string; // the page file this spec covers, relative to the repo root
  wards: Ward[];
}

export interface SpecBundle {
  dir: string;
  files: Record<string, string>;
}

const FIX: Record<string, { shall: string; how: string }> = {
  'color-contrast': {
    shall: 'render its text with a contrast ratio of at least 4.5:1 against its background (3:1 for large text)',
    how: 'Darken the text colour or lighten the background using the design tokens. Verify the ratio in a real browser; jsdom cannot measure contrast.',
  },
  'image-alt': {
    shall: 'have meaningful alternative text written by a human, or alt="" if it is purely decorative',
    how: 'Describe what the image shows and why it is there. Never use the file name. AI-written alt text must be reviewed by a person.',
  },
  label: {
    shall: 'have a programmatic label: a <label for>, a wrapping <label>, or aria-label / aria-labelledby',
    how: 'Prefer a visible <label for="..."> so sighted users and screen-reader users read the same name. A placeholder is not a label.',
  },
  'link-name': {
    shall: 'have discernible link text that says where it goes',
    how: 'Put words inside the link, or aria-label on icon-only links. "Read more" needs context, e.g. "Read more about the harvest supper".',
  },
  'button-name': {
    shall: 'have an accessible name that says what it does',
    how: 'Add visible text, or aria-label on icon-only buttons, and mark decorative SVG icons aria-hidden="true".',
  },
  'html-has-lang': {
    shall: 'declare the page language with a valid lang attribute on <html>',
    how: 'Add lang="en" (or the page language) to the <html> element.',
  },
};

const fallback = (ruleId: string) => ({
  shall: `pass the axe-core rule "${ruleId}"`,
  how: `See https://dequeuniversity.com/rules/axe/4.14/${ruleId} for the fix.`,
});

export function slugify(name: string): string {
  const s = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s === '' ? 'page' : s.slice(0, 48);
}

const selectorOf = (e: BestiaryEntry) => e.selectors[e.selectors.length - 1] ?? '';
const md = (s: string) => s.replace(/`/g, "'");

export function exportSpec(entries: BestiaryEntry[], pageName: string, source: string, checkCommand = 'npm run ward -- check'): SpecBundle {
  const slug = slugify(pageName);
  const dir = `.kiro/specs/${slug}-a11y`;
  const groups: Array<{ ruleId: string; monster: string; wcag: string; items: BestiaryEntry[] }> = [];
  for (const e of entries) {
    const last = groups[groups.length - 1];
    if (last?.ruleId === e.ruleId) last.items.push(e);
    else groups.push({ ruleId: e.ruleId, monster: e.monsterName, wcag: e.wcagSC, items: [e] });
  }

  // requirements.md
  const req: string[] = [
    `# Requirements Document`,
    ``,
    `## Introduction`,
    ``,
    `Doppelgänger found ${String(entries.length)} accessibility ${entries.length === 1 ? 'barrier' : 'barriers'} in \`${md(source)}\` (${md(pageName)}). Each acceptance criterion below banishes one barrier. Automated checks find only some barriers: passing these criteria does not make the page "accessible", it removes these specific, detectable ones.`,
    ``,
    `## Requirements`,
  ];
  groups.forEach((g, i) => {
    const fix = FIX[g.ruleId] ?? fallback(g.ruleId);
    req.push(
      ``,
      `### Requirement ${String(i + 1)}: Banish ${g.monster} (\`${g.ruleId}\`, WCAG ${g.wcag})`,
      ``,
      `**User Story:** As a visitor who uses assistive technology, I want this page to be free of ${g.monster.replace(/^The /, 'the ')}, so that I can use it the way everyone else does.`,
      ``,
      `#### Acceptance Criteria`,
      ``,
    );
    g.items.forEach((e, j) => {
      req.push(`${String(j + 1)}. **${e.earId}** — THE SYSTEM SHALL make the element matching \`${md(selectorOf(e))}\` in \`${md(source)}\` ${fix.shall}. *(axe rule \`${g.ruleId}\` reports no violation for it.)*`);
    });
  });

  // design.md
  const des: string[] = [
    `# Design Document`,
    ``,
    `## Overview`,
    ``,
    `Fix each barrier at its source in \`${md(source)}\`. Verification is automatic: the \`ward\` checker re-audits the page with axe-core and fails while any criterion below is unmet. Once banished, a barrier is guarded by a Kiro hook so it cannot come back.`,
    ``,
    `## Remediation by barrier`,
  ];
  for (const g of groups) {
    const fix = FIX[g.ruleId] ?? fallback(g.ruleId);
    des.push(``, `### ${g.monster} — \`${g.ruleId}\` (WCAG ${g.wcag})`, ``, fix.how, ``, `Affected: ${g.items.map((e) => `\`${md(selectorOf(e))}\``).join(', ')}`);
  }
  des.push(
    ``,
    `## Testing strategy`,
    ``,
    `- \`${checkCommand} ${md(source)}\` exits 0 only when every criterion is met.`,
    `- Property: after a fix, re-auditing never reports a banished EARS ID again (enforced by the ward hook).`,
    `- Colour contrast needs a real browser; verify it with the Doppelgänger mirror or Playwright.`,
  );

  // tasks.md
  const tasks: string[] = [`# Implementation Plan`, ``];
  let n = 0;
  for (const g of groups) {
    for (const e of g.items) {
      n += 1;
      const fix = FIX[g.ruleId] ?? fallback(g.ruleId);
      tasks.push(
        `- [ ] ${String(n)}. Banish ${e.earId}: ${g.monster} at \`${md(selectorOf(e))}\``,
        `  - Make the element ${fix.shall}`,
        `  - Run \`${checkCommand} ${md(source)}\` and confirm ${e.earId} no longer appears`,
        `  - _Requirements: ${e.earId}_`,
        ``,
      );
    }
  }
  n += 1;
  tasks.push(`- [ ] ${String(n)}. Seal the wards`, `  - Run \`${checkCommand} ${md(source)}\` and confirm it exits 0`, `  - Enable the Doppelgänger ward hooks in the Agent Hooks panel so banished barriers cannot return`, ``);

  const wardFile: WardFile = {
    version: 1,
    source,
    wards: entries.map((e) => ({ earId: e.earId, ruleId: e.ruleId, monster: e.monsterName, wcag: e.wcagSC, selector: selectorOf(e) })),
  };

  return {
    dir,
    files: {
      [`${dir}/requirements.md`]: req.join('\n') + '\n',
      [`${dir}/design.md`]: des.join('\n') + '\n',
      [`${dir}/tasks.md`]: tasks.join('\n'),
      [`${dir}/wards.json`]: JSON.stringify(wardFile, null, 2) + '\n',
    },
  };
}
