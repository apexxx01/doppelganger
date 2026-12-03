// @vitest-environment node
import fc from 'fast-check';
import { describe, it } from 'vitest';
import { bytesEqual, setsEqual } from './doppelganger.helpers';

const RUNS = { numRuns: 200 };

function referenceEqual(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

describe('doppelganger power properties', () => {
  // Feature: doppelganger-power, Property 3: Byte-equality detection is exact
  // **Validates: Requirements 6.1, 6.2, 8.8**
  it('Feature: doppelganger-power, Property 3: byte-equality detection is exact', () => {
    fc.assert(
      fc.property(
        fc.uint8Array({ maxLength: 64 }),
        fc.uint8Array({ maxLength: 64 }),
        fc.nat(),
        fc.integer({ min: 1, max: 255 }),
        fc.nat({ max: 255 }),
        (a, b, pos, delta, insertedByte) => {
          // equal iff same length and same bytes
          if (bytesEqual(a, b) !== referenceEqual(a, b)) return false;
          // identical copy is equal
          if (!bytesEqual(a, Uint8Array.from(a))) return false;
          // flipped byte
          if (a.length > 0) {
            const flipped = Uint8Array.from(a);
            const i = pos % a.length;
            flipped[i] = (flipped[i]! + delta) % 256;
            if (bytesEqual(a, flipped)) return false;
            // truncated byte
            if (bytesEqual(a, a.slice(0, a.length - 1))) return false;
          }
          // inserted byte
          const at = pos % (a.length + 1);
          const inserted = new Uint8Array(a.length + 1);
          inserted.set(a.slice(0, at), 0);
          inserted[at] = insertedByte;
          inserted.set(a.slice(at), at + 1);
          return !bytesEqual(a, inserted);
        },
      ),
      RUNS,
    );
  });

  // Feature: doppelganger-power, Property 4: Overview link set is a bijection with the file set
  // **Validates: Requirements 2.7, 2.9, 8.6, 8.7**
  it('Feature: doppelganger-power, Property 4: link set is a bijection with the real file set', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string()),
        fc.array(fc.string()),
        fc.string(),
        fc.boolean(),
        (paths, extra, added, onLeft) => {
          const real = new Set(paths);
          // same members, shuffled and duplicated, still equal
          const linked = new Set([...paths].reverse().concat(paths));
          if (!setsEqual(linked, real)) return false;
          if (!setsEqual(real, linked)) return false;
          // adding a path missing from the other side breaks equality
          const fresh = real.has(added) ? `${added}\u0000new` : added;
          const plus = new Set([...real, fresh]);
          if (setsEqual(plus, real) || setsEqual(real, plus)) return false;
          // removing one path breaks equality, on either side
          if (real.size > 0) {
            const [first] = real;
            const minus = new Set(real);
            minus.delete(first as string);
            if (setsEqual(minus, real) || setsEqual(real, minus)) return false;
          }
          // independent sets are equal iff they hold the same members
          const other = new Set(extra);
          const expected =
            other.size === real.size && [...other].every((x) => real.has(x));
          const [l, r] = onLeft ? [real, other] : [other, real];
          return setsEqual(l, r) === expected;
        },
      ),
      RUNS,
    );
  });
});
