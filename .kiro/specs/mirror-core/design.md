# Design Document: mirror-core

## Overview

Mirror-core is the complete foundation of Doppelgänger: project scaffold, bundled demo pages, the safe render pipeline, the audit engine, the bestiary mapper, and the full mirror UI. When this spec is complete, a visitor can paste HTML (or pick a demo page), watch the cracked-mirror reveal animate, and read a bestiary rail listing every named barrier — all running entirely in the browser with zero network calls after the initial page load.

The design follows three structural rules that inform every decision below:

1. **`src/core` is a pure module.** No DOM globals, no `Date.now`, no `Math.random`. Everything it needs is passed in. This makes every core function deterministic and fast-check-testable in Node without a browser.
2. **User HTML never executes scripts.** DOMPurify removes them before the string ever reaches an iframe. The iframe's `sandbox` attribute has only `allow-same-origin`; `allow-scripts` is permanently absent.
3. **The barrier is the monster, not the user.** Every copy, every label, every monster name describes what the _barrier_ does to a screen-reader user — not what is wrong with the user.

---

## Architecture

### Component and data-flow overview

```mermaid
flowchart TD
    subgraph Input
        A[Paste HTML textarea] --> C
        B[Demo picker select] --> C
    end

    C[InputControls\nsrc/ui/InputControls.tsx] -->|raw string| D

    subgraph Core ["src/core (pure, no DOM globals)"]
        D[sanitize\nsrc/core/sanitize.ts] -->|clean HTML string| E
        E[audit\nsrc/core/audit.ts] -->|AuditResult\[\]| F
        F[mapViolations\nsrc/core/bestiary.ts] -->|BestiaryEntry\[\]| G
    end

    G --> H[App state\nAppState in App.tsx]

    subgraph UI ["src/ui (React components)"]
        H --> I[MirrorFrame\nsrc/ui/MirrorFrame.tsx]
        H --> J[BestiaryRail\nsrc/ui/BestiaryRail.tsx]
        H --> K[StatusLine\nsrc/ui/StatusLine.tsx]
        H --> L[HonestyNote\nsrc/ui/HonestyNote.tsx]
        I --> M[SafeFrame — iframe srcdoc\nsrc/ui/SafeFrame.tsx]
        I --> N[CrackSlider\nsrc/ui/CrackSlider.tsx]
        I --> O[MonsterMark overlay\nsrc/ui/MonsterMark.tsx]
    end
```

The clean HTML string travels from `sanitize` to `audit` by being assigned to a fresh `jsdom` document (in tests) or to an iframe's `srcdoc` (in the browser). The `audit` function receives the resulting `Document`; it never touches the string. This separation means the sanitizer and the auditor have zero coupling.

### `src/core` framework contract

Every function exported from `src/core` obeys the following invariants, which are checked by the ESLint `no-restricted-globals` rule and enforced by the property tests:

- Accepts only plain values (strings, typed arrays, `Document` passed explicitly).
- Returns only plain values or `Promise` of plain values.
- Never reads `window`, `document`, `navigator`, `location`, or any other implicit global.
- Never calls `Date.now()` or `Math.random()`.

---

## Components and Interfaces

### `src/core/sanitize.ts`

```typescript
/**
 * Wraps DOMPurify. Returns a clean HTML string safe to assign to an iframe srcdoc.
 * Idempotent: sanitize(sanitize(html)) === sanitize(html).
 * Never throws — invalid input returns an empty string.
 */
export function sanitize(html: string): string
```

**Implementation notes:**
- Calls `DOMPurify.sanitize(html, { RETURN_DOM: false })`.
- DOMPurify is imported directly; no dynamic require. The browser build works in browser; the jsdom build works in Node (DOMPurify detects the environment via `window` presence).
- The function is a thin wrapper — no caching, no state. Idempotence is a property of DOMPurify's output, verified by fast-check.

---

### `src/core/audit.ts`

```typescript
export interface AuditResult {
  id: string;
  impact: string;
  description: string;
  nodes: Array<{ target: string[]; html: string }>;
}

/**
 * Runs axe-core against the given Document and returns typed violations.
 * - axe-core runs in both browser and jsdom environments from the same `axe-core` package —
 *   no separate Node build exists. In tests, Vitest's jsdom environment provides `window` and
 *   `document`, and axe-core detects them automatically.
 * - Does not mutate the Document or any global.
 * - Rejects with an actionable Error if axe throws.
 */
export async function audit(doc: Document): Promise<AuditResult[]>
```

**Environment detection:**
```typescript
const isJSDOM = typeof navigator !== 'undefined'
  && navigator.userAgent.includes('jsdom');
```
axe-core runs in both browser and jsdom environments from the same `axe-core` package — no separate Node build exists. In tests, Vitest's jsdom environment provides `window` and `document`, and axe-core detects them automatically.

**Error shape:**
```typescript
throw new Error(
  `Audit failed: ${originalMessage}. ` +
  `Check that the document is fully loaded before calling audit().`
);
```

