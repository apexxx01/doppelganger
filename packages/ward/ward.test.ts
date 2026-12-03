import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { auditHtml, judge, wardMessage } from './ward.mjs';

const WARD = path.resolve(__dirname, 'ward.mjs');
const PAGE = '<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>Shop</h1><button class="cart" aria-label="Basket">x</button><img src="a.jpg" alt="A jar of elderberry syrup"></main></body></html>';
const FACELESS = PAGE.replace(' aria-label="Basket">x</button>', '></button>');
const BLIND = PAGE.replace(' alt="A jar of elderberry syrup"', '');

function workspace(): string {
  const root = mkdtempSync(path.join(tmpdir(), 'ward-'));
  mkdirSync(path.join(root, '.kiro', 'specs', 'shop-a11y'), { recursive: true });
  writeFileSync(path.join(root, '.kiro', 'specs', 'shop-a11y', 'wards.json'), JSON.stringify({
    version: 1, source: 'index.html',
    wards: [
      { earId: 'DG-button-name-1', ruleId: 'button-name', monster: 'The Faceless', wcag: '4.1.2', selector: '.cart' },
      { earId: 'DG-image-alt-1', ruleId: 'image-alt', monster: 'The Blind Eye', wcag: '1.1.1', selector: 'img' },
    ],
  }));
  writeFileSync(path.join(root, 'index.html'), PAGE);
  return root;
}

// Same shape Kiro sent in our spike (spike/hook-log.receipt.jsonl)
function hook(root: string, text: string) {
  const payload = { session_id: 'sess_test', hook_event_name: 'PreToolUse', cwd: root, tool_name: 'fs_write', tool_input: { path: path.join(root, 'index.html'), text } };
  return spawnSync('node', [WARD, 'hook'], { input: JSON.stringify(payload), encoding: 'utf8' });
}

describe('ward hook (Kiro PreToolUse)', () => {
  it('lets a clean write through (exit 0)', () => {
    expect(hook(workspace(), PAGE).status).toBe(0);
  });

  it('blocks a write that brings back a banished barrier (exit 2) and names its EARS ID', () => {
    const r = hook(workspace(), FACELESS);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('WARD DG-button-name-1');
    expect(r.stderr).toContain('The Faceless');
  });

  it('does not block barriers that were already there (fixes can land one at a time)', () => {
    const root = workspace();
    writeFileSync(path.join(root, 'index.html'), BLIND);
    expect(hook(root, BLIND.replace('<h1>Shop</h1>', '<h1>Our shop</h1>')).status).toBe(0);
  });

  it('ignores files that are not warded, and payloads it cannot read', () => {
    const root = workspace();
    const other = { hook_event_name: 'PreToolUse', cwd: root, tool_name: 'fs_write', tool_input: { path: path.join(root, 'notes.html'), text: FACELESS } };
    expect(spawnSync('node', [WARD, 'hook'], { input: JSON.stringify(other), encoding: 'utf8' }).status).toBe(0);
    expect(spawnSync('node', [WARD, 'hook'], { input: 'not json', encoding: 'utf8' }).status).toBe(0);
  });

  it('applies str_replace-style edits to the file on disk before judging', () => {
    const root = workspace();
    const payload = { hook_event_name: 'PreToolUse', cwd: root, tool_name: 'str_replace', tool_input: { path: path.join(root, 'index.html'), oldStr: ' alt="A jar of elderberry syrup"', newStr: '' } };
    const r = spawnSync('node', [WARD, 'hook'], { input: JSON.stringify(payload), encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('DG-image-alt');
  });
});

describe('ward check', () => {
  it('exits 1 while barriers remain and writes heal.json; exits 0 once banished', () => {
    const root = workspace();
    writeFileSync(path.join(root, 'index.html'), FACELESS);
    expect(spawnSync('node', [WARD, 'check'], { cwd: root, encoding: 'utf8' }).status).toBe(1);
    const heal = JSON.parse(readFileSync(path.join(root, '.doppelganger', 'heal.json'), 'utf8')) as { report: Array<{ remaining: string[] }> };
    expect(heal.report[0]?.remaining).toContain('DG-button-name-1');
    writeFileSync(path.join(root, 'index.html'), PAGE);
    expect(spawnSync('node', [WARD, 'check'], { cwd: root, encoding: 'utf8' }).status).toBe(0);
  });
});

describe('judge (property)', () => {
  const v = fc.record({ ruleId: fc.constantFrom('image-alt', 'button-name', 'link-name', 'region'), selector: fc.constantFrom('a', 'b', 'c', 'd') });
  const wardFile = { wards: [{ earId: 'DG-image-alt-1', ruleId: 'image-alt', monster: 'The Blind Eye', wcag: '1.1.1', selector: 'a' }, { earId: 'DG-button-name-1', ruleId: 'button-name', monster: 'The Faceless', wcag: '4.1.2', selector: 'b' }] };

  it('never blocks when nothing new appears, and only ever blocks warded rules', () => {
    fc.assert(fc.property(fc.array(v), fc.array(v), (before, extra) => {
      if (judge(wardFile, before, before).length !== 0) return false;
      return judge(wardFile, before, [...before, ...extra]).every((b) => b.ruleId === 'image-alt' || b.ruleId === 'button-name');
    }));
  });

  it('every block message carries an EARS ID', () => {
    fc.assert(fc.property(fc.array(v, { minLength: 1 }), (after) => judge(wardFile, [], after).every((b) => /^WARD DG-/.test(wardMessage(b)))));
  });
});

describe('auditHtml', () => {
  it('finds the barriers a ward needs, without network or a browser', async () => {
    const found = await auditHtml(FACELESS.replace(' lang="en"', ''));
    expect(found.map((f) => f.ruleId)).toEqual(expect.arrayContaining(['button-name', 'html-has-lang']));
  });
});
