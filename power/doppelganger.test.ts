// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { mapViolations } from '../src/core/bestiary';
import {
  ALLOWED_MANIFEST_KEYS,
  bytesEqual,
  extractLinkedPaths,
  extractOverviewMonsterNames,
  hasOnlyAllowedKeys,
  setsEqual,
} from './doppelganger.helpers';

const repoRoot = path.resolve(__dirname, '..');
const powerDir = path.join(repoRoot, 'power', 'doppelganger');
const manifestPath = path.join(powerDir, 'plugin.json');
const overviewPath = path.join(powerDir, 'dev.kiro', 'INSTRUCTIONS.md');
const wardSourcePath = path.join(repoRoot, 'packages', 'ward', 'ward.mjs');
const wardCopyPath = path.join(powerDir, 'skills', 'ward', 'scripts', 'ward.mjs');

const POWER_TITLE = 'Doppelgänger: banish accessibility barriers';
const HONESTY_LINE = 'Automated checks find only some barriers. A clean mirror is not a certificate.';
const REQUIRED_KEYWORDS = [
  'accessibility',
  'a11y',
  'wcag',
  'alt text',
  'color contrast',
  'screen reader',
  'axe',
  'doppelganger',
  'ward',
  'banish',
];
// Rule ids of the six bestiary entries. Names are resolved through the real mapViolations,
// because MONSTER_MAP itself is not exported from src/core/bestiary.ts (src/ is read-only here).
const BESTIARY_RULES = [
  'color-contrast',
  'image-alt',
  'label',
  'link-name',
  'button-name',
  'html-has-lang',
];

const rel = (p: string): string => path.relative(repoRoot, p);

function readManifest(): Record<string, unknown> {
  const text = readFileSync(manifestPath, 'utf8');
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch (error) {
    throw new Error(
      `${rel(manifestPath)} is not valid JSON (${String(error)}). Fix the syntax error and rerun.`,
    );
  }
}

function listFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

/** Power-relative POSIX paths of every steering file and SKILL.md that exists. */
function realLinkableFiles(): Set<string> {
  const files = listFiles(powerDir).map((f) => path.relative(powerDir, f).split(path.sep).join('/'));
  return new Set(
    files.filter(
      (f) =>
        (f.startsWith('dev.kiro/steering/') && f.endsWith('.md')) ||
        /^skills\/[^/]+\/SKILL\.md$/.test(f),
    ),
  );
}

/** Overview links resolved against dev.kiro/ and normalized to power-relative POSIX paths. */
function linkedPowerPaths(overview: string): Set<string> {
  const out = new Set<string>();
  for (const link of extractLinkedPaths(overview)) {
    out.add(path.posix.normalize(path.posix.join('dev.kiro', link)));
  }
  return out;
}

describe('manifest (R8.1-R8.5)', () => {
  it('parses as JSON (R8.1)', () => {
    expect(typeof readManifest()).toBe('object');
  });

  it('has the required fields (R8.2)', () => {
    const m = readManifest();
    const missing: string[] = [];
    for (const key of ['name', 'version', 'description', 'license', 'repository']) {
      if (typeof m[key] !== 'string' || m[key] === '') missing.push(key);
    }
    const author = m.author as { name?: unknown } | undefined;
    if (typeof author?.name !== 'string' || author.name === '') missing.push('author.name');
    if (!Array.isArray(m.keywords) || m.keywords.length === 0) missing.push('keywords');
    expect(missing, `${rel(manifestPath)} lacks required field(s): ${missing.join(', ')}`).toEqual([]);
  });

  it('description starts with the power title (R8.3)', () => {
    const description = readManifest().description;
    expect(
      typeof description === 'string' && description.startsWith(POWER_TITLE),
      `${rel(manifestPath)} field "description" must start with "${POWER_TITLE}"`,
    ).toBe(true);
  });

  it('has only schema-allowed top-level keys (R8.4)', () => {
    const m = readManifest();
    const extra = Object.keys(m).filter((k) => !(ALLOWED_MANIFEST_KEYS as readonly string[]).includes(k));
    expect(
      hasOnlyAllowedKeys(m, ALLOWED_MANIFEST_KEYS),
      `${rel(manifestPath)} has disallowed top-level key(s): ${extra.join(', ')}`,
    ).toBe(true);
  });

  it('lists every required keyword (R8.5, R1.10)', () => {
    const keywords = (readManifest().keywords ?? []) as string[];
    const missing = REQUIRED_KEYWORDS.filter((k) => !keywords.includes(k));
    expect(missing, `${rel(manifestPath)} field "keywords" omits: ${missing.join(', ')}`).toEqual([]);
  });
});

