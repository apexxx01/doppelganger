// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const script = path.resolve(__dirname, '..', 'scripts', 'sync-power.mjs');
const tmpDirs: string[] = [];

afterEach(() => {
  for (const dir of tmpDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('sync-power missing source (R6.6)', () => {
  it('exits non-zero, names the missing path and a corrective action, and creates no destination', () => {
    const tmp = mkdtempSync(path.join(tmpdir(), 'sync-power-'));
    tmpDirs.push(tmp);
    const missing = path.join(tmp, 'does-not-exist', 'ward.mjs');
    const destDir = path.join(tmp, 'out', 'nested');
    const dest = path.join(destDir, 'ward.mjs');

    const result = spawnSync(process.execPath, [script, missing, dest], { encoding: 'utf8' });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(missing);
    expect(result.stderr).toMatch(/restore|pass an existing|run `npm run power:sync` again/i);
    expect(existsSync(dest)).toBe(false);
    expect(existsSync(destDir)).toBe(false);
  });
});
