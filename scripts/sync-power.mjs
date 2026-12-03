// Usage: node scripts/sync-power.mjs [<source> <dest>]
// Copies the canonical ward checker into the power package as raw bytes (no transform).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [srcArg, destArg] = process.argv.slice(2);
const source = srcArg ? path.resolve(srcArg) : path.join(repo, 'packages/ward/ward.mjs');
const dest = destArg ? path.resolve(destArg) : path.join(repo, 'power/doppelganger/skills/ward/scripts/ward.mjs');

let bytes;
try {
  bytes = readFileSync(source);
} catch (err) {
  if (err && err.code === 'ENOENT') {
    console.error(`power:sync failed: source file not found: ${source}`);
    console.error('Restore it (for example with `git checkout -- packages/ward/ward.mjs`) or pass an existing <source> path, then run `npm run power:sync` again.');
  } else {
    console.error(`power:sync failed: cannot read ${source}: ${err?.message ?? err}`);
    console.error('Check the file permissions, then run `npm run power:sync` again.');
  }
  process.exit(1);
}

try {
  mkdirSync(path.dirname(dest), { recursive: true });
  writeFileSync(dest, bytes);
} catch (err) {
  console.error(`power:sync failed: cannot write ${dest}: ${err?.message ?? err}`);
  console.error('Check that the destination is writable, then run `npm run power:sync` again.');
  process.exit(1);
}
console.log(`power:sync: ${source} -> ${dest} (${bytes.length} bytes)`);