describe('overview links (R8.6, R8.7)', () => {
  const overview = readFileSync(overviewPath, 'utf8');
  const linked = linkedPowerPaths(overview);
  const real = realLinkableFiles();

  it('links only to files that exist (R8.6)', () => {
    const dangling = [...linked].filter((p) => !real.has(p)).sort();
    expect(
      dangling,
      `${rel(overviewPath)} links to path(s) that are not steering or SKILL.md files in the power: ${dangling.join(', ')}`,
    ).toEqual([]);
  });

  it('references every steering file and SKILL.md (R8.7)', () => {
    const unlinked = [...real].filter((p) => !linked.has(p)).sort();
    expect(
      unlinked,
      `${rel(overviewPath)} does not link to: ${unlinked.join(', ')}. Add a relative link for each.`,
    ).toEqual([]);
  });

  it('link set equals the real file set in both directions', () => {
    expect(setsEqual(linked, real)).toBe(true);
  });
});

describe('ward copy (R8.8)', () => {
  it('is byte-identical to the ward source', () => {
    const source = readFileSync(wardSourcePath);
    const copy = readFileSync(wardCopyPath);
    expect(
      bytesEqual(source, copy),
      `${rel(wardCopyPath)} differs from ${rel(wardSourcePath)}. Run \`npm run power:sync\`.`,
    ).toBe(true);
  });
});