**Non-mutation contract:** axe-core reads from the DOM but does not write. The contract is stated in JSDoc and enforced by the determinism property test, which calls `audit` twice on the same document and checks that both the results and the document's serialised outerHTML are unchanged after each call.

---

### `src/core/bestiary.ts`

```typescript
export interface BestiaryEntry {
  monsterName: string;
  ruleId: string;
  wcagSC: string;
  impact: string;
  selectors: string[];
  elementCount: number;
  earId: string; // "DG-<ruleId>-<n>"
}

/**
 * Maps AuditResult[] → BestiaryEntry[].
 * Pure, deterministic, no globals.
 */
export function mapViolations(results: AuditResult[]): BestiaryEntry[]
```

**`MONSTER_MAP` constant:**
```typescript
const MONSTER_MAP: Record<string, { monsterName: string; wcagSC: string }> = {
  'color-contrast': { monsterName: 'The Fading',    wcagSC: '1.4.3' },
  'image-alt':      { monsterName: 'The Blind Eye',  wcagSC: '1.1.1' },
  'label':          { monsterName: 'The Nameless',   wcagSC: '1.3.1 / 4.1.2' },
  'link-name':      { monsterName: 'The Void Link',  wcagSC: '2.4.4 / 4.1.2' },
  'button-name':    { monsterName: 'The Faceless',   wcagSC: '4.1.2' },
  'html-has-lang':  { monsterName: 'The Babbler',    wcagSC: '3.1.1' },
};
const WRAITH = { monsterName: 'The Wraith', wcagSC: 'per rule' };
```

**EARS_ID assignment algorithm:**
1. Sort `results` by `ruleId` lexicographically (stable sort).
2. Within each `ruleId`, preserve the original order of `nodes` (DOM order as returned by axe-core, which walks the tree in document order).
3. Number entries starting from 1 within each `ruleId` group: `DG-color-contrast-1`, `DG-color-contrast-2`, …, `DG-image-alt-1`, etc.
4. The result is a flat `BestiaryEntry[]` sorted first by `ruleId` then by DOM order within rule.

