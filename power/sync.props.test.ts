import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const syncScript = path.join(repo, 'scripts', 'sync-power.mjs');

// ---- shared helpers (reused by Property 2) ----

export type PriorDest =
  | { kind: 'missingFile' }
  | { kind: 'missingParentDir' }
  | { kind: 'differentBytes'; bytes: Uint8Array }
  | { kind: 'sameBytes' };

export const priorDestArb: fc.Arbitrary<PriorDest> = fc.oneof(
  fc.constant<PriorDest>({ kind: 'missingFile' }),
  fc.constant<PriorDest>({ kind: 'missingParentDir' }),
  fc.uint8Array({ maxLength: 512 }).map<PriorDest>((bytes) => ({ kind: 'differentBytes', bytes })),
  fc.constant<PriorDest>({ kind: 'sameBytes' }),
);

export function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  return Buffer.from(a).equals(Buffer.from(b));
}

export function withTempDir<T>(fn: (dir: string) => T): T {
  const dir = mkdtempSync(path.join(tmpdir(), 'dg-sync-'));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function runSync(source: string, dest: string) {
  return spawnSync(process.execPath, [syncScript, source, dest], { encoding: 'utf8' });
}

/** Writes the source file and arranges the destination's prior state. Returns both paths. */
export function arrange(dir: string, sourceBytes: Uint8Array, prior: PriorDest) {
  const source = path.join(dir, 'src', 'ward.mjs');
  mkdirSync(path.dirname(source), { recursive: true });
  writeFileSync(source, Buffer.from(sourceBytes));

  const dest = path.join(dir, 'out', 'nested', 'ward.mjs');
  if (prior.kind !== 'missingParentDir') mkdirSync(path.dirname(dest), { recursive: true });
  if (prior.kind === 'differentBytes') writeFileSync(dest, Buffer.from(prior.bytes));
  if (prior.kind === 'sameBytes') writeFileSync(dest, Buffer.from(sourceBytes));
  return { source, dest };
}

// ---- properties ----

describe('sync-power properties', () => {
  // Feature: doppelganger-power, Property 1: Sync produces a byte-identical copy regardless of prior destination state
  // **Validates: Requirements 6.2, 6.3**
  it('Feature: doppelganger-power, Property 1: sync produces a byte-identical copy regardless of prior destination state', () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 512 }), priorDestArb, (sourceBytes, prior) => {
        withTempDir((dir) => {
          const { source, dest } = arrange(dir, sourceBytes, prior);
          const res = runSync(source, dest);
          expect(res.status, res.stderr).toBe(0);
          expect(existsSync(dest)).toBe(true);
          expect(bytesEqual(readFileSync(dest), sourceBytes)).toBe(true);
        });
      }),
      { numRuns: 100 },
    );
  }, 180_000);

  // Feature: doppelganger-power, Property 2: Sync is idempotent
  // **Validates: Requirements 6.5**
  it('Feature: doppelganger-power, Property 2: sync is idempotent', () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 512 }), priorDestArb, (sourceBytes, prior) => {
        withTempDir((dir) => {
          const { source, dest } = arrange(dir, sourceBytes, prior);

          const first = runSync(source, dest);
          expect(first.status, first.stderr).toBe(0);
          const afterFirst = readFileSync(dest);

          const second = runSync(source, dest);
          expect(second.status, second.stderr).toBe(0);
          const afterSecond = readFileSync(dest);

          expect(bytesEqual(afterFirst, afterSecond)).toBe(true);
          expect(bytesEqual(afterSecond, sourceBytes)).toBe(true);
        });
      }),
      { numRuns: 100 },
    );
  }, 300_000);
});
