// Usage: npx vite-node scripts/export-spec.ts <page.html> [--name "Page name"] [--root <workspace>]
// Audits a page (jsdom; contrast needs the browser app) and writes its Kiro spec bundle.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { auditHtml, findRoot } from '../packages/ward/ward.mjs';
import { mapViolations } from '../src/core/bestiary';
import { exportSpec } from '../src/core/specExport';
import type { AuditResult } from '../src/core/audit';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error('usage: export-spec <page.html> [--name "Page name"] [--root <workspace>]');
  process.exit(64);
}
const opt = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const abs = path.resolve(file);
const root = path.resolve(opt('--root') ?? findRoot(path.dirname(abs)));
const html = readFileSync(abs, 'utf8');
const name = opt('--name') ?? (/<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() || path.basename(abs, '.html'));

const found = (await auditHtml(html)) as Array<{ ruleId: string; selector: string }>;
const byRule = new Map<string, AuditResult>();
for (const v of found) {
  const r = byRule.get(v.ruleId) ?? { id: v.ruleId, impact: 'serious', description: '', nodes: [] };
  r.nodes.push({ target: [v.selector], html: '' });
  byRule.set(v.ruleId, r);
}
const bundle = exportSpec(mapViolations([...byRule.values()]), name, path.relative(root, abs).split(path.sep).join('/'));
for (const [rel, text] of Object.entries(bundle.files)) {
  const out = path.join(root, rel);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, text);
  console.log(`wrote ${path.relative(process.cwd(), out)}`);
}
