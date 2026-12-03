import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { a11yWalk, type WalkMode } from './a11yWalk.js';
import { mapViolations, type BestiaryEntry } from './bestiary.js';
import { audit } from './audit.js';

/** A random DOM node: plain text or an element with attributes and children. */
export type TreeNode =
  | { kind: 'text'; text: string }
  | { kind: 'el'; tag: string; attrs: Record<string, string>; children: TreeNode[] };

/** Strings that include tag-like fragments, so later properties can probe markup leakage. */
const textArb = fc.oneof(
  fc.string({ maxLength: 12 }).map((s) => s.replace(/[<>&"]/g, '')),
  fc.constantFrom('Hello', 'IMG_4471.jpg', '  spaced   out ', '<b>bold</b>', '<script>x</script>', 'a < b', '</div>', '<!--c-->'),
);

const attrValueArb = fc.oneof(
  fc.constantFrom('', 'Photo', 'IMG_4471.jpg', '<img src=x>', 'a/b/c.png', 'data:image/png;base64,AAAA'),
  fc.string({ maxLength: 8 }).map((s) => s.replace(/["&]/g, '')),
);

const optionalAttr = (name: string): fc.Arbitrary<Record<string, string>> =>
  fc.option(attrValueArb, { nil: undefined }).map((v) => (v === undefined ? {} : { [name]: v }));

const leafArb: fc.Arbitrary<TreeNode> = fc.oneof(
  textArb.map((text): TreeNode => ({ kind: 'text', text })),
  fc.record({ attrs: fc.record({ a: optionalAttr('alt'), s: optionalAttr('src'), t: optionalAttr('title') }) }).map(
    ({ attrs }): TreeNode => ({
      kind: 'el',
      tag: 'img',
      attrs: { ...attrs.a, ...attrs.s, ...attrs.t },
      children: [],
    }),
  ),
  fc.record({ p: optionalAttr('placeholder'), t: optionalAttr('title'), type: fc.constantFrom('text', 'checkbox', 'search') }).map(
    ({ p, t, type }): TreeNode => ({ kind: 'el', tag: 'input', attrs: { type, ...p, ...t }, children: [] }),
  ),
);

/** Random small DOM subtree: headings, links, buttons, inputs, images, nested divs, hidden wrappers. */
export const nodeArb: fc.Arbitrary<TreeNode> = fc.letrec<{ node: TreeNode }>((tie) => ({
  node: fc.oneof(
    { depthSize: 'small', withCrossShrink: true },
    leafArb,
    fc.record({
      tag: fc.constantFrom('h1', 'h2', 'a', 'button', 'div', 'p', 'span', 'nav', 'main'),
      attrs: fc.record({
        href: fc.option(fc.constant('#x'), { nil: undefined }),
        title: fc.option(attrValueArb, { nil: undefined }),
        hidden: fc.option(fc.constantFrom('hidden', 'aria-hidden', 'display-none'), { nil: undefined }),
      }),
      children: fc.array(tie('node'), { maxLength: 3 }),
    }).map(({ tag, attrs, children }): TreeNode => {
      const a: Record<string, string> = {};
      if (tag === 'a' && attrs.href !== undefined) a.href = attrs.href;
      if (attrs.title !== undefined) a.title = attrs.title;
      if (attrs.hidden === 'hidden') a.hidden = '';
      if (attrs.hidden === 'aria-hidden') a['aria-hidden'] = 'true';
      if (attrs.hidden === 'display-none') a.style = 'display:none';
      return { kind: 'el', tag, attrs: a, children };
    }),
  ),
})).node;

/** Random body content: a short list of subtrees. */
export const bodyTreeArb: fc.Arbitrary<TreeNode[]> = fc.array(nodeArb, { minLength: 1, maxLength: 5 });

const escapeText = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttr = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const VOID_TAGS = new Set(['img', 'input']);

/** Serializes a generated tree to HTML. Text is escaped, so it reaches the DOM as literal characters. */
export function renderTree(nodes: TreeNode[]): string {
  return nodes
    .map((n) => {
      if (n.kind === 'text') return escapeText(n.text);
      const attrs = Object.entries(n.attrs)
        .map(([k, v]) => ` ${k}="${escapeAttr(v)}"`)
        .join('');
      if (VOID_TAGS.has(n.tag)) return `<${n.tag}${attrs}>`;
      return `<${n.tag}${attrs}>${renderTree(n.children)}</${n.tag}>`;
    })
    .join('');
}

/**
 * Loads HTML into the global jsdom `document` and returns it. Documents from
 * `createHTMLDocument` have no window, so `computeAccessibleName` would throw.
 * Each call replaces the body, so a returned Document is only valid until the next call.
 */
export function docFromHtml(html: string): Document {
  document.body.innerHTML = html;
  return document;
}

/** Convenience: tree -> global jsdom Document. */
export function docFromTree(nodes: TreeNode[]): Document {
  return docFromHtml(renderTree(nodes));
}

/** Random bestiary entries whose selectors may or may not match the generated tree. */
export const entriesArb: fc.Arbitrary<BestiaryEntry[]> = fc
  .array(
    fc.record({
      ruleId: fc.constantFrom('image-alt', 'link-name', 'button-name', 'label'),
      selector: fc.constantFrom('img', 'a', 'button', 'input', 'h1', 'div > a', 'nope', '[['),
    }),
    { maxLength: 4 },
  )
  .map((items) => {
    const counters = new Map<string, number>();
    return items.map(({ ruleId, selector }): BestiaryEntry => {
      const n = (counters.get(ruleId) ?? 0) + 1;
      counters.set(ruleId, n);
      return {
        monsterName: 'The Wraith',
        ruleId,
        wcagSC: 'per rule',
        impact: 'serious',
        selectors: [selector],
        elementCount: 1,
        earId: `DG-${ruleId}-${String(n)}`,
      };
    });
  });

const MODES: WalkMode[] = ['as-met', 'healed'];

describe('a11yWalk properties', () => {
  /**
   * Property 1: Walk determinism
   * **Validates: Requirements 1.8, 11.6**
   */
  it('Property 1: walking the same document twice yields deep-equal utterances in each mode', () => {
    fc.assert(
      fc.property(bodyTreeArb, entriesArb, (tree, entries) => {
        const doc = docFromTree(tree);
        for (const mode of MODES) {
          const first = a11yWalk(doc, entries, mode);
          const second = a11yWalk(doc, entries, mode);
          expect(second).toEqual(first);
        }
      }),
      { numRuns: 100 },
    );
  });
});

describe('a11yWalk purity and round trip', () => {
  /**
   * Property 2: Walk is side-effect-free
   * **Validates: Requirements 1.4, 1.9**
   */
  it('Property 2: the walk leaves the document unchanged, and serialize, re-parse, re-walk yields the same utterances', () => {
    fc.assert(
      fc.property(bodyTreeArb, entriesArb, (tree, entries) => {
        const doc = docFromTree(tree);
        for (const mode of MODES) {
          const before = doc.documentElement.outerHTML;
          const first = a11yWalk(doc, entries, mode);
          expect(doc.documentElement.outerHTML).toBe(before);

          // Re-parse the serialized body. docFromHtml reuses the global document,
          // so `first` is already captured and unaffected.
          const reparsed = docFromHtml(doc.body.innerHTML);
          const second = a11yWalk(reparsed, entries, mode);
          expect(second).toEqual(first);

          docFromHtml(renderTree(tree)); // restore the original body for the next mode
        }
      }),
      { numRuns: 100 },
    );
  });
});

/** Elements that trigger one axe rule each, with no accessible name. */
const TRIGGERS = {
  'image-alt': '<img src="photo.jpg">',
  'link-name': '<a href="#x"></a>',
  'button-name': '<button></button>',
  label: '<input type="text">',
} as const;
const triggerKeysArb = fc.subarray(Object.keys(TRIGGERS) as Array<keyof typeof TRIGGERS>, { minLength: 1 });
const triggerListArb = fc.array(triggerKeysArb.chain((keys) => fc.constantFrom(...keys)), { minLength: 1, maxLength: 6 });

describe('a11yWalk violation coverage', () => {
  /**
   * Property 3: Violation coverage
   * **Validates: Requirements 3.2, 11.6**
   *
   * Runs the real axe audit in jsdom, so numRuns is reduced to 25 to keep the suite fast.
   */
  it('Property 3: every spoken violating element carries its EARS ID', async () => {
    const original = document.body.innerHTML;
    try {
      await fc.assert(
        fc.asyncProperty(triggerListArb, async (keys) => {
          const doc = docFromHtml(keys.map((k) => `<p>${TRIGGERS[k]}</p>`).join(''));
          const entries = mapViolations(await audit(doc));
          expect(entries.length).toBeGreaterThan(0);
          for (const mode of MODES) {
            const utterances = a11yWalk(doc, entries, mode);
            for (const entry of entries) {
              const selector = entry.selectors.at(-1);
              if (selector === undefined) continue;
              const el = doc.querySelector(selector);
              if (!el) continue;
              const spoken = utterances.find((u) => u.selector === selector);
              if (!spoken) {
                // Silent elements are exempt, but these four rules always flag a spoken control.
                expect(Object.keys(TRIGGERS)).not.toContain(entry.ruleId);
                continue;
              }
              const sameElement = entries
                .filter((e) => e.selectors.at(-1) !== undefined && doc.querySelector(e.selectors.at(-1) as string) === el)
                .map((e) => e.earId);
              expect(sameElement).toContain(spoken.earId);
            }
          }
        }),
        { numRuns: 25 },
      );
    } finally {
      document.body.innerHTML = original;
    }
  }, 120_000);
});

describe('a11yWalk EARS ID provenance', () => {
  /**
   * Property 4: No invented EARS IDs
   * **Validates: Requirements 3.6, 11.6**
   */
  it('Property 4: every utterance earId is one of the supplied entries earIds', () => {
    fc.assert(
      fc.property(bodyTreeArb, entriesArb, (tree, entries) => {
        const doc = docFromTree(tree);
        const known = new Set(entries.map((e) => e.earId));
        for (const mode of MODES) {
          for (const u of a11yWalk(doc, entries, mode)) {
            if (u.earId !== undefined) expect(known.has(u.earId)).toBe(true);
          }
          // With no entries, no utterance may carry an earId.
          for (const u of a11yWalk(doc, [], mode)) {
            expect(u.earId).toBeUndefined();
          }
        }
      }),
      { numRuns: 100 },
    );
  });
});

describe('a11yWalk spoken text hygiene', () => {
  /**
   * Property 5: No raw markup in spoken text
   * **Validates: Requirements 4.2, 4.4, 11.6**
   *
   * The tree arbitraries already bias text nodes and alt/src/title/placeholder
   * values toward tag-like strings such as `<b>bold</b>`, `<img src=x>` and `<!--c-->`.
   */
  it('Property 5: no utterance text contains tag-like markup, and every text is trimmed, non-empty and single-spaced', () => {
    fc.assert(
      fc.property(bodyTreeArb, entriesArb, (tree, entries) => {
        const doc = docFromTree(tree);
        for (const mode of MODES) {
          for (const u of a11yWalk(doc, entries, mode)) {
            expect(u.text).not.toMatch(/<[a-zA-Z/!]/);
            expect(u.text.length).toBeGreaterThan(0);
            expect(u.text).toBe(u.text.trim());
            expect(u.text).not.toMatch(/\s{2,}/);
          }
        }
      }),
      { numRuns: 100 },
    );
  });
});

describe('a11yWalk healed-mode monotonicity', () => {
  /**
   * Property 6: Healed mode never speaks fewer things than warranted
   * **Validates: Requirements 5.7**
   */
  it('Property 6: healed utterance count is at least the as-met count minus the img alt="" count', () => {
    fc.assert(
      fc.property(bodyTreeArb, entriesArb, (tree, entries) => {
        const doc = docFromTree(tree);
        const asMet = a11yWalk(doc, entries, 'as-met');
        const healed = a11yWalk(doc, entries, 'healed');
        const altEmptyImages = doc.querySelectorAll('img[alt=""]').length;
        expect(healed.length).toBeGreaterThanOrEqual(asMet.length - altEmptyImages);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 6b: Healed mode speaks the same elements in the same order, and never
   * reads an image file name out character by character.
   * **Validates: Requirements 5.1, 5.2, 5.7**
   */
  it('Property 6b: healed walks the same selectors as as-met and never says "dot"', () => {
    fc.assert(
      fc.property(bodyTreeArb, entriesArb, (tree, entries) => {
        const doc = docFromTree(tree);
        const asMet = a11yWalk(doc, entries, 'as-met');
        const healed = a11yWalk(doc, entries, 'healed');
        expect(healed.map((u) => u.selector)).toEqual(asMet.map((u) => u.selector));
        healed.forEach((u, i) => {
          const before = asMet[i];
          if (before === undefined) return;
          if (u.role === 'image' && u.name === '') expect(u.text).not.toMatch(/ dot /);
          if (before.name !== '') expect(u.text).toBe(before.text);
        });
      }),
      { numRuns: 100 },
    );
  });
});
