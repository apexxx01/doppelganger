#!/usr/bin/env node
// ward — keeps banished accessibility barriers from coming back.
//
//   ward hook              Kiro PreToolUse hook: reads the hook JSON on stdin and, if the agent is about to
//                          write a warded page with a barrier that was not there before, exits 2 so Kiro blocks it.
//   ward check [files…]    Audits warded pages, prints what still haunts them, writes .doppelganger/heal.json.
//                          Exits 1 while any warded barrier remains.
//   ward install           Writes the Kiro hook files (disabled; you enable them in the Agent Hooks panel).
//
// Runs locally with jsdom + axe-core. No network. Colour contrast needs a real browser, so it is skipped here.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { JSDOM, VirtualConsole } from 'jsdom';

const require = createRequire(import.meta.url);
const AXE_SOURCE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const SKIPPED_RULES = ['color-contrast']; // needs layout; verified in the browser instead

const PLAIN = {
  'image-alt': 'an image with no words',
  label: 'a field with no name',
  'link-name': 'a link with no words',
  'button-name': 'a button with no face',
  'html-has-lang': 'a page that never says its language',
};

export function findRoot(start = process.cwd()) {
  let dir = path.resolve(start);
  for (;;) {
    if (existsSync(path.join(dir, '.kiro'))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return path.resolve(start);
    dir = up;
  }
}

export function loadWardFiles(root) {
  const specs = path.join(root, '.kiro', 'specs');
  if (!existsSync(specs)) return [];
  const out = [];
  for (const name of readdirSync(specs).sort()) {
    const file = path.join(specs, name, 'wards.json');
    if (!existsSync(file)) continue;
    try {
      const data = JSON.parse(readFileSync(file, 'utf8'));
      if (data && data.version === 1 && Array.isArray(data.wards)) out.push({ spec: name, ...data });
    } catch {
      process.stderr.write(`ward: could not read ${path.relative(root, file)}; fix its JSON or delete it.\n`);
    }
  }
  return out;
}

/**
 * Audits an HTML string in jsdom with axe-core. Returns [{ruleId, selector, matches}], where `matches` lists the
 * given ward selectors that point at the same element (axe may describe one element with a different selector).
 */
export async function auditHtml(html, wardSelectors = []) {
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
  try {
    const doc = dom.window.document;
    const pick = (sel) => { try { return doc.querySelector(sel); } catch { return null; } };
    dom.window.eval(AXE_SOURCE);
    const rules = Object.fromEntries(SKIPPED_RULES.map((r) => [r, { enabled: false }]));
    const res = await dom.window.axe.run(doc, { resultTypes: ['violations'], rules });
    const found = [];
    for (const v of res.violations) {
      for (const n of v.nodes) {
        const selector = String(n.target[n.target.length - 1] ?? '');
        const el = pick(selector);
        const matches = el ? wardSelectors.filter((ws) => ws === selector || pick(ws) === el) : [];
        found.push({ ruleId: v.id, selector, matches });
      }
    }
    return found;
  } finally {
    dom.window.close();
  }
}

const key = (v) => `${v.ruleId}\u0000${v.selector}`;

/** Which warded barriers does `after` add compared with `before`? */
export function judge(wardFile, before, after) {
  const warded = new Set(wardFile.wards.map((w) => w.ruleId));
  const had = new Set(before.map(key));
  const blocked = [];
  for (const v of after) {
    if (!warded.has(v.ruleId) || had.has(key(v))) continue;
    const exact = wardFile.wards.find((w) => w.ruleId === v.ruleId && (w.selector === v.selector || (v.matches ?? []).includes(w.selector)));
    const any = wardFile.wards.find((w) => w.ruleId === v.ruleId);
    blocked.push({ ...v, earId: exact?.earId ?? `DG-${v.ruleId}-*`, monster: (exact ?? any)?.monster ?? 'The Wraith', wcag: (exact ?? any)?.wcag ?? '' });
  }
  return blocked;
}

export function wardMessage(b) {
  const what = PLAIN[b.ruleId] ?? `a ${b.ruleId} barrier`;
  return `WARD ${b.earId}: ${b.monster} would return — ${what} at \`${b.selector}\`${b.wcag ? ` (WCAG ${b.wcag})` : ''}. Requirement ${b.earId} forbids it. Fix the markup instead of reintroducing the barrier.`;
}

function proposedContent(input, absPath) {
  if (typeof input.text === 'string') return input.text; // fs_write
  const current = existsSync(absPath) ? readFileSync(absPath, 'utf8') : '';
  const oldStr = input.oldStr ?? input.old_str ?? input.oldString;
  const newStr = input.newStr ?? input.new_str ?? input.newString;
  if (typeof oldStr === 'string' && typeof newStr === 'string') return current.includes(oldStr) ? current.replace(oldStr, newStr) : null;
  return null;
}

async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}

