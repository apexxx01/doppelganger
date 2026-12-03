# Design Document: mirror-redesign

## Overview

Doppelgänger today is a three-column dashboard: `InputControls` on the left, an arched `MirrorFrame` in the middle, `BestiaryRail` as a static card list on the right, with `StatusLine`, `VoicePlayer`, `HonestyNote` and `BindPanel` stacked below the mirror (`src/App.tsx`). This feature turns the mirror into the whole screen: a `Top_Bar`, a full-bleed `Mirror`, and a `Dock`, with the Bestiary moving into a drawer that is open by default on wide viewports, the demo picker and paste field staying visible in the Top_Bar, and the Bind explanation moving into a modal that only the user opens. The Twin lives in `Darkness` lit by a pointer-following `Candle_Glow`; the `Seam` (today's `CrackSlider`) becomes liquid mercury; reveal plays a `Shatter`; each `BestiaryEntry` becomes a `Creature` instead of a `MonsterMark` badge; Possession (`VoicePlayer`) gets tremble/shiver/ash effects; `Atmosphere` adds motes, fog, a heartbeat and optional WebAudio sound; a one-time `Intro` sets the mood; and `Calm_Mode` turns all of it off.

None of this touches `src/core`. `audit.ts`, `bestiary.ts`, `a11yWalk.ts`, `specExport.ts` and `sanitize.ts` keep producing exactly the data they do today (`BestiaryEntry[]`, `Utterance[]`, spec bundles). This feature is additive UI plus a small number of new pure modules under `src/core` for the parts that must be deterministic and testable: Shatter geometry, the flash budget, and Calm_Mode persistence. Everything else is `src/ui` components and one shared animation driver.

The redesign ships as eight increments matching Requirements 1–8, each independently shippable behind the existing `npm test` / `npm run lint` / `npm run build` / Playwright gates (Requirement 13). Cross-cutting concerns — Calm mode, accessibility, performance, release — are designed once, up front, and then threaded through every increment rather than bolted on at the end.

**Open choices from requirements.md, resolved here:**

1. **Existing e2e locators across the dialog/drawer move.** Nothing opens automatically. No dialog or drawer is opened by an audit completing, by a reveal, or by any other event except a user action (or, for the Bestiary_Drawer only, the viewport-width default). The five existing specs (`smoke-load`, `smoke-demo-audit`, `smoke-contrast`, `smoke-honesty`, `bind`) stay unchanged (R13.4, R13.5). Playwright runs at its default 1280x720 viewport against the production build, and every locator uses strict mode (it fails if more than one element matches). The contract each locator needs:

| Spec | Locator | Where it lives after the redesign | Why it is visible and unique |
|---|---|---|---|
| smoke-load | `getByLabel("Or paste your page's HTML")` visible | Paste_Field, a one-row textarea in the Top_Bar | Always rendered, no dialog. The label text exists once in the DOM. |
| smoke-load, smoke-demo-audit, smoke-contrast | `getByLabel('Pick a demo page')` | Top_Bar `<select>` | Unchanged. |
| all reveal specs | `getByRole('button', {name:'Reveal the twin'})` | Top_Bar | Exactly one such button. |
| smoke-demo-audit, smoke-contrast | `getByRole('button', {name:/The Blind Eye/})`, `/The Fading/` | Bestiary_Row buttons in the Bestiary_Drawer | Drawer is open by default at 900px or wider (R1.6). Each row has one button whose name contains the Monster name. Row expansion and selection share that one button, so no second button carries the name (R1.9, R1.10). Creatures keep the existing `role="img"` Mark semantics and are not buttons. |
| smoke-demo-audit | `getByRole('status').filter({hasText:/barriers? holds? this page/})` | Dock `StatusLine` | One status element has that text. The download confirmation uses different text. |
| smoke-demo-audit | Possession group, "Hear it", "Stop", `caption-line` | Dock and Mirror | Unchanged names. |
| smoke-demo-audit | `getByRole('slider', {name:'Mirror reveal'})` | Mirror (Seam) | Unchanged. |
| smoke-honesty, smoke-demo-audit | exact and substring Honesty_Note text | Dock `HonestyNote` | The text appears once. The Bind_Dialog does not repeat it. |
| bind | `getByRole('button', {name:/Download Kiro spec/})` after reveal | Dock_Download_Button | See "Download button exclusivity" under Dock. At most one match at any time. |

Below 900px the Bestiary_Drawer starts closed and its rows are out of the accessibility tree. No existing spec runs at that width. This is a deliberate limit of the "no auto-open" rule, not a hidden fallback.
2. **Shared flash budget.** One module, `src/core/flashBudget.ts`, exporting a pure `createFlashBudget()` factory that returns `{ request(nowMs: number): boolean }`. Every brightness-changing effect (Shatter flash, candle flicker, shiver, heartbeat) calls `request()` on **one shared instance** held by `FrameLoop` and passed down through context/props — never its own counter — so R11.3's "share one flash budget" is structural, not a convention teams must remember.
3. **Shared rAF loop.** One module, `src/core/frameLoop.ts` (pure state machine) plus a thin `src/ui/useFrameLoop.ts` hook that supplies the real `requestAnimationFrame`/`performance.now`/`document.hidden`. Every animated effect registers a callback with the loop instead of calling `requestAnimationFrame` itself.
4. **Calm mode.** One module, `src/core/calmMode.ts` (pure load/store functions over an injected storage-like object) plus a `useCalmMode` hook in `src/ui` that wires in `localStorage`, `matchMedia` and the `try`/`catch` fallback.
5. **Seeded Shatter test hook.** `src/core/shatterGeometry.ts` exports a pure `generateShatter(seed, origin, size)`. The Test_Seam is a single documented prop, `shatterSeedOverride`, threaded from a `data-testid`-free internal test API (`window.__dgTestSeam` is avoided — instead the seam is a plain React prop on `App`/`MirrorFrame` that production code never sets, satisfying R13.10 "no effect on the production behaviour shown to visitors").

## Architecture

```mermaid
flowchart TB
    subgraph TopBar["Top_Bar (src/ui/TopBar.tsx)"]
        Picker["Demo picker (select)"]
        PasteField["Paste_Field (always visible textarea)"]
        PasteBtn["Paste HTML button (focuses Paste_Field)"]
        RevealBtn["Reveal the twin button"]
        Calm["CalmToggle"]
    end

    subgraph Mirror["Mirror (src/ui/Mirror.tsx, replaces MirrorFrame)"]
        Living["Living_Page (SafeFrame, unchanged)"]
        Twin["Twin (SafeFrame, unchanged) + Darkness + Candle_Glow"]
        Seam["Seam (src/ui/Seam.tsx, replaces CrackSlider)"]
        ShatterC["Shatter canvas (src/ui/Shatter.tsx)"]
        Creatures["Creature layer (src/ui/Creature.tsx, replaces MonsterMark)"]
        Atmosphere["Atmosphere canvas (src/ui/Atmosphere.tsx)"]
        Drawer["Bestiary_Drawer (src/ui/BestiaryDrawer.tsx, replaces BestiaryRail)"]
    end

    subgraph Dock["Dock (src/ui/Dock.tsx)"]
        Status["StatusLine (unchanged)"]
        Voice["VoicePlayer (extended: tremble/shiver/ash)"]
        DockDl["Dock_Download_Button"]
        BindBtn["Bind with Kiro button"]
        Honesty["HonestyNote (unchanged)"]
    end

    BindDialog["Bind_Dialog (native dialog, wraps BindPanel, user-opened only)"]
    DL["downloadSpec() shared function"]

    subgraph CoreNew["src/core (new, pure)"]
        FB[flashBudget.ts]
        FL[frameLoop.ts]
        CM[calmMode.ts]
        SG[shatterGeometry.ts]
    end

    subgraph CoreExisting["src/core (unchanged)"]
        Audit[audit.ts]
        Bestiary[bestiary.ts]
        Walk[a11yWalk.ts]
        Export[specExport.ts]
    end

    App[App.tsx] --> TopBar
    App --> Mirror
    App --> Dock
    App --> BindDialog
    DockDl --> DL
    BindDialog --> DL
    App -.useFrameLoop/useCalmMode.-> FL
    App -.-> CM
    ShatterC -.-> SG
    ShatterC -.request flash.-> FB
    Atmosphere -.request flash.-> FB
    Voice -.request flash.-> FB
    Mirror -.register effect.-> FL
    Audit --> Bestiary
    Bestiary --> App
    Walk --> Voice
    App --> Export
```

### Layout mapping (old → new)

| Today | Becomes |
|---|---|
| `header` (`App.module.css` `.header`) | `Top_Bar` — same heading, adds Calm_Toggle, "Paste HTML" and "Reveal the twin" move up from `InputControls` |
| `aside.controls` (`InputControls`) | Folded into `Top_Bar`: demo picker, always-visible Paste_Field, Paste HTML button, Reveal button |
| `section.stage` (`MirrorFrame`, arched) | `Mirror`, full-bleed, no arch, Bezel + Foxing_Spots |
| `aside.rail` (`BestiaryRail`) | `Bestiary_Drawer`, slide-over panel, rows instead of cards |
| `.verdict` block (`StatusLine`, `VoicePlayer`, `HonestyNote`) + `BindPanel` | `Dock` (adds Dock_Download_Button and "Bind with Kiro"); `BindPanel` moves into the user-opened Bind_Dialog |
| `footer` | Folded into `Dock`/`Top_Bar`; the "no uploads, no network" line moves into `HonestyNote`'s vicinity or stays a `Dock` footnote — no requirement names it, so it is preserved as-is in the Dock to avoid losing existing information |

## Components and Interfaces

### Top_Bar (`src/ui/TopBar.tsx`, new)

Replaces `header` in `App.tsx`. Props: `{ busy, error, onReveal, calmMode, onToggleCalm, calmLocked }`.

- Renders `<h1>Doppelgänger</h1>` (unchanged accessible name, R13.3).
- Renders the demo `<select>` from today's `InputControls` directly (not relocated into a dialog), labelled "Pick a demo page" — this is the element `smoke-load.spec.ts` and `smoke-contrast.spec.ts` look up without opening anything.
- Renders the Paste_Field (see below) and a "Paste HTML" `<button>` that focuses it.
- Renders "Reveal the twin" (same accessible name as today — when a demo is already chosen, clicking it reveals immediately, exactly like today's submit button; `InputControls`' existing submit semantics move here unchanged).
- Renders `CalmToggle`: a `<button aria-pressed>` labelled "Calm mode" (R9.1). When `calmLocked` (system `prefers-reduced-motion: reduce`) is true and the user tries to switch off, `TopBar` shows the text "Your system asks for reduced motion." (R9.10) next to the toggle instead of turning it off.

### Paste_Field (`src/ui/PasteField.tsx`, new, replaces the textarea half of `InputControls`)

The textarea with the label "Or paste your page's HTML" (`id="paste-input"`) is rendered in the Top_Bar from first render, as a one-row field. There is no paste dialog. `smoke-load.spec.ts` asserts the label is visible on load with no click, so any design that hides the field behind a button or a closed `<dialog>` fails R13.4.

- On focus, or when the "Paste HTML" button is pressed (the button calls `fieldRef.current.focus()`), the field expands to a larger panel that overlays the area just below the Top_Bar (CSS `:focus-within`, `position: absolute`, no layout shift of the Mirror). The panel is not modal: no focus trap, no `showModal`, no backdrop. Escape collapses the panel and keeps the text (R10.11). Under Calm_Mode the expansion is instant.
- "Reveal the twin" stays in the Top_Bar, outside the expanding panel, so it remains clickable and unchanged. Activating it with pasted text collapses the panel and runs the existing paste path (`sanitize` then audit).
- The empty-after-sanitising error keeps its `role="alert"` and text, rendered in the Top_Bar (R10.12).
- The field and its label exist once in the DOM, so `getByLabel` has one match.

### Bind_Dialog (`src/ui/BindDialog.tsx`, new, thin wrapper)

Wraps `BindPanel` in a native `<dialog>`. It is opened with `showModal()` only from the click handler of the Dock's "Bind with Kiro" button (R1.12). No effect, audit-completion handler or timer opens it. A test asserts that after an audit completes, no `dialog[open]` exists.

- Focus moves into the dialog on open and the browser's modal behaviour keeps it there (R10.3, R10.4). Escape closes it (R10.6). On close, focus returns to the "Bind with Kiro" button (R10.5, R1.20). The dialog has a close button named "Close".
- `BindPanel` keeps its heading, explanation, source path field, file list and `requirements.md` preview. Its own download action keeps the name "Download Kiro spec (N tasks)" and calls the shared `downloadSpec()` function (see Dock).
- The Bind_Dialog holds no copy of the Honesty_Note text, so the Honesty_Note matches once.

### Mirror (`src/ui/Mirror.tsx`, replaces `MirrorFrame`)

Keeps `MirrorFrame`'s existing props and internals (`SafeFrame` for Living_Page and Twin, `measureEntries`, `haunt`) and adds:

- No `.frame` arch — `Mirror.module.css` drops the `border-radius: 46% 46% …` arch and `--arch-radius` token usage, going full-bleed (R1.2). `--arch-radius` stays defined in `tokens.css` per the "no tokens removed" constraint even though this component stops consuming it (another consumer, or a future one, may still read it; removing a token is explicitly out of scope).
- A `Bezel` (`::before`/`::after` or a wrapping `<div className={styles.bezel}>`) drawn with `--foxing`/`--tarnish`, ≤6px (R1.3), and four `Foxing_Spots` divs in the corners (R1.4), replacing the existing `.foxing` radial-gradient overlay (which becomes the base for `Foxing_Spots`, scoped to corners only, since the current one is spread across the whole twin).
- `role="region"` with an accessible name (today's `aria-label="Mirror showing ${label}"`, kept, satisfying R10.10).
- Owns `Darkness`/`Candle_Glow` state (new, see below) and the `Shatter` canvas and `Creature` layer (replacing `MonsterMark`).
- Still exposes `onSliderChange`, `onLivingReady`, `onTwinReady` with the same signatures `App.tsx` already calls.

#### Darkness and Candle_Glow (`src/ui/Darkness.tsx`, new, lives inside `Mirror`)

A layer painted over the Twin side only (mirrors today's `.twinLayer` clip-path approach). Implemented as a radial-gradient CSS mask (`mask-image: radial-gradient(...)` or `clip-path` is insufficient for a soft edge, so `mask-image` is used, which is broadly supported in evergreen browsers; IE/legacy is out of scope for a Vite/React 18 app) whose center (`Light_Target`) is a CSS custom property (`--glow-x`, `--glow-y`) updated from `pointermove` over the Mirror (R2.3) or from focus events on Marks/Bestiary_Rows (R2.6, animated via the `Frame_Loop`, see below, not a CSS transition, so Calm_Mode can disable it per R9.6). `Light_The_Room_Button` (labelled "Light the room") toggles a `darknessOff` boolean, `aria-pressed` (R2.8/2.9). While Calm_Mode is on, `Darkness` renders fully lit and `Candle_Glow` size/warmth are frozen (R2.4 jitter disabled, R9.4).

Flicker (R2.4, "vary in diameter by no more than 10% … no greater than 3 changes per second") is implemented as an `Effect` registered with `Frame_Loop`; each attempted change calls the shared `flashBudget.request()` (sharing the budget per R11.3) before applying — if denied, the frame is skipped, naturally capping the rate without a separate timer.

The Darkness/Candle_Glow mask is `aria-hidden`/purely visual (`pointer-events: none`); the real DOM content underneath (Marks, Bestiary rows, Seam) is never actually hidden from assistive tech or focus — R2.10 is satisfied because `Darkness` only affects `opacity`/`mask`, never `visibility`, `display`, or `inert`.

### Seam (`src/ui/Seam.tsx`, replaces `CrackSlider`)

Keeps `CrackSlider`'s exact ARIA/keyboard contract (`role="slider"`, name "Mirror reveal", `aria-valuemin/max/now`, Arrow/PageUp/PageDown/Home/End handling — R3.5–R3.8 are `CrackSlider`'s existing behavior verbatim, carried over unchanged) and its `onChange`/`position` props, so `e2e/smoke-contrast.spec.ts`'s slider assertions keep passing.

Visually: an SVG `<filter>` with `feTurbulence` + `feDisplacementMap` on the Seam's band (R3.1), animated via `Frame_Loop` (continuous ripple ≤6px while not dragging, R3.2) and a CSS spring (`transition` with a spring-like cubic-bezier, or a small rAF-driven spring integrator for the "lag and bulge" requirement, R3.3) that settles within 1200ms after release (R3.4, verified with an injected clock in tests, not a hard-coded CSS duration that could visually settle later than it logically reports). A `supportsFilter` capability check (`CSS.supports('filter: url(#...)')` plus a try/render fallback) selects the static silver line with the same specular CSS gradient when WebGL/SVG filters are unavailable (R3.10) — the static line is also what Calm_Mode forces (R3.9), so the fallback path and the Calm_Mode path share one `StaticSeam` sub-component.

### Shatter (`src/ui/Shatter.tsx`, new) + `src/core/shatterGeometry.ts` (new, pure)

`shatterGeometry.ts`:

```ts
export interface ShatterSegment { x1: number; y1: number; x2: number; y2: number; delayMs: number }
export function generateShatter(seed: number, origin: { x: number; y: number }, size: { width: number; height: number }): ShatterSegment[]
```

A seeded pseudo-random branching-crack generator (xorshift/mulberry32-style PRNG seeded by `seed`, no `Math.random`) that recursively branches cracks outward from `origin` within `size`, each segment carrying a `delayMs` so the canvas can draw them progressively over ~900ms (R4.3). Pure and deterministic: same `(seed, origin, size)` always yields the same array (R4.6) — this is Correctness Property 2 below.

`Shatter.tsx` is a `Frame_Loop`-registered `Effect` that, on mount (triggered by a reveal), calls `generateShatter` with either `shatterSeedOverride` (Test_Seam, R4.8) or a seed derived from `Date.now()`-independent entropy at the call site (the *generator* itself is pure and takes the seed as a parameter; something outside the pure core picks a fresh seed per real reveal, keeping `src/core` free of `Date.now`/`Math.random` per the tech steering) and draws segments on a `<canvas aria-hidden="true">` sized via `devicePixelRatio` (R12.5). Each segment's flash draw calls the shared `flashBudget.request()` (R4.4, R11.3). On completion, sets `data-shatter="done"` on the Mirror element and clears the canvas (R4.7). A monotonically increasing `shatterRunId` ref implements "a new reveal cancels the playing Shatter" (R4.10, Correctness Property 3): starting a new Shatter increments the id and the old run's rAF-registered effect checks its captured id before drawing, so a stale run becomes a no-op even if its callback is still registered when the new one starts. Calm_Mode skips `Shatter` entirely and jumps straight to `data-shatter="done"` (R4.11). The underlying page audit (`onLivingReady` → `audit()`) is unaffected — it already runs independently of any UI rendering (R4.12 is automatically satisfied because `audit.ts` is invoked from `onLivingReady`, not from `Shatter`).

### Creature (`src/ui/Creature.tsx`, replaces `MonsterMark`)

Keeps `MonsterMark`'s contract: `.mark` class (R5.15), same `role="img"` + accessible name format `${monsterName} — ${earId}` (R5.10, unchanged so no existing snapshot/selector breaks), focusable with a visible focus ring and Enter/Space selection (R5.11, R5.12), positioned via the same `measureEntries` rects `MirrorFrame` already computes.

Internally, `Creature` renders one of seven small presentational sub-components keyed by `entry.ruleId` (falling back to the Wraith/smoke-wisp rendering for any rule not in the six named ones, per the bestiary's existing `WRAITH` fallback in `bestiary.ts`):

| Monster | Sub-component | Technique |
|---|---|---|
| The Blind Eye | `CreatureBlindEye` | Two-frame SVG (closed → open sightless eye), CSS animation driven by `Frame_Loop`-set custom property, not a free-running CSS `animation` (so Calm_Mode's "no animation-name" rule, R9.5, is satisfied by toggling the property rather than disabling an `@keyframes`) |
| The Fading | `CreatureFading` | Text fragment + small canvas/SVG dust particles shed on a timer tied to `Frame_Loop` |
| The Faceless | `CreatureFaceless` | Static-ish porcelain-mask SVG shape (no moving parts needed beyond the shared pointer-tracking below) |
| The Nameless | `CreatureNameless` | An ink-smudge SVG filter (`feTurbulence` reused) |
| The Void Link | `CreatureVoidLink` | A radial dark gradient "hole" |
| The Babbler | `CreatureBabbler` | A small swirl of glyph characters (static text nodes, CSS transform swirl) |
| The Wraith | `CreatureWraith` | A thin smoke-wisp (SVG stroke + blur) |

All sub-components accept `pointer: { x, y } | null` (pointer position relative to the Creature, from the shared `Light_Target`/pointer tracker in `Mirror`) and rotate any eye/pupil sub-shape toward it when present and Calm_Mode is off (R5.9); when Calm_Mode is on, every sub-component renders its documented static pose plus a small text label naming the Monster type, reusing `BARRIER_DESCRIPTIONS`/`monsterName` already in `bestiary.ts`/`BestiaryRail.tsx` (R5.14). None of the seven renders a user or a disability — each is validated against the product-steering bestiary table and ethics rule by a unit test asserting the rendered `aria-label`/visible text never contains banned terms (see Testing Strategy).

Viewport/glow culling (R5.16, Correctness Property 8): `Mirror` computes, per frame from `Frame_Loop`, the set of Creature ids whose measured rect intersects either the current viewport or the Candle_Glow circle, via a pure helper `src/core/creatureCulling.ts`:

```ts
export function animatedCreatureIds(
  rects: ReadonlyMap<string, MarkRect>,
  viewport: { left: number; top: number; width: number; height: number },
  glow: { x: number; y: number; radius: number } | null,
  limit: number,
): ReadonlySet<string>
```

Only called (i.e. culling applied at all) when the total Creature count exceeds `limit` (150, R5.16); below that threshold every Creature animates, matching R5.1–R5.15 as the default. `Creature` reads whether its id is in the animated set and renders the static pose otherwise.

### Bestiary_Drawer (`src/ui/BestiaryDrawer.tsx`, replaces `BestiaryRail`)

Reuses `groupEntries` from `src/ui/BestiaryRail.tsx` (kept and exported; `BestiaryRail.tsx` itself is superseded by `BestiaryDrawer.tsx` but its pure `groupEntries`/`BARRIER_DESCRIPTIONS` exports move to a shared module — proposed `src/ui/bestiaryGroups.ts` — imported by both the old file, kept temporarily for any import, and the new one; the task list retires `BestiaryRail.tsx` once nothing imports it). Renders:

- `Bestiary_Toggle`: `<button aria-expanded>` labelled `` `Bestiary (${N})` `` where `N` is the sum of **all** group counts, including Structural_Rule entries, even when their Marks are hidden (R1.7, R1.16) — count computation reads the full `entries` array, never a filtered one.
- The drawer panel itself, `aria-expanded` mirrored from the toggle, sliding over the right edge of the Mirror (CSS transform, disabled under Calm_Mode per R9.3/R9.5). The drawer's initial state is open when `matchMedia('(min-width: 900px)')` matches at mount, closed otherwise (R1.6). This is a layout default, not an auto-open event. After mount, only the user's toggle or Escape changes it; a viewport resize does not. While open, the rows are real, visible buttons, so `getByRole('button', { name: /The Blind Eye/ })` finds exactly one element in the 1280px Playwright viewport with no click. While closed, the panel uses `visibility: hidden` and `inert`, so its rows leave the accessibility tree and tab order.
- Each `Bestiary_Row`: a list `<li>` (not a card — R1.8 explicitly says "a list row, not a card", so `BestiaryDrawer.module.css` drops `BestiaryRail.module.css`'s `.card` box styling for a flatter row layout) showing the Monster name in `--font-bestiary` (IM Fell English, R1.8, matching the existing `design-system.md` rule that IM Fell English is for bestiary names, never body text), count, WCAG reference. Expanding a row (R1.9) reveals the Monster description (`BARRIER_DESCRIPTIONS`) and the list of that group's `DG-<rule>-<n>` ids (today's `firstEarId … lastEarId` summary expands into the full list), `aria-expanded="true"` on the row button.
- Activating a row button does both things: it toggles the row's expansion and sets `selectedRuleId` exactly as `BestiaryRail`'s `onSelect` does today, highlighting that group's Marks/Creatures (R1.9, R1.10). There is no separate select button, so no second button carries the Monster name. The expanded details (description, EARS ids) are plain text, not buttons.
- Escape while the drawer is open closes it and returns focus to `Bestiary_Toggle` (R10.7).

### Structural_Toggle (new, lives in `BestiaryDrawer`)

A checkbox-role or `aria-pressed` control labelled "Show structural barriers" (R1.17). `Structural_Rule` is defined purely: `ruleId === 'region' || ruleId.startsWith('landmark-')` (a pure predicate, `src/core/structuralRule.ts`, trivial enough that it is unit-tested with a handful of examples rather than property-tested — see Testing Strategy). `Mirror`/`Creature` filter which Marks are drawn (R1.14/R1.15) using this predicate, but `BestiaryDrawer`'s counts and `Bestiary_Toggle`'s `N` are computed from the **unfiltered** `entries` array regardless of the toggle (R1.16, Correctness Property 7) — the toggle only ever gates the Mirror's Creature layer, never any count display.

### Dock (`src/ui/Dock.tsx`, new)

Replaces the `.verdict` block and the `BindPanel` placement. Renders `StatusLine` (unchanged), the extended `VoicePlayer`, the Dock_Download_Button, a "Bind with Kiro" button (opens the Bind_Dialog), and `HonestyNote` (unchanged, verbatim text, R1.11). While `state.phase !== 'audited'` or `entries.length === 0`, the Dock omits the Dock_Download_Button, the Bind button and the Possession controls and keeps `HonestyNote` out of view (R1.13). This is the same `state.phase === 'audited'` gating `App.tsx` applies to `BindPanel` today.

**Shared download function.** The zip-building code in `BindPanel`'s `download()` moves, unchanged, to `src/ui/downloadSpec.ts`:

```ts
export async function downloadSpec(entries: BestiaryEntry[], pageName: string, source = 'index.html'): Promise<{ fileCount: number }>
```

It calls `exportSpec`, builds the zip with JSZip, and triggers the anchor download named `<dir basename>-spec.zip`, so `bind.spec.ts`'s `/-a11y-spec\.zip$/` still matches. `BindPanel` and the Dock_Download_Button both call it. The Dock uses the default source path `index.html`; the dialog uses the value the user typed. `src/core` is untouched, since the function lives in `src/ui` and only wraps `exportSpec`, whose output is already byte-stable.

**Download button exclusivity.** `bind.spec.ts` uses strict-mode `getByRole('button', {name: /Download Kiro spec/})`, so two matching elements, even one inside a closed or inert dialog, would fail it. Rules:

| Bind_Dialog state | Dock_Download_Button | Download action inside dialog |
|---|---|---|
| Closed (default, including right after reveal) | Rendered, visible, enabled | Not rendered. `BindDialog` renders `BindPanel` only while open, so a closed `<dialog>` holds no matching element. |
| Open | Not rendered (unmounted, not just inert or covered) | Rendered, the only match |

`App` holds `bindOpen` state. The Dock reads it to unmount the button, and `BindDialog` reads it to mount `BindPanel`. Unmounting is used instead of `inert` or `aria-hidden` because Playwright's role locators can still match elements that are inert but not hidden. Both buttons use the same accessible name pattern, "Download Kiro spec (N tasks)", so a screen-reader user sees the same label in either place. On close, focus returns to "Bind with Kiro", which the swap does not affect.

**Click safety for `bind.spec.ts`.** The test clicks the button with a 10s timeout right after "Reveal the twin", while the Shatter (900 ms) may still be playing. Playwright waits for the button to be visible, enabled, stable and not covered. So the Dock_Download_Button is mounted only when the audit result exists, has no entrance animation that moves its box, and sits in the Dock below every effect layer. The Shatter canvas, Darkness, Atmosphere canvas, Intro overlay and fog all have `pointer-events: none` (R1.21, R4.9). `downloadSpec` triggers the download from the click handler, so the test's `waitForEvent('download')` sees it.

After a download from the Dock, the Dock shows a confirmation in a `role="status"` element: "Saved N files. Unzip at your repo root, then open it in Kiro." It does not match the `/barriers? holds? this page/` filter used by `smoke-demo-audit`.

### Possession extensions (`VoicePlayer.tsx`, extended in place)

`VoicePlayer`'s existing state machine (`playback`, `engine`, `utterances`, `index`, the teardown/playback effects already shown in the current file) is kept entirely. New, additive pieces:

- A `tremble`/`glow` CSS class toggled on the spoken element's Creature (via the existing `data-dg-spoken` attribute already written by `setSpokenHighlight`; `Creature`/`Mirror` observe that attribute with a `MutationObserver` or, more simply, `VoicePlayer` already knows the active `selector` — it can pass the active `earId` up via a new optional `onSpeaking?: (earId: string | null) => void` prop, which `App`/`Mirror` thread to the matching `Creature`) — tremble + `--oxblood` glow while speaking (R6.1), on top of the existing outline (kept verbatim, same `SPOKEN_INNER`/`SPOKEN_OUTER`, no change to `setSpokenHighlight`).
- A chromatic-aberration shiver: an `Effect` registered with `Frame_Loop`, triggered on utterance start, that requests budget from the shared `flashBudget` (R6.2, R6.3, folded into Correctness Property 1) and, if granted, applies a brief CSS filter (`filter: drop-shadow` trio or an SVG `feColorMatrix` offset) to the Mirror for ≤250ms.
- "Hear it healed" ash dissolve (R6.7): a per-Creature CSS/canvas particle-dissolve triggered the same way tremble is (via `onSpeaking`), reusing `CreatureFading`'s particle technique generalized into a shared `src/ui/particles.ts` helper used by both.
- Calm_Mode replaces tremble/shiver/ash with a static highlight + oxblood static outline and shows Caption text immediately rather than letter-by-letter (R6.8) — the Caption's existing full-text-to-AT behavior (R6.5) is unaffected either way, since `Caption`'s accessible text was always the full line (new requirement, implemented by rendering the full string in a visually-hidden-adjacent live node while the visible span animates letter-by-letter via a CSS/JS stagger that is itself skipped under Calm_Mode).
- "Stop" ends all Possession effects within 100ms (R6.9): `VoicePlayer`'s existing teardown effect already does this synchronously for speech/highlight; the new tremble/shiver/ash effects unregister from `Frame_Loop` in the same teardown, so the 100ms bound is really "the next render", comfortably inside budget.

### Atmosphere (`src/ui/Atmosphere.tsx`, new)

One `<canvas aria-hidden="true">` (R10.8) registered with `Frame_Loop`, drawing 150–400 motes (R7.1) and rolling fog (R7.2) only while Calm_Mode is off. `Heartbeat_Vignette` is a CSS box-shadow/pseudo-element whose opacity is driven by `src/core/heartbeatRate.ts` (new, pure):

```ts
export function heartbeatRate(barrierCount: number): number // pulses per second, clamped [0.5, 2]
```

A monotonically non-decreasing, bounded function of `barrierCount` (Correctness Property 9). Each pulse's opacity step (≤0.15, R7.4) also goes through the shared `flashBudget` (R11.3). `Atmosphere` pauses on `document.hidden` (R7.5/7.6) by virtue of being a `Frame_Loop` effect — the loop itself stops scheduling frames when hidden (R12.4), so no bespoke visibility listener is needed in `Atmosphere`.

`Sound_Toggle`: an `<button aria-pressed>`, off by default (R7.7), disabled with the text "Sound is unavailable in this browser." when `window.AudioContext`/`webkitAudioContext` is absent (R7.12). When on, a `src/ui/sound.ts` module builds a small WebAudio graph (oscillator + gain, a drone) started from the toggle's click handler (a user gesture, satisfying autoplay policies, R7.8) and a soft synthesized crack noise-burst triggered alongside `Shatter`'s start (R7.9). Turning it off tears down all nodes (`disconnect()`, `close()` the context) within 500ms (R7.10) — implemented synchronously in the click handler, not deferred. No audio files are fetched; everything is synthesized (R7.11). Sound stays available and keeps its state under Calm_Mode (R7.13) since it is not registered as a Calm-Mode-suppressed visual `Effect`.

### Intro (`src/ui/Intro.tsx`, new)

A one-shot sequence shown over the `Top_Bar` + `Mirror` on first mount when Calm_Mode is off: dark screen → candle flicker lighting an unlit mirror → SVG stroke-animated Tagline → demo-picker glow (R8.1–R8.3). The Tagline text is rendered as real DOM text from the first frame, with the SVG stroke being a decorative `aria-hidden` overlay animating *in front of* already-present, readable text (R8.4) — the same "real content first, decoration layered on top" pattern used for `Caption` (R6.5) and consistent with `MirrorFrame`'s existing approach of rendering real content and layering `.foxing`/`.markLayer` on top. Any key/click/tap during the Intro ends it immediately and shows the final state (R8.5); clicking "Reveal the twin" during the Intro both ends the Intro and proceeds with the reveal (R8.10) — `Intro`'s dismiss handler and `TopBar`'s reveal handler are independent, and `App` simply renders `Intro` conditionally on an `introDone` flag that either path sets to `true`, so pressing "Reveal the twin" naturally does both without special-casing. `Top_Bar` controls are real, operable elements underneath/beside the Intro overlay from first render (R8.6) — the Intro never sets `inert`/`pointer-events: none` on `Top_Bar`, only on the Mirror region it covers. `introDone` is session-only React state (R8.7, "once per page load"). Calm_Mode skips straight to the final state (R8.8). The candle flicker and Tagline stroke both request budget from the shared `flashBudget` for any brightness change (R8.9).

### Shared infrastructure

#### `src/core/frameLoop.ts` (new, pure)

```ts
export interface Clock { now(): number; requestFrame(cb: (t: number) => void): number; cancelFrame(id: number): void }
export interface FrameLoop {
  register(id: string, cb: (deltaMs: number) => void): void
  unregister(id: string): void
  setVisible(visible: boolean): void
  isRunning(): boolean
}
export function createFrameLoop(clock: Clock): FrameLoop
```

Pure state machine over `{ effects: Map<id, cb>, visible: boolean, scheduled: boolean }`. `isRunning()` reflects "at least one effect registered AND visible" (R12.2–R12.4, Correctness Property 4). Internally, whenever `register`/`unregister`/`setVisible` changes whether it *should* be running, it calls `clock.requestFrame`/`cancelFrame` accordingly — the injected `Clock` is the only non-deterministic seam, satisfying R12.7 (tests supply a fake `Clock` with a manual `now`/manually-triggered `requestFrame`). Each scheduled frame computes `deltaMs` since the previous frame and invokes every registered callback with it (R12.6); if a callback throws, `frameLoop` catches it, removes that `id`, calls `console.error` and continues the others (R12.9, Correctness Property 5) — this is the one piece of defensive code in an otherwise crash-free design, justified directly by R12.9.

`src/ui/useFrameLoop.ts` wraps `createFrameLoop` with a real `Clock` (`performance.now`, `window.requestAnimationFrame`/`cancelAnimationFrame`, a `visibilitychange` listener calling `setVisible(!document.hidden)`), created once per `App` mount and passed down via a small React context (`FrameLoopContext`) so every effect component calls `useEffect(() => { loop.register(id, cb); return () => loop.unregister(id); })` instead of touching `requestAnimationFrame` directly anywhere else in `src/ui` (R12.1).

#### `src/core/flashBudget.ts` (new, pure)

```ts
export interface FlashBudget { request(nowMs: number): boolean }
export function createFlashBudget(maxPerWindow?: number, windowMs?: number): FlashBudget
```

Defaults `maxPerWindow = 3`, `windowMs = 1000` (R11.1). Internally keeps a small ring/array of the last admitted timestamps; `request(nowMs)` prunes entries older than `windowMs` before `nowMs`, and admits (pushes `nowMs`, returns `true`) only if fewer than `maxPerWindow` remain, else returns `false` (Correctness Property 1). One instance is created alongside the `FrameLoop` in `App` (or inside `FrameLoopContext`'s provider) and shared by every consumer (`Shatter`, `Darkness` flicker, `VoicePlayer` shiver, `Atmosphere` heartbeat, `Intro` candle) via the same context, structurally satisfying R11.3.

#### `src/core/shatterGeometry.ts`

Covered above under Shatter.

#### `src/core/calmMode.ts` (new, pure)

```ts
export const CALM_MODE_STORAGE_KEY = 'dg-calm-mode'
export interface StorageLike { getItem(key: string): string | null; setItem(key: string, value: string): void }
export function loadCalmMode(storage: StorageLike | null): boolean | null // null = nothing stored / storage unusable
export function storeCalmMode(storage: StorageLike | null, value: boolean): void // never throws
```

Pure functions over an injected `StorageLike`; `storeCalmMode` wraps the call in `try`/`catch` internally and swallows any error (R9.8) — "pure" here means deterministic and side-effect-free *given* the storage object's behavior, consistent with how the rest of `src/core` takes DOM-like objects as parameters without reaching for ambient globals. `src/ui/useCalmMode.ts` wires in real `localStorage` (or `null` if constructing a `StorageLike` from it throws, e.g. in a locked-down embed), `matchMedia('(prefers-reduced-motion: reduce)')` for the system override (R9.2, takes precedence per R9.9), and persists on every toggle (R9.7) via `storeCalmMode`. Correctness Property 6 covers the `store` → `load` round trip, including a `StorageLike` whose methods throw.

#### `src/core/creatureCulling.ts`, `src/core/heartbeatRate.ts`, `src/core/structuralRule.ts`

Covered above under Creature, Atmosphere, Structural_Toggle respectively.

## Data Models

No changes to `BestiaryEntry` (`src/core/bestiary.ts`), `Utterance`/`WalkMode` (`src/core/a11yWalk.ts`), `AppState` (`src/types.ts`), or the spec bundle shape (`src/core/specExport.ts`). `AppState` gains no new phases; Calm_Mode, Darkness, drawer-open, dialog-open and Intro-done are **UI-local** state, not audit-result state, so they live in `App`/`TopBar`/`Mirror`/`BestiaryDrawer` component state or the new `FrameLoopContext`/`CalmModeContext`, never in `AppState`.

New types, all in `src/core` (pure) or colocated with their owning component:

```ts
// src/core/shatterGeometry.ts
export interface ShatterSegment { x1: number; y1: number; x2: number; y2: number; delayMs: number }

// src/core/frameLoop.ts
export interface Clock { now(): number; requestFrame(cb: (t: number) => void): number; cancelFrame(id: number): void }
export interface FrameLoop { register(id: string, cb: (deltaMs: number) => void): void; unregister(id: string): void; setVisible(visible: boolean): void; isRunning(): boolean }

// src/core/flashBudget.ts
export interface FlashBudget { request(nowMs: number): boolean }

// src/core/calmMode.ts
export interface StorageLike { getItem(key: string): string | null; setItem(key: string, value: string): void }

// src/core/creatureCulling.ts
export interface MarkRect { left: number; top: number; width: number; height: number } // re-exported from MonsterMark/Creature's existing type
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Flash budget admits at most 3 events per rolling second

*For any* sequence of requested brightness-event timestamps, in any order and at any density, admitting events one at a time through a single shared flash budget SHALL never result in more than 3 admitted events falling within any 1000ms window.

**Validates: Requirements 11.1, 11.2, 11.3, 11.5, 6.3, 7.4, 13.9**

### Property 2: Shatter geometry is a deterministic pure function

*For all* Shatter_Seeds, origin points and Mirror sizes, calling `generateShatter` twice with the same three inputs SHALL produce equal (deep-equal) results, and the generated segments' delays SHALL all fall within 900ms of the start.

**Validates: Requirements 4.6, 13.8**

### Property 3: A new reveal always supersedes a playing Shatter

*For any* sequence of reveal-start events fired while a Shatter may or may not already be playing, after the sequence settles, exactly one Shatter run — the one started by the last reveal event — SHALL be active, and every earlier run SHALL be cancelled and draw nothing further.

**Validates: Requirements 4.10**

### Property 4: Frame_Loop runs exactly when an effect is registered and the document is visible

*For all* sequences of `register`, `unregister` and `setVisible` operations applied to a Frame_Loop, after each operation `isRunning()` SHALL equal `(at least one effect currently registered) AND (visible is true)`.

**Validates: Requirements 12.2, 12.3, 12.4, 13.9**

### Property 5: A throwing effect is isolated without stopping the others

*For any* set of registered Frame_Loop effects in which an arbitrary non-empty subset throws on their next call, after one frame SHALL: (a) each throwing effect be removed from the registry, (b) each non-throwing effect have been called exactly once with that frame's delta, and (c) `isRunning()` remain true if any non-throwing effect is still registered.

**Validates: Requirements 12.9**

### Property 6: Calm_Mode persistence round-trips, even when storage throws

*For all* boolean Calm_Mode values and for both a working `StorageLike` and one whose `getItem`/`setItem` throw, storing the value and then loading it back SHALL return that same value when storage works, and SHALL leave the in-memory state unchanged with no thrown error when storage is unavailable or throws.

**Validates: Requirements 9.7, 9.8, 9.9, 13.9**

### Property 7: Bestiary and status counts are invariant under the Structural_Toggle

*For any* list of Entries and either state of the Structural_Toggle, the total shown on `Bestiary_Toggle`, the sum of all `Bestiary_Row` counts, and the status line's entry count SHALL all equal the total number of Entries, unaffected by which Marks the toggle currently hides.

**Validates: Requirements 1.16**

### Property 8: The animated Creature set is exactly the viewport/glow-intersecting set

*For any* map of Creature rects, viewport rectangle, optional glow circle and animation limit, when the number of Creatures exceeds the limit, the set of Creatures selected to animate SHALL equal exactly those whose rect intersects the viewport or the glow circle, and every other Creature SHALL be excluded.

**Validates: Requirements 5.16**

### Property 9: Heartbeat rate is a monotonic, bounded function of barrier count

*For all* barrier counts `n >= 1`, `heartbeatRate(n)` SHALL return a value in the closed interval [0.5, 2], and *for all* `n2 > n1 >= 1`, `heartbeatRate(n2) >= heartbeatRate(n1)`.

**Validates: Requirements 7.3**

## Error Handling

- **Missing WebGL/SVG filter support (R3.10):** `Seam` performs a capability check once on mount (`CSS.supports` plus a guarded attempt to construct the filter); on failure it renders `StaticSeam` and logs nothing to the console (this is an expected, not an error, path) — the user never sees a broken effect, only the plainer one.
- **`AudioContext` unavailable (R7.12):** `Sound_Toggle` is disabled with explanatory text; no exception is thrown or caught because the check happens before any `AudioContext` is constructed.
- **`localStorage` unavailable or throwing (R9.8):** `storeCalmMode`/`loadCalmMode` catch internally and return/no-op silently; `useCalmMode` keeps the value in React state regardless, so the user sees no error and loses nothing except persistence across reloads.
- **An `Effect` throwing inside `Frame_Loop` (R12.9):** caught per-callback, logged via `console.error` (visible to developers, silent to the visitor since nothing in the UI depends on that one effect continuing), the effect is deregistered, and the loop keeps running every other effect — this is the one place the design intentionally swallows an exception, and it is justified by an explicit acceptance criterion rather than a blanket `catch`.
- **Pasted HTML empty after sanitising (R10.12):** unchanged from today — `App.tsx`'s existing `cleanHtml.trim() === ''` branch, surfaced as `role="alert"` text, now rendered in the `Top_Bar` instead of `InputControls`' inline position, same message text.
- **Selector from a `BestiaryEntry` not resolving in the Twin (pre-existing risk, unchanged):** `measureEntries`/`haunt`/`setSpokenHighlight` already handle a `querySelector` miss by skipping that entry (`try { el = doc.querySelector(selector) } catch { el = null }`, then `if (!el) continue`); `Creature`/`Mirror` keep this behavior verbatim — a Creature with no resolvable rect simply isn't rendered rather than crashing the Mirror.
- No new silent catches are introduced beyond the two above (Frame_Loop effect isolation, calmMode storage), both required explicitly by acceptance criteria; every other new code path either can't throw (pure data transforms) or is allowed to throw during development (a bug surfaces as a visible break, per the "errors tell the user what to do next, no silent catches" steering rule — these two exceptions are narrow and spec-mandated, not general-purpose error suppression).

## Testing Strategy

**Unit tests** (Vitest + Testing Library, mirroring existing `*.test.ts`/`*.test.tsx` files):
- One example-based test per Creature sub-component verifying its documented visual role, accessible name format, `.mark` class, and Calm_Mode static pose + label (R5.2–R5.8, R5.10, R5.11, R5.14, R5.15).
- `structuralRule.ts`: a handful of concrete examples (`region`, `landmark-banner`, `landmark-main`, `color-contrast` as a non-example) — not property-tested, since the predicate is a fixed string-matching rule with no meaningful input space beyond a short enumerable list (per the "simple CRUD/config validation" exclusion in the PBT guidance).
- `BindDialog`/`BestiaryDrawer`/`PasteField`: example-based tests for `showModal`, focus return and Escape on the Bind_Dialog (R10.3–R10.6), Escape on the drawer (R10.7), and Paste_Field expand, collapse and Escape (R10.11).
- No-auto-open regression tests (R1.12, R13.5): after an audit completes, no `dialog[open]` exists; `getByLabel("Or paste your page's HTML")` is visible on first render; at a 1280px `matchMedia` the drawer is open and each Bestiary_Row button is queryable with no interaction; below 900px the drawer is closed and its rows are not in the accessibility tree.
- Download button exclusivity (R1.18 to R1.20): with Bind_Dialog closed, `getAllByRole('button', {name: /Download Kiro spec/})` has length 1 and it is the Dock_Download_Button; after clicking "Bind with Kiro", it has length 1 and it is inside the dialog; after closing, length 1 in the Dock again and focus is on "Bind with Kiro". Before any audit, the length is 0. A further test asserts that both download actions call the same `downloadSpec` function (spy) with the same entries and page name, and that `downloadSpec` output is byte-identical across two calls for the same input (the zip contents come from `exportSpec`, which is already deterministic).
- `heartbeatRate`, `animatedCreatureIds`, `flashBudget`, `frameLoop`, `calmMode`, `shatterGeometry`: covered by property tests below, plus 1–2 example-based edge cases each (e.g. `heartbeatRate(0)` is not a valid input per R7.3's `n >= 1`, so a test documents that `heartbeatRate` is only called for `barrierCount >= 1` and `Atmosphere` never invokes it otherwise).
- Existing `BestiaryRail`/`MirrorFrame`/`CrackSlider`/`MonsterMark`/`VoicePlayer.*` test files are retired or renamed alongside their components per the task list; any pure helper they currently test (`groupEntries`, `measureEntries`, `spokenCss`, `timerFallbackMs`) keeps its tests unchanged since those modules are not replaced.

**Property tests** (`fast-check`, ≥100 runs each, tagged per the format below), one file per new pure module: `src/core/flashBudget.props.test.ts`, `src/core/shatterGeometry.props.test.ts`, `src/core/frameLoop.props.test.ts` (two properties: lifecycle and fault isolation), `src/core/calmMode.props.test.ts`, `src/core/heartbeatRate.props.test.ts`, `src/core/creatureCulling.props.test.ts`, and a Bestiary-count property colocated with `src/ui/bestiaryGroups.props.test.ts` (or `src/core` if the counting logic itself is extracted there to keep it framework-free — preferred, since `groupEntries`/counting has no DOM dependency).

Tag format for each test: `// Feature: mirror-redesign, Property {n}: {property text}`.

| Property | Test file | Generator sketch |
|---|---|---|
| 1. Flash budget window | `flashBudget.props.test.ts` | Arbitrary arrays of timestamps (sorted or not); fold `request` over them in time order; assert no 1000ms window in the admitted set exceeds 3 |
| 2. Shatter determinism | `shatterGeometry.props.test.ts` | Arbitrary `seed: fc.integer()`, `origin: fc.record({x: fc.nat(), y: fc.nat()})`, `size: fc.record({width: fc.integer({min:1}), height: fc.integer({min:1})})`; assert `generateShatter(...) deepEqual generateShatter(...)` and all `delayMs <= 900` |
| 3. Shatter cancel-and-restart | `shatterGeometry.props.test.ts` (or a small `shatterRun.props.test.ts` if run-cancellation is extracted as its own tiny pure reducer) | Arbitrary sequences of "start" events with distinct run ids; fold through a reducer; assert only the last id is "active" |
| 4. Frame_Loop lifecycle | `frameLoop.props.test.ts` | Arbitrary sequences of `{register, unregister, setVisible}` ops with a fake `Clock`; after each op assert `isRunning() === (effects.size > 0 && visible)` |
| 5. Frame_Loop fault isolation | `frameLoop.props.test.ts` | Arbitrary set of effect ids, arbitrary non-empty subset marked "throwing"; drive one frame; assert throwing ids removed, others invoked once |
| 6. Calm_Mode round trip | `calmMode.props.test.ts` | Arbitrary boolean, arbitrary "storage mode" (working / `getItem` throws / `setItem` throws / `null`); assert round trip or safe fallback |
| 7. Bestiary counts invariant | `bestiaryGroups.props.test.ts` | Arbitrary `BestiaryEntry[]` (reuse/extend any existing arbitrary from `bestiary.test.ts`/`specExport.test.ts` if present, else a small record generator over the six known ruleIds plus arbitrary extras) × arbitrary boolean toggle; assert total shown == `entries.length` regardless of toggle |
| 8. Creature culling | `creatureCulling.props.test.ts` | Arbitrary map of rects, arbitrary viewport rect, optional glow circle, arbitrary limit; assert animated set == geometrically-intersecting set exactly |
| 9. Heartbeat monotonic/bounded | `heartbeatRate.props.test.ts` | Arbitrary `n1, n2: fc.integer({min:1})` with `n2 > n1`; assert bounds and monotonicity |

**Integration/example tests, not property-tested, and why:** layout/dialog/drawer presence and ARIA wiring (R1, R10), Darkness/Candle_Glow visuals (R2), Seam ripple/spring physics (R3) beyond its existing keyboard contract, per-Monster Creature rendering details (R5) beyond the culling property, Possession tremble/shiver/ash choreography (R6) beyond the shared flash budget, Atmosphere motes/fog/sound lifecycle (R7) beyond the heartbeat-rate function, the Intro sequence (R8) — all of these are either UI rendering/choreography (excluded from PBT per the design/testing guidance: "UI rendering and layout: use snapshot/visual regression tests instead") or fixed, enumerable, one-shot behaviors with no meaningful varying-input space. They get Testing-Library component tests and the required new/kept Playwright specs.

**Playwright/e2e (R13.6, R13.7, plus keeping the 5 existing specs green, R13.4):**
- **App-UI axe gate, from increment 1.** Task 1 adds `e2e/smoke-axe-ui.spec.ts`. It reveals the bakery demo, waits for the status text, injects the installed `axe-core` build into the page with `page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })` (a file read at test time, so the app itself still makes no network call and no dependency is added), and runs `axe.run` with `exclude` for the sandboxed iframes (`SafeFrame`'s living and twin frames) and `canvas[aria-hidden="true"]`. It expects zero violations. The spec is part of the Playwright suite, so it runs in every later increment's gate (R13.1). Each later increment (Darkness, Seam, Shatter, Creatures, Possession, Atmosphere, Intro) is checked by it in the state the test reaches, and the Intro and Calm_Mode states are covered once those increments exist. It checks UI chrome only: axe passing does not mean the page is accessible, and the test name and comments say so.
- Add a spec that turns on `Calm_Toggle` and asserts: no element has a running CSS animation (`getComputedStyle(el).animationName === 'none'` swept across all elements, or at minimum the known animated ones), no `Decorative_Canvas` is advancing (sample two frames of pixel data, expect equality, or assert the exposed `Frame_Loop` test hook reports `isRunning() === false`), and every Monster/Creature is still visible (R13.7).
- The five existing specs (`smoke-load`, `smoke-demo-audit`, `smoke-contrast`, `smoke-honesty`, `bind`) are run unmodified against the new UI. The visible-by-default Paste_Field, the drawer that is open at wide viewports, and the Dock_Download_Button exist so they pass without edits and without anything opening automatically (R13.4, R13.5). The locator table in Overview item 1 lists each locator and why it matches exactly one element.
- A determinism check for Shatter geometry is primarily a unit/property test (Property 2); if desired, one e2e smoke test can additionally assert `data-shatter="done"` appears within a generous real-time bound after "Reveal the twin", as a coarse integration confirmation that the pure geometry is actually wired into the running app.

**Regression guardrails (R13.2):** `src/core`'s existing test suite (`audit.test.ts`, `bestiary.test.ts`, `specExport.test.ts`, `a11yWalk.test.ts`, `sanitize.test.ts`, `timerFallback.test.ts`, and their `.props.test.ts` siblings) is not modified by this feature; CI running them unchanged is itself the proof that `src/core` stayed byte-identical. No new file is added under `src/core` that changes behavior of an existing export — only new, additive modules (`frameLoop.ts`, `flashBudget.ts`, `calmMode.ts`, `shatterGeometry.ts`, `creatureCulling.ts`, `heartbeatRate.ts`, `structuralRule.ts`).

**No new dependencies (R13.11):** SVG filters, Canvas 2D and CSS cover every visual effect; the one WebGL option mentioned in requirements.md for the Seam is a hand-written fragment shader using the browser's native `WebGLRenderingContext`, not a library — if the SVG-filter path proves sufficient during implementation (likely, given `feTurbulence`/`feDisplacementMap` already cover the ripple/specular look), the WebGL path can be dropped entirely rather than built, keeping the dependency count at zero either way.
