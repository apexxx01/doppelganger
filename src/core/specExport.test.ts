import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { exportSpec, slugify, type WardFile } from './specExport';
import { mapViolations } from './bestiary';
import type { AuditResult } from './audit';

const rules = ['color-contrast', 'image-alt', 'label', 'link-name', 'button-name', 'html-has-lang', 'region'];
const resultsArb: fc.Arbitrary<AuditResult[]> = fc.uniqueArray(fc.constantFrom(...rules), { maxLength: 7 }).chain((ids) =>
  fc.tuple(...ids.map((id) => fc.array(fc.stringMatching(/^[a-z#.][a-z0-9-]{0,12}$/), { minLength: 1, maxLength: 4 }).map((sels) => ({
    id, impact: 'serious', description: 'd', nodes: sels.map((s) => ({ target: [s], html: '<x>' })),
  })))),
);

describe('exportSpec', () => {
  it('is deterministic: same entries → byte-identical bundle', () => {
    fc.assert(fc.property(resultsArb, fc.string(), (results, name) => {
      const e = mapViolations(results);
      return JSON.stringify(exportSpec(e, name, 'index.html')) === JSON.stringify(exportSpec(mapViolations(results), name, 'index.html'));
    }));
  });

  it('writes one criterion, one task and one ward per barrier, all carrying its EARS ID', () => {
    fc.assert(fc.property(resultsArb, (results) => {
      const entries = mapViolations(results);
      const b = exportSpec(entries, 'Shop', 'index.html');
      const req = b.files[`${b.dir}/requirements.md`] ?? '';
      const tasks = b.files[`${b.dir}/tasks.md`] ?? '';
      const wards = JSON.parse(b.files[`${b.dir}/wards.json`] ?? '{}') as WardFile;
      return entries.every((e) => req.includes(`**${e.earId}**`) && tasks.includes(`_Requirements: ${e.earId}_`))
        && wards.wards.length === entries.length
        && (tasks.match(/^- \[ \] \d+\./gm) ?? []).length === entries.length + 1;
    }));
  });

  it('never claims the page becomes accessible or compliant', () => {
    const b = exportSpec(mapViolations([{ id: 'image-alt', impact: 'critical', description: '', nodes: [{ target: ['img'], html: '' }] }]), 'Shop', 'index.html');
    for (const text of Object.values(b.files)) expect(text).not.toMatch(/\b(is|becomes|will be) (accessible|compliant)\b/i);
  });

  it('slugifies page names safely', () => {
    expect(slugify('Foxglove Bakery!')).toBe('foxglove-bakery');
    expect(slugify('***')).toBe('page');
    expect(slugify('../../etc')).toBe('etc');
  });
});