describe('overview content (R8.9, R8.10)', () => {
  const overview = readFileSync(overviewPath, 'utf8');

  it('names only bestiary monsters plus The Wraith (R8.9)', () => {
    const known = new Set(
      mapViolations(
        BESTIARY_RULES.map((id) => ({
          id,
          impact: 'serious',
          description: '',
          nodes: [{ target: ['x'], html: '' }],
        })),
      ).map((e) => e.monsterName),
    );
    known.add('The Wraith');
    const names = extractOverviewMonsterNames(overview);
    const unknown = [...names].filter((n) => !known.has(n));
    expect(
      unknown,
      `${rel(overviewPath)} Bestiary table has monster name(s) not in src/core/bestiary.ts: ${unknown.join(', ')}`,
    ).toEqual([]);
    expect(names.size, `${rel(overviewPath)} Bestiary table has no monster rows`).toBeGreaterThan(0);
  });

  it('contains the honesty line exactly (R8.10)', () => {
    expect(
      overview.includes(HONESTY_LINE),
      `${rel(overviewPath)} must contain the exact text: ${HONESTY_LINE}`,
    ).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Content tests (R3-R7, R9, R10.5, R10.6)
// ---------------------------------------------------------------------------

const steeringDir = path.join(powerDir, 'dev.kiro', 'steering');
const earsPath = path.join(steeringDir, 'ears-a11y.md');
const fixesPath = path.join(steeringDir, 'barrier-fixes.md');
const wardSkillPath = path.join(powerDir, 'skills', 'ward', 'SKILL.md');
const banishSkillPath = path.join(powerDir, 'skills', 'banish', 'SKILL.md');
const readmePath = path.join(repoRoot, 'README.md');
const packageJsonPath = path.join(repoRoot, 'package.json');

const read = (p: string): string => readFileSync(p, 'utf8');

function frontMatter(text: string): Record<string, string> {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const out: Record<string, string> = {};
  const body = m?.[1];
  if (body === undefined) return out;
  for (const line of body.split(/\r?\n/)) {
    const kv = /^([A-Za-z_-]+):\s*(.*)$/.exec(line);
    const key = kv?.[1];
    if (key !== undefined) out[key] = (kv?.[2] ?? '').trim();
  }
  return out;
}

function headings(text: string): string[] {
  return text
    .split(/\r?\n/)
    .filter((l) => /^#{1,6}\s/.test(l))
    .map((l) => l.replace(/^#+\s*/, '').trim());
}

describe('ears-a11y steering (R3.2-R3.5)', () => {
  const text = read(earsPath);

  it('explains writing and reading an EARS_ID requirement (R3.2)', () => {
    const h = headings(text);
    expect(h.some((x) => /how to write/i.test(x)), `${rel(earsPath)} needs a "How to write" heading`).toBe(true);
    expect(h.some((x) => /how to read/i.test(x)), `${rel(earsPath)} needs a "How to read" heading`).toBe(true);
    expect(h.some((x) => /EARS_ID/.test(x))).toBe(true);
  });

  it('states exactly one EARS_ID per requirement, quoted in task titles and ward messages (R3.3)', () => {
    expect(text).toMatch(/exactly\s*\*{0,2}\s*one/i);
    expect(text).toMatch(/task titles/i);
    expect(text).toMatch(/ward message/i);
  });

  it('has one example per EARS pattern, each with a matching ID (R3.4)', () => {
    const h = headings(text);
    for (const pattern of ['Ubiquitous', 'Event-driven', 'State-driven', 'Unwanted behaviour']) {
      expect(h.some((x) => x.startsWith(pattern)), `${rel(earsPath)} lacks an example heading for ${pattern}`).toBe(true);
    }
    const examples = text.split(/\r?\n/).filter((l) => l.startsWith('> '));
    expect(examples.length).toBeGreaterThanOrEqual(4);
    for (const line of examples) {
      const id = /\*\*(DG-[^*]+)\*\*/.exec(line)?.[1];
      expect(id, `example lacks a bold EARS ID: ${line}`).toBeDefined();
      expect(id).toMatch(/^DG-[a-z0-9-]+-[0-9]+$/);
    }
  });

  it('states a pass is not "accessible" or "compliant" (R3.5)', () => {
    expect(text).toContain('no detectable barriers of the checked kinds');
    expect(text).toMatch(/never means the page is "accessible" or "compliant"/);
  });
});

describe('barrier-fixes steering (R4.2-R4.7)', () => {
  const text = read(fixesPath);
  const sections = text.split(/^## /m).slice(1);
  const section = (title: string): string => {
    const s = sections.find((x) => x.startsWith(title));
    if (!s) throw new Error(`${rel(fixesPath)} has no "## ${title}" section. Add it.`);
    return s;
  };

  it('has one heading per fix pattern naming its Monster (R4.2, R4.3)', () => {
    const pairs: Array<[string, string]> = [
      ['Image alt text', 'The Blind Eye'],
      ['Form input label', 'The Nameless'],
      ['Link name', 'The Void Link'],
      ['Button name', 'The Faceless'],
      ['Page language', 'The Babbler'],
      ['Color contrast', 'The Fading'],
    ];
    for (const [title, monster] of pairs) {
      expect(section(title).split(/\r?\n/)[0], `heading for ${title}`).toContain(monster);
    }
  });

  it('requires visible, accessible fixes (R4.4)', () => {
    expect(text).toMatch(/correct accessible name, text alternative, language or contrast/);
    expect(text).toMatch(/visible and available to assistive technology/);
  });

  it('lists the forbidden hiding fixes (R4.5)', () => {
    expect(text).toMatch(/Never fix a barrier by hiding the element/);
    expect(text).toContain('`display: none`');
    expect(text).toContain('aria-hidden');
    expect(text).toMatch(/removing the element/);
  });

  it('requires "needs human review" on AI-written text (R4.6)', () => {
    expect(text).toContain('needs human review');
  });

  it('sends The Wraith to the axe rule help text (R4.7)', () => {
    const wraith = section('Any other barrier');
    expect(wraith).toContain('The Wraith');
    expect(wraith).toMatch(/read the axe rule help text/);
  });
});

describe('ward skill (R5.1-R5.8)', () => {
  const text = read(wardSkillPath);

  it('has front matter name "ward" and a description (R5.1)', () => {
    const fm = frontMatter(text);
    expect(fm.name).toBe('ward');
    expect((fm.description ?? '').length).toBeGreaterThan(0);
  });

  it('runs install before check (R5.2, R5.3)', () => {
    const install = text.indexOf('node <skill>/scripts/ward.mjs install');
    const check = text.indexOf('node <skill>/scripts/ward.mjs check');
    expect(install, 'install command missing').toBeGreaterThanOrEqual(0);
    expect(check, 'check command missing').toBeGreaterThanOrEqual(0);
    expect(install).toBeLessThan(check);
  });

  it('asks before adding jsdom and axe-core, and stops on decline (R5.4, R5.5)', () => {
    expect(text).toMatch(/ask the user for approval/);
    expect(text).toContain('jsdom');
    expect(text).toContain('axe-core');
    expect(text).toMatch(/devDependencies/);
    expect(text).toMatch(/declines, stop/);
    expect(text).toMatch(/ward check cannot run/);
  });

  it('quotes the EARS ID and uses barrier-fixes.md on violations (R5.6)', () => {
    expect(text).toMatch(/Quote the EARS ID/);
    expect(text).toContain('barrier-fixes.md');
  });

  it('states no network or LLM calls (R5.7)', () => {
    expect(text).toMatch(/no network calls and no LLM calls/);
  });

  it('states a pass is not "accessible" or "compliant" (R5.8)', () => {
    expect(text).toContain('no detectable barriers of the checked kinds');
    expect(text).toMatch(/does not mean the page is "accessible" or "compliant"/);
  });
});

describe('banish skill (R7.1, R7.3, R7.4, R7.8, R7.9)', () => {
  const text = read(banishSkillPath);

  it('has front matter name "banish" and a description (R7.1)', () => {
    const fm = frontMatter(text);
    expect(fm.name).toBe('banish');
    expect((fm.description ?? '').length).toBeGreaterThan(0);
  });

  it('handles no A11y_Spec by telling the user to bind first and stopping (R7.3)', () => {
    expect(text).toMatch(/If none exist, tell the user to bind a page first[^\n]*stop/);
  });

  it('asks which spec when several exist (R7.4)', () => {
    expect(text).toMatch(/more than one exists, ask the user which one/);
  });

  it('references barrier-fixes.md by relative path (R7.8)', () => {
    expect(text).toContain('../../dev.kiro/steering/barrier-fixes.md');
  });

  it('reports with the Honesty_Line and lists EARS IDs (R7.9)', () => {
    expect(text).toContain(HONESTY_LINE);
    expect(text).toMatch(/List the EARS IDs the ward check no longer reports/);
  });
});

describe('power:sync script (R6.4)', () => {
  it('invokes scripts/sync-power.mjs', () => {
    const pkg = JSON.parse(read(packageJsonPath)) as { scripts?: Record<string, string> };
    expect(pkg.scripts?.['power:sync']).toContain('scripts/sync-power.mjs');
  });
});

describe('README install instructions (R9.1-R9.4)', () => {
  const readme = read(readmePath);
  const start = readme.search(/^##\s+Install the power\s*$/m);

  it('has an "Install the power" heading (R9.1)', () => {
    expect(start, 'README.md lacks a "## Install the power" heading').toBeGreaterThanOrEqual(0);
  });

  const rest = start >= 0 ? readme.slice(start + 1) : '';
  const next = rest.search(/^## /m);
  const section = start >= 0 ? readme.slice(start, next >= 0 ? start + 1 + next : undefined) : '';

  it('lists the GitHub steps in order (R9.2)', () => {
    const markers = ['Open Kiro', 'Powers panel', 'GitHub URL', 'power/doppelganger', 'Click Install'];
    let last = -1;
    for (const m of markers) {
      const i = section.indexOf(m, last + 1);
      expect(i, `README step "${m}" missing or out of order`).toBeGreaterThan(last);
      last = i;
    }
  });

  it('describes the local install (R9.3)', () => {
    expect(section).toContain('Import power from a folder');
    expect(section).toContain('power/doppelganger');
  });

  it('states the Node 20 requirement (R9.4)', () => {
    expect(section).toMatch(/Node 20 or later/);
  });
});

describe('power files: attribution and brands (R10.5, R10.6)', () => {
  const FORBIDDEN = [
    'Co-authored-by',
    'Generated with',
    'Generated by',
    'Claude',
    'Anthropic',
    'ChatGPT',
    'OpenAI',
    'Copilot',
    'Gemini',
  ];
  const files = listFiles(powerDir).filter((f) => !/\.(png|jpe?g|gif|woff2?)$/i.test(f));

  it('scans at least the manifest, overview, steering and skills', () => {
    expect(files.length).toBeGreaterThanOrEqual(6);
  });

  it('contains no AI attribution or disallowed brand names', () => {
    const hits: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, 'utf8').toLowerCase();
      for (const word of FORBIDDEN) {
        if (text.includes(word.toLowerCase())) hits.push(`${rel(f)}: ${word}`);
      }
    }
    expect(hits, `Remove these strings from the power files: ${hits.join('; ')}`).toEqual([]);
  });
});
