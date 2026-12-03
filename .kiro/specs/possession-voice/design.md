# Design Document: possession-voice

## Overview

Possession turns the existing mirror into something you can *hear*. A pure function (`a11yWalk`) walks a Document in reading order and returns an ordered list of `Utterance` records — the same shape whether the source is the living iframe or the twin iframe, jsdom in a test, or a detached document. A new `VoicePlayer` controller drives `window.speechSynthesis` (or a deterministic timer when speech is unavailable) through that list, updates a visible `Caption_Line`, and paints a `Spoken_Highlight` directly onto the Twin's `contentDocument`.

Two things decided during requirements became design questions; both are resolved here:

**(a) Highlighting a sandboxed, `aria-hidden` iframe.** The Twin iframe already has `sandbox="allow-same-origin"` (no `allow-scripts`) and its wrapper `<div className={styles.twinLayer}>` carries `aria-hidden="true"` (`MirrorFrame.tsx`). `haunt.ts` already proves the pattern this feature reuses: parent-page code reaches into the twin's `contentDocument` — same-origin because `srcDoc` content with no explicit origin inherits the parent's — and mutates its DOM and a `<style>` tag directly, with no code ever executing inside the iframe. `VoicePlayer` does the same: it calls `twinDoc.querySelector(selector)`, toggles a `data-dg-spoken` attribute, and injects one `<style id="dg-spoken-style">` rule (parallel to `haunt.ts`'s `dg-haunt` style), the same way `MonsterMark`/`haunt` already paint over the Twin. No new sandbox permissions, no postMessage, no script injection — it is a DOM read/write the parent already trusts.

**(b) Do violation selectors from the audited (living) document resolve in the Twin?** Both iframes are rendered from the exact same `cleanHtml` string (`MirrorFrame.tsx` passes `html={cleanHtml}` to both `SafeFrame`s) and neither is ever mutated by anything upstream of `haunt`/`MonsterMark` — `sanitize` → `audit` → `mapViolations` all run against the living document and never touch it. I confirmed empirically (ad hoc audit of all three bundled demo pages) that every `BestiaryEntry`'s last axe `target` selector (`entry.selectors.at(-1)`) resolves to exactly one element in a second, independently parsed copy of the same `cleanHtml` for all three demo pages (16/16, 6/6, 12/12 selectors resolved; zero multi-target violations). This is exactly the assumption `MonsterMark.measureEntries` and `haunt` already make for the Twin. `a11yWalk` therefore reuses `entry.selectors.at(-1)` unchanged to attach `earId`/`selector` to utterances, and `VoicePlayer` reuses the same selector string to highlight — no new selector logic, no re-auditing of the Twin.

One more empirical finding shapes the core module's API: `dom-accessibility-api`'s `computeAccessibleName` throws `TypeError: no window available` on an element whose document has no `defaultView` (e.g. a bare `DOMParser().parseFromString` result). Every real call site has a view — the Twin's `contentDocument` (always has `defaultView` while mounted) and jsdom's own `document` (used by existing tests via `document.implementation.createHTMLDocument`, see `audit.test.ts`) — so this is not a constraint `a11yWalk` must work around, only a documented precondition: callers pass a Document that is attached to a window.

## Architecture

```mermaid
flowchart LR
    subgraph Core ["src/core (pure, no DOM globals beyond the passed Document)"]
        AW[a11yWalk.ts] -->|Utterance[]| VP
        TF[timerFallback.ts] --> VP
    end
    subgraph UI ["src/ui"]
        MF[MirrorFrame.tsx] -->|twin contentDocument| VP[VoicePlayer.tsx]
        VP -->|data-dg-spoken attr + style tag| TWIN[(Twin contentDocument)]
        VP --> CAP[Caption_Line]
        VP --> CTRL[Playback controls]
        VP --> NOTE[Approximation_Label + fallback note]
    end
    H[haunt.ts] --> TWIN
    MM[MonsterMark.tsx] --> TWIN
```

`a11yWalk` sits beside `audit.ts` and `bestiary.ts` in `src/core`: pure, synchronous, no `Date.now`/`Math.random`, takes a `Document` plus data and returns data. `VoicePlayer` is a new UI component owned by `MirrorFrame`'s parent (`App.tsx`), the same level that already owns `sliderPosition` and `selectedRuleId`, because R7.10 requires the player to move `sliderPosition`.

### Data flow

1. `App.tsx` renders `VoicePlayer` next to `MirrorFrame` while `state.phase === 'audited'`, passing `state.entries` and a ref to the Twin's iframe (via a new `onTwinReady` callback from `MirrorFrame`, mirroring the existing `onLivingReady`).
2. On "Hear it", `VoicePlayer` reads `twinIframe.contentDocument`, calls `a11yWalk(doc, entries, mode)`, and begins playback.
3. Each step speaks `Utterance.text`, shows it in `Caption_Line`, and — if `Utterance.selector` is set — applies the highlight to `twinDoc.querySelector(selector)`.
4. "Hear it healed" toggles `mode` and restarts the walk from the same `twinDoc` (R5.4).

### Why the walk re-runs against the Twin, not the Living frame

The Twin is the one the mirror already treats as "the page as some visitors meet it" (`haunt.ts` performs barriers only there). Possession narrates that same experience, so it walks the Twin's `contentDocument`. R11.3 requires reading from the existing sanitized `cleanHtml` iframe; both iframes qualify, and the Twin is the one already wired for cross-document reach-in (`haunt`, `MonsterMark`) and already carries the `data-dg-haunt` visual state the highlight should sit on top of.

## Components and Interfaces

### `src/core/a11yWalk.ts`

```ts
export type WalkMode = 'as-met' | 'healed';

export interface Utterance {
  text: string;
  role: string;
  name: string;        // accessible name, '' when absent
  earId?: string;       // DG-<rule>-<n> when this element matches a BestiaryEntry
  selector?: string;    // locates the element on the Twin; set for every DOM-backed
                         // utterance (see R7.7 resolution below) — the matching
                         // BestiaryEntry's axe selector when earId is set, otherwise
                         // a computed ancestor-indexed CSS path. Absent only for
                         // utterances with no backing element (none in this design —
                         // every utterance corresponds to exactly one element).
}

export function a11yWalk(doc: Document, entries: BestiaryEntry[], mode: WalkMode): Utterance[];
```

- Imports only `dom-accessibility-api` (`computeAccessibleName`, `getRole`) and `./bestiary.js` types. No React, no module from `src/ui` (R11.1).
- Builds a `Map<Element, BestiaryEntry>` once per call by resolving `entry.selectors.at(-1)` against `doc` (same pattern as `haunt.ts`/`measureEntries`), wrapping each `querySelector` in try/catch so an invalid or non-matching selector is skipped (R3.4) rather than thrown.
- Walks `doc.body` depth-first with a `TreeWalker`-free recursive visit (jsdom's `TreeWalker` plus `acceptNode` filtering is adequate, but a plain recursive walk avoids any filter-callback timing surprises and keeps the function trivially readable). At each element:
  - Skip the subtree if hidden from the accessibility tree: `hidden` attribute, `aria-hidden="true"`, or computed `display:none`/`visibility:hidden` from the **inline** `style` attribute only (R1.5's own wording — jsdom has no layout engine, so this cannot depend on computed stylesheet layout; matches the "parser, not renderer" constraint already in `audit.ts`'s docstring about jsdom's lack of layout).
  - If the element is a text-bearing leaf context (its own text, not inherited from a named-control's accessible name) and has non-whitespace content, emit a `text` utterance with whitespace collapsed (R1.6).
  - If the element is a heading, link, button, image, form control or landmark, compute role (`getRole`, falling back to the element's explicit `role` attribute when `getRole` returns `null`, e.g. a plain `<div role="button">`) and accessible name, then build `text` per the rules below.
  - Assign `earId`/`selector` from the selector map when the element matches (R3.1, R3.5, R3.7); leave `earId` undefined otherwise (R3.3), but always compute and set `selector` to an ancestor-indexed CSS path (e.g. `body > div:nth-child(2) > p:nth-child(1)`) for every element that produces an utterance, per the R7.7 resolution above.
- Deterministic: the function never reads `Date.now`, `Math.random`, or any global beyond `doc` (R1.3), which gives R1.8 (determinism) and R1.9 (parse round-trip) directly — same input document structure always produces the same walk, and `doc.documentElement.outerHTML` is read-only throughout (verified the same way `audit.test.ts` verifies `audit` leaves `outerHTML` unchanged).

**Text construction (R2.1–R2.10, R5.1–R5.3):**

| Case | `as-met` text | `healed` text |
|---|---|---|
| Named control | `role, name` (R2.7) | same |
| Unnamed `img` with usable `src` file name | `image, <file dot ext>` (R2.1/R2.9) | fallback chain: `title` → `placeholder` → image-file-name rule → role word (R5.2/R5.3) |
| Unnamed `img`, no usable file name | `image` (R2.2) | same fallback chain |
| `img alt=""` | no utterance (R2.6) | no utterance — healing a decorative image doesn't invent a name |
| Unnamed `a[href]` | `link` (R2.3) | fallback chain, else `link` (R5.3) |
| Unnamed `button` | `button` (R2.4) | fallback chain, else `button` (R5.3) |
| Unnamed text input/textarea | `edit text` (R2.5) | fallback chain, else `edit text` (R5.3) |

File-name extraction (R2.1/R2.9/R2.10): take the `src` attribute, reject `data:` URIs and values with no path segment (treat as "no file name", R2.10), otherwise take the last `/`-segment, replace `.` with `` ` dot ` `` and every other character outside `[A-Za-z0-9_-]` with a space (R2.9), then collapse whitespace.

`name` is always the raw accessible name (R2.8: `''` when absent) — `text` is the only field with the spoken phrasing baked in, which keeps `Caption_Line` simple (R4.5: render `text` directly).

**Markup safety (R4.1–R4.4):** `computeAccessibleName` and element `textContent` already return decoded text, never markup, because they come from the DOM text model, not from `innerHTML` string concatenation. `a11yWalk` builds every `text` value by string-concatenating already-decoded strings (`textContent`, attribute values, the literal role words below) — it never parses or re-serializes HTML, so no step reintroduces tag syntax. The attribute-derived strings used in speech (`alt`, `title`, `placeholder`, `src`) are read via `Element.getAttribute`, which likewise returns the decoded attribute value, not raw source bytes; `a11yWalk` additionally strips any `<[^>]*>`-shaped run from those values before use (R4.3) as a defense-in-depth measure in case an attribute itself contains literal `<tag>`-looking text (DOMPurify already removes real markup from attributes, but this keeps the property true unconditionally, independent of what sanitize.ts guarantees). All `text` values pass through one `collapseWhitespace(s).trim()` helper, giving R4.4 for free.

### `src/core/timerFallback.ts`

```ts
export function timerFallbackMs(wordCount: number, rate: number): number;
```

Pure arithmetic implementing R9.2's formula, clamped to the R9.8 floor:

```ts
export function timerFallbackMs(wordCount: number, rate: number): number {
  const words = Math.max(1, wordCount);
  return Math.max(1200, (60000 / (150 * rate)) * words);
}
```

Monotonicity (R9.8: non-increasing in `rate`) holds because `rate` only appears in the denominator of a positive term added through `Math.max` with a constant floor — increasing `rate` strictly decreases (or leaves at the floor) the result.

### `src/ui/VoicePlayer.tsx` (new)

Props:

```ts
interface VoicePlayerProps {
  getTwinDocument: () => Document | null; // MirrorFrame exposes the Twin's contentDocument on demand
  entries: BestiaryEntry[];
  phase: AppState['phase'];              // to satisfy R6.1/R6.2/R8.13
  reducedMotion: boolean;                 // from a matchMedia hook, for R7.5/R7.6
  onSliderFloor: (max: number) => void;   // calls back into App's sliderPosition setter, R7.10
}
```

Internal state machine: `'idle' | 'playing' | 'paused' | 'stopped'`, plus `mode: WalkMode`, `utterances: Utterance[]`, `index: number`, `rate: number`, `usingFallback: boolean`.

Responsibilities map directly to requirements:

- **Mount/compute (R6.3, R11.4):** on "Hear it", read `getTwinDocument()`; if null or `a11yWalk` throws, show a named-failure message and start nothing.
- **Zero utterances (R6.8):** show the "Nothing on this page reaches the speech voice…" message, no playback.
- **Speech engine selection (R9.1, R9.5, R9.6):** a small `selectVoice`/`speechAvailable` check run once per mount — feature-detects `window.speechSynthesis`/`SpeechSynthesisUtterance`, waits for `voiceschanged` or a 1000 ms timeout, and falls back to the timer driven by `timerFallbackMs` when no voice is found or the API is absent. Voice preference: among voices matching `document.documentElement.lang` (falling back to any voice when none match), prefer `localService === true` (R9.6); this is a local preference check only, no network call is ever made either way.
- **One utterance in flight (R6.9):** every advance calls `speechSynthesis.cancel()` before `speak()`.
- **Highlight (R7.1–R7.10):** a small `setSpokenHighlight(doc, selector | null, { reducedMotion })` helper (co-located in `VoicePlayer.tsx`, not `src/core`, since it touches the DOM and `matchMedia`) that:
  - removes the previous `data-dg-spoken` attribute before setting the new one (R7.2);
  - injects/updates one `<style id="dg-spoken-style">` in the Twin document with the outline rule, transition-limited to 200 ms unless `reducedMotion` (R7.5/R7.6), contrast-checked pair against `--tarnish`/`--silver` (R7.8) — reuses `--oxblood`/`--quicksilver` tokens already proven for contrast elsewhere in the design system, verified ≥3:1 against both backgrounds the same way `tokens.css` documents its palette;
  - scrolls the Twin's `scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' })` only when `getBoundingClientRect` reports the element outside the viewport (R7.4);
  - for R7.7 ("WHERE the current Utterance has no selector, highlight the element identified by the deterministic path selector the walk assigns"): the current `a11yWalk` contract (Data Models, above) only sets `selector` on utterances that match a `BestiaryEntry` — it has no separate "path selector" fallback for non-violating elements. Treating R7.7 literally would require `a11yWalk` to compute and attach a structural selector (e.g. nth-child path) for *every* speakable element, not just violating ones. This is a real gap between R7.7 and Requirement 1–4's interface; **flagging rather than guessing**: either (i) extend `Utterance.selector` to always be a path selector for every DOM-backed utterance (earId-carrying ones get the entry's axe selector, others get a computed path), which is a small, additive change to `a11yWalk`, or (ii) narrow R7.7/the highlight feature to earId-carrying utterances only, leaving non-violating elements unhighlighted. Option (i) is assumed for the rest of this design (every DOM-element utterance gets a non-empty `selector`, computed via ancestor-indexed CSS path when no bestiary match exists) because it is the only reading under which R7.7 and R7.1 ("while an utterance is current **and has a selector**") are both satisfiable for every spoken element — but this should be confirmed with the requirements owner before implementation.
  - when the element is clipped behind the living side, calls `onSliderFloor(35)` to move `sliderPosition` down (R7.10) — reusing the same default the app already uses on reveal (`App.tsx` sets `sliderPosition: 35` on audit).
  - never writes to `cleanHtml`/the iframe's `srcDoc` (R7.9) — only to the live, already-rendered `contentDocument`, exactly as `haunt.ts` does.
- **Controls (R8.1–R8.14):** "Pause"/"Resume"/"Stop" swap by state; Escape anywhere inside the control group triggers Stop (R8.10); after any action the activated control (or its replacement) keeps focus via a ref that both buttons share a `useRef<HTMLButtonElement>` position for for (R8.11); rate `<input type="range" list=…>` or a labelled `<select>` with the five allowed steps (0.5–2 step 0.25), defaulting to 1 (R8.7), applied to the *next* `SpeechSynthesisUtterance` only (R8.8 — mid-utterance rate changes are not retroactive, matching how `SpeechSynthesisUtterance.rate` actually behaves).
- **Teardown (R8.13, R8.14):** an effect keyed on `phase` and the identity of `cleanHtml`/`label` cancels speech and clears the highlight when leaving `audited` or when the audited page changes; the component's cleanup function does the same on unmount, plus clears any pending `timerFallback` timeout.
- **Mode toggle (R5.4, R5.5, R5.6):** a `button[aria-pressed]` labelled "Hear it healed"; flipping it stops playback, resets `index` to 0, recomputes `utterances` from the *same* `doc` reference (no re-fetch of `getTwinDocument()` mid-session unless the page changed), and shows the "illustration… needs human review" note beside it (R5.6), reusing the existing "AI-written labels need human review" ethic from product steering.
- **Approximation label (R10.1–R10.3):** rendered whenever the "Hear it" button is shown, `aria-describedby` on the control group's wrapping `<div role="group">`.
- **Fallback note (R9.3, R9.7):** `<p role="status">` shown only while `usingFallback` is true.

### `src/ui/MirrorFrame.tsx` changes

Add an `onTwinReady?: (doc: Document) => void` prop, called from the Twin `SafeFrame`'s existing `onLoad`, mirroring `onLivingReady`. `App.tsx` stores the Twin document reference the same way it already handles `onLivingReady`, and passes a `getTwinDocument` closure down to `VoicePlayer`. No existing prop or behavior of `MirrorFrame` changes; `haunt` and `MonsterMark` continue to run exactly as before, and `VoicePlayer`'s highlight attribute (`data-dg-spoken`) is a different attribute from `haunt`'s `data-dg-haunt`, so the two coexist on the same element without clobbering each other's CSS.

### `src/App.tsx` changes

- Track `twinDoc: Document | null` (set via the new `onTwinReady`), reset to `null` on every new `reveal()` (same `runId` guard pattern already used for audit).
- Render `<VoicePlayer>` beside `StatusLine`/`HonestyNote` in the verdict area while `state.phase === 'audited'`.
- Pass a `setSliderPosition` callback already present (`onSliderChange`) down to `VoicePlayer`'s `onSliderFloor` so R7.10 reuses existing state, not a parallel copy.

## Data Models

```ts
// src/core/a11yWalk.ts
export type WalkMode = 'as-met' | 'healed';

export interface Utterance {
  text: string;
  role: string;
  name: string;
  earId?: string;
  selector?: string;
}

// src/ui/VoicePlayer.tsx (not exported from src/core — UI-only state)
type PlaybackState = 'idle' | 'playing' | 'paused' | 'stopped';
```

`Utterance` is the only new shape crossing the core/UI boundary, deliberately minimal (R4 forbids markup, so it carries plain strings only) and append-only relative to anything `BestiaryEntry` already defines — `earId` and `selector` are the same strings `BestiaryEntry.earId` and `entry.selectors.at(-1)` already produce, so no new ID scheme is introduced.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Walk determinism

For all documents and walk modes, calling `a11yWalk` twice with the same (unmutated) document, entries and mode returns deeply equal Utterance arrays.

**Validates: Requirements 1.8**

### Property 2: Walk is side-effect-free

For all documents, calling `a11yWalk` leaves `doc.documentElement.outerHTML` unchanged, and produces the same Utterance sequence whether or not the document's HTML is first serialized and re-parsed.

**Validates: Requirements 1.4, 1.9**

### Property 3: Violation coverage

For all documents in which axe reports an `image-alt`, `link-name`, `button-name` or `label` violation on an element the walk speaks, the returned Utterances include one carrying that violation's `earId`.

**Validates: Requirements 3.2**

### Property 4: No invented EARS IDs

For all documents and Bestiary_Entry arrays, every `earId` present in the returned Utterances is one of the `earId` values in the input array.

**Validates: Requirements 3.6**

### Property 5: No raw markup in spoken text

For all documents, including ones whose text content or attribute values contain markup-like strings, every Utterance's `text` is free of any substring matching `<[a-zA-Z/!]` after decoding.

**Validates: Requirements 4.2**

### Property 6: Healed mode never speaks fewer things than warranted

For all documents, the number of Utterances in `healed` mode is at least the number in `as-met` mode minus the number of images with `alt=""`.

**Validates: Requirements 5.7**

### Property 7: Timer fallback duration is bounded and monotonic

For all rate values in the supported range (0.5–2) and all word counts of at least 1, `timerFallbackMs` returns at least 1200, and does not increase as `rate` increases.

**Validates: Requirements 9.8**

**Property reflection (redundancy check performed before finalizing the list above):** requirements R1.5 (hidden elements produce no utterance), R2.1 through R2.10 (text construction rules) and R3.1/R3.3/R3.5/R3.7 (earId/selector attachment) are deliberately left out of the numbered list — they are deterministic input-to-output mapping rules best pinned down with concrete unit-test fixtures (one HTML snippet per rule), the same way `audit.test.ts` uses one fixed `makeViolationDocument()` rather than a generator. The determinism and purity properties above already subsume "the walk is a pure function of its input" at the general level; adding a property per text-formatting branch would just restate the lookup table in the Components section as assertions, without covering any input variation a generator could usefully randomize over — file names and attribute presence or absence are the only meaningful axes, and those are exactly what the coverage, markup-safety and healed-mode properties above already range over. Requirements R6 through R10 describe UI/player behavior, not pure-function properties, and are covered by unit and integration tests below instead.

## Error Handling

- **`a11yWalk` throws** (malformed document, selector matching throws unexpectedly despite the try/catch): `VoicePlayer` catches at the call site, shows "Couldn't read this page for Possession. Reveal the page again." and starts no playback (R11.4). This mirrors `audit.ts`'s existing pattern of wrapping engine failures in an actionable message.
- **Selector in `BestiaryEntry` matches nothing in the Twin:** `a11yWalk` skips that entry silently (R3.4), exactly as `haunt.ts` and `MonsterMark.measureEntries` already do for the same situation — not a new failure mode, just the existing one reused.
- **Speech API present but errors mid-utterance:** `SpeechSynthesisUtterance.onerror` with an error other than `canceled`/`interrupted` stops playback and shows a message naming `event.error` (R6.10). `canceled`/`interrupted` are expected during normal `cancel()`-then-`speak()` sequencing (R6.9) and are swallowed, not surfaced.
- **No voices / no Speech API:** falls back to the timer, never throws (R9.1, R9.5) — this is normal operation, not an error path, and is surfaced with the status note (R9.3) rather than an error message.
- **Twin document unavailable when "Hear it" is pressed** (iframe not yet loaded, or page changed mid-click): treated the same as the `a11yWalk`-throws case — a clear message, no playback, no crash.

No step in this feature introduces a silent catch: every `catch` either re-throws as an actionable `Error` (mirroring `audit.ts`), or is a documented skip (selector-not-found, exactly matching existing `haunt.ts`/`MonsterMark.ts` behavior) rather than a swallowed failure.

## Testing Strategy

**Property tests** (`fast-check`, ≥100 runs each, per the project's existing `audit.test.ts` pattern):

- `src/core/a11yWalk.test.ts`
  - **Feature: possession-voice, Property 1: Walk determinism** — generate small random HTML fragments (headings, links, buttons, inputs, images, nested divs, in both `as-met`/`healed`) via a `fast-check` arbitrary that builds a DOM tree, run the walk twice, assert deep equality.
  - **Feature: possession-voice, Property 2: Walk is side-effect-free** — same generator; assert `outerHTML` unchanged before/after, and that re-parsing `outerHTML` and re-walking yields the same Utterance sequence.
  - **Feature: possession-voice, Property 3: Violation coverage** — generate documents with a random subset of `image-alt`/`link-name`/`button-name`/`label`-triggering elements, run real `audit()` + `mapViolations()` (jsdom + axe, as `audit.test.ts` already does), then `a11yWalk`, assert every violation's `earId` appears.
  - **Feature: possession-voice, Property 4: No invented EARS IDs** — same generator; assert `utterance.earId ⊆ entries.map(e => e.earId)` for every utterance.
  - **Feature: possession-voice, Property 5: No raw markup in spoken text** — generator biases attribute values and text nodes to include literal `<tag>`-looking substrings; assert no utterance `text` matches `/<[a-zA-Z/!]/`.
  - **Feature: possession-voice, Property 6: Healed mode never speaks fewer things** — generator varies named/unnamed controls and `alt=""` images; assert the count inequality in both modes.
- `src/core/timerFallback.test.ts`
  - **Feature: possession-voice, Property 7: Timer fallback duration is bounded and monotonic** — `fc.float({min: 0.5, max: 2})` × `fc.integer({min: 1, max: 500})`; assert `>= 1200` and non-increasing as rate increases (sample two rates per run, assert the ordering).

**Unit tests** (concrete fixtures, one HTML snippet per rule — the R2/R5 lookup table and R1.5/R1.6/R1.7/R3.1/R3.3/R3.4/R3.5/R3.7 specifics):

- `src/core/a11yWalk.test.ts`: one `it` per row of the text-construction table (unnamed `img` with/without usable file name, `alt=""`, unnamed `a`/`button`/`input`/`textarea`, named control, heading/landmark role detection, hidden-subtree exclusion via `hidden`/`aria-hidden`/inline `display:none`, healed-mode fallback chain order using `title` then `placeholder` then file name then role word, file-name special-character replacement including a `data:` URI and a path-less `src`).
- `src/ui/VoicePlayer.test.tsx` (Testing Library + jsdom, `speechSynthesis`/`SpeechSynthesisUtterance` stubbed the same way other UI tests stub browser APIs): "Hear it" visible only in `audited` phase (R6.1/R6.2); zero-utterance message; `aria-hidden` on the caption container; "cancel before speak" invariant via a spy counting outstanding utterances; pause/resume/stop state transitions and focus retention; Escape triggers stop; rate control bounds and default; approximation label always visible with "Hear it"; healed toggle `aria-pressed` and note text; timer-fallback note has `role="status"` and appears when `speechSynthesis` is stubbed absent; teardown on unmount and on phase change cancels speech (spy on `cancel`).
- `src/ui/VoicePlayer.highlight.test.tsx`: highlight attribute moves between elements and never leaves two set at once (R7.2); `scrollIntoView` called with `behavior: 'auto'` under a stubbed `prefers-reduced-motion: reduce` and `'smooth'` otherwise; `onSliderFloor` called when the target element's selector resolves inside a region simulated as clipped.

**Integration/smoke:** a Playwright smoke spec (the project caps these at 3 total per `tech.md`; this feature's happy path is folded into the existing `smoke-demo-audit.spec.ts` flow rather than adding a fourth) exercises "Reveal → Hear it → caption text appears → Stop", using a demo page's bundled barriers to confirm speech or the timer fallback drives at least one caption update end-to-end in a real browser, where `speechSynthesis` is genuinely available.

All new code follows the existing `npm test` / `npm run lint` / `npm run build` gates (R11.8); `a11yWalk.ts` and `timerFallback.ts` live in `src/core` and import nothing from `src/ui` or React (R11.1), verified the same way `bestiary.ts` and `audit.ts` currently do — by inspection and by ESLint's existing import rules.