async function cmdHook() {
  let payload;
  try { payload = JSON.parse(await readStdin()); } catch { return 0; } // not a hook call we understand: never block
  const input = payload?.tool_input ?? {};
  const target = input.path ?? input.file_path ?? input.filePath;
  if (typeof target !== 'string') return 0;
  const root = findRoot(payload.cwd ?? process.cwd());
  const abs = path.resolve(root, target);
  const rel = path.relative(root, abs).split(path.sep).join('/');
  const wardFile = loadWardFiles(root).find((w) => w.source === rel);
  if (!wardFile) return 0;
  const next = proposedContent(input, abs);
  if (next === null) return 0;
  const sels = wardFile.wards.map((w) => w.selector);
  const before = existsSync(abs) ? await auditHtml(readFileSync(abs, 'utf8'), sels) : [];
  const blocked = judge(wardFile, before, await auditHtml(next, sels));
  if (blocked.length === 0) return 0;
  process.stderr.write(blocked.map(wardMessage).join('\n') + '\n');
  return 2;
}

async function cmdCheck(files) {
  const root = findRoot();
  const wardFiles = loadWardFiles(root);
  if (wardFiles.length === 0) {
    process.stdout.write('ward: no wards yet. Export a spec from Doppelgänger into .kiro/specs/<page>-a11y/ first.\n');
    return 0;
  }
  const chosen = files.length ? wardFiles.filter((w) => files.some((f) => path.relative(root, path.resolve(f)).split(path.sep).join('/') === w.source)) : wardFiles;
  const report = [];
  let haunted = 0;
  for (const w of chosen) {
    const abs = path.join(root, w.source);
    if (!existsSync(abs)) { process.stdout.write(`ward: ${w.source} is missing.\n`); haunted += 1; continue; }
    const now = await auditHtml(readFileSync(abs, 'utf8'), w.wards.map((x) => x.selector));
    const remaining = [], banished = [], unverified = [];
    for (const ward of w.wards) {
      if (SKIPPED_RULES.includes(ward.ruleId)) unverified.push(ward.earId);
      else if (now.some((v) => v.ruleId === ward.ruleId && (v.selector === ward.selector || v.matches.includes(ward.selector)))) remaining.push(ward.earId);
      else banished.push(ward.earId);
    }
    haunted += remaining.length;
    report.push({ source: w.source, spec: w.spec, banished, remaining, unverified });
    process.stdout.write(`${w.source}: ${banished.length} banished, ${remaining.length} remaining${unverified.length ? `, ${unverified.length} need a browser (contrast)` : ''}\n`);
    for (const id of remaining) process.stdout.write(`  still haunting: ${id}\n`);
  }
  mkdirSync(path.join(root, '.doppelganger'), { recursive: true });
  writeFileSync(path.join(root, '.doppelganger', 'heal.json'), JSON.stringify({ report }, null, 2) + '\n');
  return haunted > 0 ? 1 : 0;
}

function cmdInstall() {
  const root = findRoot();
  const self = path.relative(root, new URL(import.meta.url).pathname).split(path.sep).join('/');
  const dir = path.join(root, '.kiro', 'hooks');
  mkdirSync(dir, { recursive: true });
  const ward = { version: 'v1', hooks: [{ name: 'Doppelgänger ward', description: 'Blocks writes that bring a banished accessibility barrier back', trigger: 'PreToolUse', matcher: '*', action: { type: 'command', command: `node ${self} hook` }, enabled: false }] };
  const heal = { version: 'v1', hooks: [{ name: 'Doppelgänger heal', description: 'Re-audits warded pages after each save', trigger: 'PostFileSave', matcher: '\\.html$', action: { type: 'command', command: `node ${self} check` }, enabled: false }] };
  writeFileSync(path.join(dir, 'doppelganger-ward.json'), JSON.stringify(ward, null, 2) + '\n');
  writeFileSync(path.join(dir, 'doppelganger-heal.json'), JSON.stringify(heal, null, 2) + '\n');
  process.stdout.write('ward: wrote .kiro/hooks/doppelganger-ward.json and doppelganger-heal.json.\nKiro adds workspace hooks disabled: open the Agent Hooks panel and click the eye icon on both to enable them.\n');
  return 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const [cmd, ...rest] = process.argv.slice(2);
  const run = cmd === 'hook' ? cmdHook() : cmd === 'check' ? cmdCheck(rest) : cmd === 'install' ? Promise.resolve(cmdInstall()) : Promise.resolve((process.stdout.write('usage: ward <hook|check [files…]|install>\n'), 64));
  run.then((code) => { process.exitCode = code; }, (err) => { process.stderr.write(`ward: ${err?.message ?? err}\n`); process.exitCode = 0; });
}