This algorithm is deterministic because it depends only on the sorted order of the input array, which itself must be in document order (as guaranteed by axe-core's output). No timestamps, no random values.

**Purity enforcement:** `src/core/bestiary.ts` is listed in an ESLint `no-restricted-globals` override that disallows `window`, `document`, `navigator`, `Date`, and `Math.random`.

---

### `src/ui/SafeFrame.tsx`

```typescript
interface SafeFrameProps {
  html: string; // already sanitized
}
```

Renders:
```html
<iframe
  sandbox="allow-same-origin"
  srcdoc={html}
  title="Page under audit"
  style={{ border: 'none', width: '100%', height: '100%' }}
/>
```

The `sandbox` attribute value is a string literal `"allow-same-origin"` — never constructed dynamically. A lint rule (`eslint-plugin-react`) or a simple string-match test verifies it at CI time.

---

### `src/ui/MirrorFrame.tsx`

The visual centrepiece. Renders an arched container holding the living side and the twin side, divided by `CrackSlider`.

**CSS arch shape** (pure CSS, no SVG):
```css
.frame {
  border-radius: var(--arch-radius) var(--arch-radius) 0 0;
  /* --arch-radius: 50% at the top creates the arch */
  overflow: hidden;
  position: relative;
  background: var(--tarnish);
}
```

**Layout:**
```
┌──────────── arched frame ────────────┐
│  living side  │  twin side           │
│  (clear glass)│ (tarnished, foxed)   │
│               ↑                      │
│          CrackSlider                 │
│          (absolute, z-index 10)      │
└──────────────────────────────────────┘
```

The living side holds `<SafeFrame html={cleanHtml} />`. The twin side holds a second `<SafeFrame>` with the same `cleanHtml` but wrapped in a `.twin` CSS Module class that applies:
```css
.twin {
  filter: saturate(0.15) sepia(0.4);
  background-color: var(--foxing);
  mix-blend-mode: multiply;
}
```

`MonsterMark` overlays are rendered inside a `.markLayer` div that is `position: absolute; inset: 0; pointer-events: none` on the twin side, so they do not intercept mouse events on the iframe.

**Props:**
```typescript
interface MirrorFrameProps {
  cleanHtml: string;
  entries: BestiaryEntry[];
  selectedRuleId: string | null;
  sliderPosition: number; // 0–100
  onSliderChange: (position: number) => void;
}
```

---

### `src/ui/CrackSlider.tsx`

Implements the WAI-ARIA slider pattern (APG 1.2).

**ARIA attributes on the thumb element:**
```html
<div
  role="slider"
  aria-valuemin="0"
  aria-valuemax="100"
  aria-valuenow={position}
  aria-label="Mirror reveal"
  tabIndex={0}
  style={{ left: `${position}%` }}
/>
```

**Keyboard handling** (all within the same `onKeyDown` handler):

| Key | Action |
|-----|--------|
| ArrowRight | `Math.min(position + 1, 100)` |
| ArrowLeft | `Math.max(position - 1, 0)` |
| Home | `0` |
| End | `100` |

State update is called synchronously in the event handler; React batches the re-render so `aria-valuenow` is updated within the same cycle.

**Pointer handling:** `onPointerDown` → `setPointerCapture` → `onPointerMove` computes `x / containerWidth * 100` clamped to [0, 100] → `onPointerUp` releases capture.

**CSS crack visual:**
```css
.thumb {
  width: 2px;
  height: 100%;
  background: linear-gradient(
    to bottom,
    var(--foxing) 0%,
    var(--ink) 40%,
    var(--foxing) 70%,
    transparent 100%
  );
  /* jagged edge via clip-path polygon for the crack illusion */
  clip-path: polygon(
    0% 0%, 60% 10%, 40% 25%, 55% 40%, 45% 55%, 60% 70%, 50% 85%, 0% 100%,
    100% 100%, 60% 85%, 50% 70%, 65% 55%, 45% 40%, 60% 25%, 40% 10%, 100% 0%
  );
}
```

---

### `src/ui/MonsterMark.tsx`

Positions a named monster mark at the bounding box of a failing element on the twin side.

**Positioning strategy:** The twin `<iframe>` document is cross-origin to the parent (same-origin sandbox), so `contentDocument` is accessible. After the iframe's `load` event fires, the mark layer iterates over each `BestiaryEntry`'s `selectors` array, calls `iframeDoc.querySelector(selector)` for the first matching selector, and calls `.getBoundingClientRect()`. Positions are stored as percentages of the iframe's total scrollHeight/scrollWidth so they remain stable if the frame is resized.

```typescript
interface MonsterMarkProps {
  entry: BestiaryEntry;
  iframeRef: React.RefObject<HTMLIFrameElement>;
  isHighlighted: boolean;
}
```

Each mark renders as:
```html
<div
  class="mark [highlighted]"
  style="position: absolute; left: Xpx; top: Ypx; width: Wpx; height: Hpx;"
  aria-label="{monsterName} — {earId}"
  role="img"
/>
```

The mark is a small foxing-coloured frame outline (`border: 2px solid var(--foxing)`) with a label badge (`var(--tarnish)` background, `var(--quicksilver)` text) in the top-left corner. When highlighted, `border-color` shifts to `var(--oxblood)`.

**`prefers-reduced-motion`:** The mark's entrance animation (a brief opacity fade) is wrapped in `@media (prefers-reduced-motion: no-preference)`. When reduced motion is preferred, marks appear instantly.

---

### `src/ui/BestiaryRail.tsx`

```typescript
interface BestiaryRailProps {
  entries: BestiaryEntry[];
  selectedRuleId: string | null;
  onSelect: (ruleId: string) => void;
}
```

Groups entries by `ruleId` (preserving the sorted order from `mapViolations`). Renders one `<button>` card per distinct rule.

**Entry card content:**
```
The Fading                     [rule badge: color-contrast]
Low-contrast text is invisible to many readers.
WCAG 1.4.3 · 3 elements · DG-color-contrast-1
```

The plain-language description is a static lookup table in `BestiaryRail` keyed by `ruleId`:
```typescript
const BARRIER_DESCRIPTIONS: Record<string, string> = {
  'color-contrast': 'Low-contrast text is invisible to many readers.',
  'image-alt':      'Images without alternative text are silent to screen readers.',
  'label':          'Unlabelled inputs leave screen-reader users without context.',
  'link-name':      'Links without names give no destination to navigate to.',
  'button-name':    'Buttons without names leave screen-reader users without an action.',
  'html-has-lang':  'Missing page language prevents correct speech synthesis.',
};
// Fallback for The Wraith:
const DEFAULT_DESCRIPTION = 'This barrier blocks access for some users.';
```

**Keyboard navigation:** Each card is a `<button>` element (inherently focusable, activatable with Enter and Space). No custom `tabIndex` or `role` needed.

**Selection state:** When `ruleId === selectedRuleId`, the card receives class `.selected` and `aria-pressed="true"`. On selection, the parent (`App.tsx`) both sets `selectedRuleId` and calls `mirrorRef.current?.focus()` to move keyboard focus into the mirror area.

---

### `src/ui/InputControls.tsx`

Manages user input. Its internal state is a simple union:

```typescript
type InputState =
  | { phase: 'empty' }
  | { phase: 'ready'; source: 'paste'; html: string }
  | { phase: 'ready'; source: 'demo'; demoName: DemoName }
  | { phase: 'loading' }
  | { phase: 'error'; message: string };
```

The `"Reveal the twin"` button is `disabled` when `phase === 'empty'`. While `phase === 'loading'`, the button shows a spinner (CSS animation) and `aria-busy="true"` on the containing form; all other controls remain interactive (`pointer-events: auto`).

**Accessible names (R9.8):**
```html
<label for="paste-input">Paste your page's HTML</label>
<textarea id="paste-input" ... />

<label for="demo-picker">Or pick a demo page</label>
<select id="demo-picker" ...>
  <option value="">— choose —</option>
  <option value="bakery">Foxglove Bakery</option>
  <option value="newsletter">Fernwood Newsletter</option>
  <option value="events">Saltmarsh Events</option>
</select>
```

Both `computeAccessibleName()` calls (dom-accessibility-api) must return non-empty strings.

---

### `src/ui/StatusLine.tsx` and `src/ui/HonestyNote.tsx`

```typescript
interface StatusLineProps { entryCount: number }
```

Renders: `"${entryCount} barrier${entryCount !== 1 ? 's' : ''} hold this page. Bind them with Kiro."` — but when `entryCount === 0`, renders `"No detectable barriers of these kinds found."` (never "accessible" or "compliant").

`HonestyNote` is a pure component with no props. It always renders:
```html
<p class={styles.note}>
  Automated checks find only some barriers. A clean mirror is not a certificate.
</p>
```

It is conditionally rendered by `App.tsx` only when `AppState.phase === 'audited'`. It is never `display: none` or hidden by any CSS property while mounted; visibility is controlled solely by conditional rendering in JSX.

---

## Data Models

### `AppState`

Lives in `App.tsx` as a `useState` value. No external state library.

```typescript
type DemoName = 'bakery' | 'newsletter' | 'events';

type AppState =
  | { phase: 'idle' }
  | { phase: 'loading'; source: 'paste' | DemoName }
  | { phase: 'audited';
      cleanHtml: string;
      entries: BestiaryEntry[];
      selectedRuleId: string | null;
      sliderPosition: number; }
  | { phase: 'error'; message: string };
```

State transitions:
```
idle → loading   (user clicks "Reveal the twin")
loading → audited (audit + map complete)
loading → error  (audit rejects)
audited → loading (user triggers new audit)
error → idle     (user modifies input)
```

### `AuditResult` (from `src/core/audit.ts`)

Declared in core and re-exported for UI use:
```typescript
export interface AuditResult {
  id: string;
  impact: string;
  description: string;
  nodes: Array<{ target: string[]; html: string }>;
}
```

### `BestiaryEntry` (from `src/core/bestiary.ts`)

```typescript
export interface BestiaryEntry {
  monsterName: string;
  ruleId: string;
  wcagSC: string;
  impact: string;
  selectors: string[];
  elementCount: number;
  earId: string;
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Sanitizer idempotence

*For any* string `html`, calling `sanitize` twice must produce the same result as calling it once: `sanitize(sanitize(html)) === sanitize(html)`.

**Validates: Requirements 3.4**

---

### Property 2: Sanitizer removes scripts

*For any* string `html`, the output of `sanitize(html)` must not contain the substring `<script` (case-insensitive).

**Validates: Requirements 3.5**

---

### Property 3: Sanitizer removes event-handler attributes

*For any* string `html`, the output of `sanitize(html)` must not contain any attribute matching the pattern `/\s+on\w+=/i`.

**Validates: Requirements 3.6**

---

### Property 4: Audit determinism

*For any* `Document`, calling `audit(doc)` twice in sequence must return arrays with identical `id`, `impact`, and `node.target` values in the same order, and the document's `outerHTML` must be unchanged after each call.

**Validates: Requirements 4.5, 4.6**

---

### Property 5: AuditResult shape completeness

*For any* `Document` passed to `audit`, every element of the returned array must have a non-empty `id` string, a non-empty `impact` string, a non-empty `description` string, and a `nodes` array where each node has a `target` (string array) and `html` (string).

**Validates: Requirements 4.3**

---

### Property 6: Bestiary determinism and ID uniqueness

*For any* `AuditResult[]`, calling `mapViolations` twice must return outputs whose `JSON.stringify` representations are byte-identical, and no two entries in the output may share the same `earId`.

**Validates: Requirements 5.5, 5.6**

---

### Property 7: BestiaryEntry shape completeness

*For any* `AuditResult[]`, every element of the array returned by `mapViolations` must have all required fields: `monsterName` (non-empty string), `ruleId` (non-empty string), `wcagSC` (non-empty string), `impact` (string), `selectors` (array), `elementCount` (non-negative integer), and `earId` matching `/^DG-.+-\d+$/`.

**Validates: Requirements 5.2**

---

### Property 8: Unknown rule IDs map to The Wraith

*For any* `AuditResult` whose `id` is not one of the six named rule IDs, `mapViolations` must assign `monsterName === "The Wraith"`.

**Validates: Requirements 5.3**

---

### Property 9: EARS ID sort order

*For any* `AuditResult[]`, the `earId` values in the output of `mapViolations` must follow lexicographic `ruleId` order, with numeric suffixes counting up from 1 within each `ruleId` group and no gaps.

**Validates: Requirements 5.4**

---

### Property 10: Monster mark count matches entry count

*For any* `BestiaryEntry[]` passed to `MirrorFrame`, the number of `.mark` elements rendered in the DOM must equal the total number of entries in the array.

**Validates: Requirements 6.10**

---

### Property 11: Bestiary rail entry count matches distinct rule IDs

*For any* `BestiaryEntry[]` passed to `BestiaryRail`, the number of rendered rail entry buttons must equal the number of distinct `ruleId` values in the array.

**Validates: Requirements 7.1**

---

### Property 12: Rail entry contains all required display fields

*For any* `BestiaryEntry`, the rendered rail card must contain the entry's `monsterName`, `ruleId`, `wcagSC`, `elementCount` (as a number), and `earId` as visible text.

**Validates: Requirements 7.2**

---

### Property 13: Status line format

*For any* non-negative integer N (count of `BestiaryEntry` objects in the audited state), the `StatusLine` must render text matching `"${N} barrier(s) hold this page. Bind them with Kiro."` (singular "barrier" when N = 1). When N = 0, the text must contain neither "accessible" nor "compliant".

**Validates: Requirements 8.1, 8.5**

---

### Property 14: Reveal button disabled when both inputs empty

*For any* render of `InputControls` where the textarea value is empty and the demo picker has no selection, the "Reveal the twin" button element must have the `disabled` attribute set.

**Validates: Requirements 9.4**

---

## Error Handling

All errors are surfaced to the user with a next-step message. No silent catches anywhere in the codebase.

| Failure point | What happens | Message shape |
|---|---|---|
| `audit` rejects (axe throws) | `AppState → { phase: 'error', message }` | `"Audit failed: <reason>. Check that the document is fully loaded before calling audit()."` |
| Iframe `load` times out | Same error transition | `"The page took too long to load in the mirror. Try a smaller HTML document."` |
| `querySelector` returns null in `MonsterMark` | Mark is skipped silently; a `console.warn` is emitted with the earId and selector | Not surfaced to the user (non-blocking) |
| DOMPurify unavailable (hypothetical) | `sanitize` returns `''`; audit will produce zero violations | The user sees an empty mirror with 0 barriers; the honesty note is visible |

The `InputControls` error state renders:
```html
<div role="alert" class={styles.error}>
  <p>{message}</p>
  <p>Edit your HTML or pick a different demo page and try again.</p>
</div>
```

`role="alert"` ensures screen readers announce the error immediately.

---

## Demo Pages

All three pages are fictional, original content. No third-party brands, logos, or trademarks.

### `demo/pages/bakery.html` — Foxglove Bakery

A landing page for a fictional bakery. Realistic barriers embedded naturally:

| Barrier type | How it appears naturally |
|---|---|
| `color-contrast` | Light beige text on a cream-white section heading |
| `image-alt` | A product photo `<img src="loaf.jpg">` with no `alt` |
| `label` | An email field in a "join our mailing list" footer form with no `<label>` |
| `link-name` | An Instagram-style icon link `<a href="…"><svg>…</svg></a>` with no text or `aria-label` |
| `button-name` | A `<button>` with only a decorative SVG basket icon and no text |
| `html-has-lang` | The `<html>` element has no `lang` attribute |

### `demo/pages/newsletter.html` — Fernwood Newsletter

A newsletter sign-up page for a fictional community publication. Barriers:

| Barrier type | How it appears naturally |
|---|---|
| `color-contrast` | Light grey subheading on white |
| `image-alt` | A banner `<img>` for the publication masthead |
| `label` | First-name and last-name fields without labels |
| `link-name` | Footer links containing only arrow characters |
| `button-name` | Subscribe button that contains only `→` |

This page has the `lang` attribute (`<html lang="en">`), so it does not trigger `html-has-lang`.

### `demo/pages/events.html` — Saltmarsh Events

A small events listing page. Barriers:

| Barrier type | How it appears naturally |
|---|---|
| `color-contrast` | Date text in a low-contrast accent colour on the card background |
| `image-alt` | Venue thumbnail photos without `alt` |
| `label` | A search input without a visible label |
| `link-name` | "Read more" links with no context (empty `<a href="…"></a>`) |
| `button-name` | A filter toggle `<button>` containing only an SVG funnel icon |

This page has `<html lang="en">` — it does not trigger `html-has-lang`.

Each page exceeds the R2.7 threshold of four distinct axe rule violations.

---

## Safe Render Pipeline

Step-by-step sequence from user action to rendered iframe:

```
1. User pastes HTML into <textarea> or selects a Demo_Page from the picker.

2. User clicks "Reveal the twin".
   → App sets AppState { phase: 'loading' }.

3. InputControls calls:
     const clean = sanitize(rawHtml);
   where rawHtml is either the textarea value or the loaded demo page string.

4. The clean string is passed to:
     const results = await audit(iframeDoc);
   where iframeDoc is the contentDocument of a hidden <SafeFrame> that has
   already received clean via srcdoc assignment and fired its `load` event.

   ORDERING DETAIL: srcdoc is set, then we await the iframe `load` event,
   then we pass contentDocument to audit(). The string never touches audit()
   directly — only the resulting Document does.

5. results is passed to:
     const entries = mapViolations(results);

6. App sets AppState {
     phase: 'audited', cleanHtml: clean, entries, selectedRuleId: null, sliderPosition: 50
   }.

7. MirrorFrame renders:
   - Living side: <SafeFrame html={clean} /> (clear glass)
   - Twin side:   <SafeFrame html={clean} /> + .twin CSS class (desaturated, foxed)
   - MonsterMark overlays positioned against the twin iframe's contentDocument

8. The reveal animation plays: the CrackSlider animates from 0 to 50 over 600ms.
   Under prefers-reduced-motion, it crossfades from 0% to 50% opacity instead.
```

**Why `allow-same-origin` is kept:** The audit function needs to call `axe.run(iframeDoc)` where `iframeDoc` is the iframe's `contentDocument`. Without `allow-same-origin`, the iframe is fully opaque and `contentDocument` returns `null`. The `allow-same-origin` permission restores DOM access for same-origin iframes (which `srcdoc` iframes are), enabling the audit. Crucially, `allow-scripts` is not needed for DOM access and is permanently absent.

**Why `allow-scripts` is never added:** Scripts in the sanitized HTML have already been removed by DOMPurify. Even if a script element somehow survived sanitization, the iframe sandbox without `allow-scripts` would prevent it from executing. The two layers are independent and complementary.

---

## State Management

All state lives in `App.tsx` as a single `useState<AppState>`. No context, no external library. The state type (defined in `src/types.ts`) is the single source of truth.

```typescript
// src/types.ts
export type DemoName = 'bakery' | 'newsletter' | 'events';

export type AppState =
  | { phase: 'idle' }
  | { phase: 'loading'; source: 'paste' | DemoName }
  | { phase: 'audited';
      cleanHtml: string;
      entries: BestiaryEntry[];
      selectedRuleId: string | null;
      sliderPosition: number; }
  | { phase: 'error'; message: string };
```

`App.tsx` passes derived values down as props. No prop drilling beyond two levels; the component tree is shallow enough that this is not a problem for this feature scope.

The `sliderPosition` and `selectedRuleId` are part of the audited phase because they are only meaningful when a page has been audited. Resetting to `idle` or `error` automatically discards stale slider/selection state.

---

## CSS and Design Token Approach

### `src/ui/tokens.css`

```css
:root {
  /* Palette */
  --silver:      #DDE3E6;
  --ink:         #1E2430;
  --tarnish:     #241A17;
  --foxing:      #A8864F;
  --oxblood:     #7A2630;
  --quicksilver: #F4F7F8;

  /* Typography */
  --font-ui:        'Atkinson Hyperlegible', system-ui, sans-serif;
  --font-bestiary:  'IM Fell English', Georgia, serif;
  --font-size-base: 17px;
  --line-height:    1.55;
  --measure:        72ch;
  --scale:          1.25;

  /* Spacing */
  --space-xs: 0.25rem;
  --space-s:  0.5rem;
  --space-m:  1rem;
  --space-l:  1.5rem;
  --space-xl: 2.5rem;

  /* Mirror */
  --arch-radius: 50%;
  --crack-width: 2px;
}
```

### Font loading

Atkinson Hyperlegible and IM Fell English are loaded from Google Fonts in `index.html` using `<link rel="preconnect">` and `<link rel="stylesheet">`. The fallback stack (`system-ui, sans-serif` and `Georgia, serif`) ensures readable text before fonts load.

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&family=IM+Fell+English:ital@0;1&display=swap" rel="stylesheet">
```

If self-hosting is required (zero runtime network calls constraint), the font files are downloaded and placed in `public/fonts/`, and `tokens.css` uses `@font-face` declarations pointing to those paths. The build is static and Vite copies the `public/` directory verbatim — no network call at visitor runtime.

> **Note:** The zero-network-call constraint in `tech.md` applies to app logic (no API calls). Google Fonts is a CDN resource loaded once by the browser. If the project interpretation is strict (truly zero external requests), use self-hosted fonts. The tasks document should specify this choice.

### CSS Modules

Each component has a co-located `.module.css` file. Tokens are imported via `@import '../tokens.css'` at the top of each module (or via the cascade if `tokens.css` is imported in `main.tsx`). The `tokens.css` custom properties are referenced as `var(--foxing)` etc. TypeScript gets type safety from `vite-env.d.ts` (which covers CSS Module `import styles from '...'` patterns).

### `prefers-reduced-motion`

The reveal animation (crack running across the glass) is defined in a standard `@keyframes` block and applied only when motion is not reduced:

```css
@media (prefers-reduced-motion: no-preference) {
  .crackReveal {
    animation: crackSlide 600ms ease-out forwards;
  }
}

@media (prefers-reduced-motion: reduce) {
  .crackReveal {
    transition: opacity 300ms ease;
  }
}
```

The same pattern applies to monster mark entrances.

---

## Testing Strategy

### Vitest + fast-check (unit and property tests)

Property tests use `fast-check` (`fc`) with a minimum of 100 runs per property (the `fc.assert` default is 100). Each property test carries a comment referencing its design property.

**File locations and generator notes:**

| File | What it tests | Generator notes |
|---|---|---|
| `src/core/sanitize.test.ts` | Properties 1, 2, 3 | `fc.string()`, `fc.hexaString()` for arbitrary input; a custom `fc.oneof(fc.constant('<script>alert(1)</script>'), fc.string())` for injection attempts |
| `src/core/audit.test.ts` | Properties 4, 5 | Custom `jsdomDocument` arbitrary: `fc.record({ lang: fc.option(fc.string()), bodyHtml: fc.string() })` → build a fresh jsdom Document |
| `src/core/bestiary.test.ts` | Properties 6, 7, 8, 9 | `fc.array(auditResultArb)` where `auditResultArb` is `fc.record({ id: fc.string(), impact: fc.string(), description: fc.string(), nodes: fc.array(nodeArb) })` |
| `src/ui/MirrorFrame.test.tsx` | Property 10 | `fc.array(bestiaryEntryArb, { minLength: 0, maxLength: 20 })` |
| `src/ui/BestiaryRail.test.tsx` | Properties 11, 12 | `fc.array(bestiaryEntryArb)` |
| `src/ui/StatusLine.test.tsx` | Property 13 | `fc.integer({ min: 0, max: 500 })` |
| `src/ui/InputControls.test.tsx` | Property 14 | `fc.constant({ textarea: '', picker: null })` (also example tests for all other states) |

**Example and integration tests** (also in Vitest):

| File | What it covers |
|---|---|
| `src/core/audit.test.ts` | R4.1 (type contract), R4.2 (env detection), R4.4 (error rejection) |
| `src/core/bestiary.test.ts` | R5.3 known rule mappings (6 examples), R5.1 type contract |
| `src/ui/CrackSlider.test.tsx` | R6.3 ARIA attrs, R6.4–6.8 keyboard events |
| `src/ui/BestiaryRail.test.tsx` | R7.3 highlight on select, R7.4 focus move, R7.5 keyboard activation |
| `src/ui/InputControls.test.tsx` | R9.1 accessible name, R9.2 picker options, R9.3 button label, R9.5–9.7 state phases |
| `src/ui/HonestyNote.test.tsx` | R8.2–8.4 visibility and text |
| `demo/pages/*.test.ts` | R2.3 (excluding `color-contrast`), R2.4, R2.7 (excluding `color-contrast`) — load each demo page into jsdom, run Auditor, assert **at least four distinct axe rule violations, excluding `color-contrast`** (jsdom has no layout engine; axe's `color-contrast` rule returns `incomplete`, not `violation`, under jsdom and must not be counted) |

**jsdom configuration for audit tests:**

```typescript
// vitest.config.ts
export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
});

// src/test-setup.ts
import { JSDOM } from 'jsdom';
import axe from 'axe-core';

// axe-core runs against whatever document/window is in scope.
// Under Vitest + jsdom environment, axe receives the jsdom window via:
axe.configure({ allowedOrigins: ['<unsafe_all_origins>'] });
```

### Four Playwright smoke tests

Located in `e2e/`:

| File | Verifies |
|---|---|
| `e2e/smoke-load.spec.ts` | App loads at `localhost:5173`, the main heading is visible, the textarea and picker are present with accessible names (via `page.accessibility.snapshot()`) |
| `e2e/smoke-demo-audit.spec.ts` | Selecting "Foxglove Bakery" from the picker and clicking "Reveal the twin" results in at least one monster mark appearing in the DOM within 10 seconds |
| `e2e/smoke-honesty.spec.ts` | After any audit completes, the honesty note is visible in the DOM and its text matches the required string exactly |
| `e2e/smoke-contrast.spec.ts` | Each demo page, when audited in a real browser, produces at least one `color-contrast` violation (verifies R2.3 and R2.7 for `color-contrast`, which is not evaluable under jsdom) |

---

## CI/CD

### GitHub Actions workflow: `.github/workflows/ci.yml`

```yaml
name: CI
on:
  push:
    branches: ['**']
  pull_request:
    branches: ['**']

jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm run lint
      - run: npm test -- --run
      - run: npm run build
```

**Step ordering:** lint → test → build. Each step runs only if the previous succeeded (`&&`-semantics of sequential GitHub Actions steps — a non-zero exit code stops the job and marks it failed).

**Caching:** `actions/setup-node` with `cache: 'npm'` caches the `~/.npm` directory keyed on `package-lock.json`. This avoids re-downloading packages on cache hits.

**Playwright is not in CI by default** (it requires a browser installation step and is slow). Smoke tests are run manually or in a separate `e2e` job triggered only on `main` pushes:

```yaml
  e2e:
    needs: ci
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm' }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run build
      - run: npx serve dist & npx wait-on http://localhost:3000
      - run: npm run test:e2e
```

---

## File Map

Every file this spec will cause to be created:

| Path | Purpose |
|---|---|
| `package.json` | npm workspace root with all dependencies and scripts |
| `vite.config.ts` | Vite + React plugin; test config alias |
| `tsconfig.json` | TypeScript strict config (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) |
| `tsconfig.node.json` | TypeScript config for Vite config file itself |
| `eslint.config.js` | Flat ESLint config using `typescript-eslint` strict preset |
| `playwright.config.ts` | Playwright config pointing to `e2e/` smoke tests |
| `.github/workflows/ci.yml` | GitHub Actions CI pipeline |
| `index.html` | Vite entry HTML; Google Fonts link tags |
| `receipts.json` | Empty object `{}` — placeholder for verified numbers |
| `LICENSE` | MIT licence |
| `src/main.tsx` | React 18 `createRoot` entry point |
| `src/App.tsx` | Root component; `AppState` state; orchestrates all child components |
| `src/types.ts` | Shared types: `AppState`, `DemoName` |
| `src/vite-env.d.ts` | Vite client type reference |
| `src/test-setup.ts` | Vitest global setup: axe-core jsdom configuration |
| `src/core/sanitize.ts` | `sanitize(html: string): string` — DOMPurify wrapper |
| `src/core/audit.ts` | `audit(doc: Document): Promise<AuditResult[]>` |
| `src/core/bestiary.ts` | `mapViolations(results: AuditResult[]): BestiaryEntry[]`; `MONSTER_MAP` |
| `src/core/sanitize.test.ts` | Property tests 1–3 (fast-check) |
| `src/core/audit.test.ts` | Property tests 4–5; example tests for error/env |
| `src/core/bestiary.test.ts` | Property tests 6–9; example tests for known rules |
| `src/ui/tokens.css` | CSS custom properties (palette, type scale, spacing, mirror vars) |
| `src/ui/MirrorFrame.tsx` | Arched frame, living/twin sides, monster mark layer |
| `src/ui/MirrorFrame.module.css` | Arch shape, twin filter, mark layer positioning |
| `src/ui/MirrorFrame.test.tsx` | Property test 10 |
| `src/ui/CrackSlider.tsx` | ARIA slider, keyboard + pointer handling, crack CSS |
| `src/ui/CrackSlider.module.css` | Crack visual (clip-path polygon) |
| `src/ui/CrackSlider.test.tsx` | ARIA attribute tests; keyboard event tests |
| `src/ui/SafeFrame.tsx` | `<iframe sandbox="allow-same-origin" srcdoc=…>` |
| `src/ui/SafeFrame.test.tsx` | Sandbox attribute assertion |
| `src/ui/MonsterMark.tsx` | Overlay positioned at failing element's bounding box |
| `src/ui/MonsterMark.module.css` | Foxing-coloured outline, label badge, highlight state |
| `src/ui/BestiaryRail.tsx` | Rail list; groups by ruleId; button cards with descriptions |
| `src/ui/BestiaryRail.module.css` | Rail layout, card styles, selected state |
| `src/ui/BestiaryRail.test.tsx` | Property tests 11–12; selection/focus/keyboard examples |
| `src/ui/InputControls.tsx` | Textarea, demo picker, trigger button, state machine |
| `src/ui/InputControls.module.css` | Input layout, loading/error/empty states |
| `src/ui/InputControls.test.tsx` | Property test 14; accessible name tests; phase state tests |
| `src/ui/StatusLine.tsx` | Barrier count line |
| `src/ui/StatusLine.module.css` | Underline typography |
| `src/ui/StatusLine.test.tsx` | Property test 13 |
| `src/ui/HonestyNote.tsx` | Fixed disclaimer |
| `src/ui/HonestyNote.module.css` | Small print styling |
| `src/ui/HonestyNote.test.tsx` | Visibility and exact-text assertions |
| `demo/pages/bakery.html` | Foxglove Bakery demo page (6 barrier types) |
| `demo/pages/newsletter.html` | Fernwood Newsletter demo page (5 barrier types) |
| `demo/pages/events.html` | Saltmarsh Events demo page (5 barrier types) |
| `demo/pages/bakery.test.ts` | Loads bakery.html into jsdom, asserts ≥4 violations excluding `color-contrast` |
| `demo/pages/newsletter.test.ts` | Same for newsletter |
| `demo/pages/events.test.ts` | Same for events |
| `e2e/smoke-load.spec.ts` | Playwright: app loads, controls visible, accessible names |
| `e2e/smoke-demo-audit.spec.ts` | Playwright: demo audit produces at least one monster mark |
| `e2e/smoke-honesty.spec.ts` | Playwright: honesty note present and correct after audit |
| `e2e/smoke-contrast.spec.ts` | Playwright: each demo page has at least one color-contrast violation in a real browser |
| `packages/ward/.gitkeep` | Placeholder — ward CLI is out of scope for this spec |
| `power/.gitkeep` | Placeholder — Kiro Power is out of scope for this spec |
