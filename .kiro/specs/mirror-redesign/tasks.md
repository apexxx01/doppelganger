# Implementation Plan: mirror-redesign

## Overview

The redesign ships as eight increments, one per top-level task 1 to 8, in the order of Requirements 1 to 8. Task 9 runs the full suite and commits. Implementation language is TypeScript (React 18, Vite), as in the design.

Rules that apply to every task:
- Each task ends with `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e` (Playwright) all passing, so the app can ship after any task. Each increment's last sub-task is a gate that runs the four commands and fixes failures. The Playwright run includes `e2e/smoke-axe-ui.spec.ts` (created in task 1.12), so every gate from Task 1 on keeps running the app-UI axe check.
- Nothing opens automatically: no dialog or drawer opens because an audit completed or any other event. The Bind_Dialog opens only when the user activates "Bind with Kiro". The Bestiary_Drawer's only default is open at a viewport of 900px or wider.
- Paste is an always-visible Paste_Field in the Top_Bar that expands into a non-modal panel. There is no Paste dialog.
- The Dock_Download_Button and the Bind_Dialog's download action both call `src/ui/downloadSpec.ts`, and at most one button matching `/Download Kiro spec/` exists at any time.
- Optional test sub-tasks (marked `*`) of Task 1 are executed when Task 1 runs.
- `src/core` existing files are not modified. Only new pure modules are added (R13.2).
- Shared foundations are introduced in the earliest increment that needs them: `calmMode` in increment 1 (the Calm_Toggle lives in the Top_Bar), `frameLoop` and `flashBudget` in increment 2 (candle glow flicker).
- No new entries in `dependencies` or `devDependencies` (R13.11). No `requestAnimationFrame` outside `useFrameLoop` after task 2.1 (R12.1).
- Existing e2e specs (`smoke-load`, `smoke-demo-audit`, `smoke-contrast`, `smoke-honesty`, `bind`) stay unmodified. The textarea labelled "Or paste your page's HTML", the demo picker, the Bestiary row buttons (drawer open by default at 1280px) and the Dock's "Download Kiro spec" button stay reachable by the same locators, each matching exactly one element, without opening a dialog or drawer (design, Overview item 1).
- Commit messages carry no AI attribution.

## Tasks

- [x] 1. Increment 1: Full-bleed mirror layout
  - [x] 1.1 Update steering and add design tokens
    - Update `.kiro/steering/design-system.md` to describe the full-bleed layout (Top_Bar, Mirror, Dock, Bezel) and the multi-effect motion design, replacing the arched frame and single orchestrated motion.
    - Add new tokens to `src/ui/tokens.css` (bezel width, top bar height, dock height, drawer width, glow colours). Keep every existing token, including `--arch-radius`.
    - _Requirements: 1.2, 1.3, 13.1_

  - [x] 1.2 Implement Calm_Mode core and hook
    - Create `src/core/calmMode.ts` with `CALM_MODE_STORAGE_KEY`, `StorageLike`, `loadCalmMode` and `storeCalmMode` (never throws, accepts `null` storage).
    - Create `src/ui/useCalmMode.ts` combining `localStorage`, `matchMedia('(prefers-reduced-motion: reduce)')` (takes precedence, locks the toggle on) and an in-memory fallback. It is wired into `App` in task 1.8.
    - Add a `data-calm` attribute rule to `src/ui/global.css` that sets `animation: none` and `transition-duration: 0s` on all descendants, with the 0.01s opacity and colour exception.
    - _Requirements: 9.2, 9.3, 9.5, 9.7, 9.8, 9.9_

  - [x]* 1.3 Write property test for Calm_Mode persistence
    - **Property 6: Calm_Mode persistence round-trips, even when storage throws**
    - Create `src/core/calmMode.props.test.ts`. Generators: boolean value and storage mode (working, `getItem` throws, `setItem` throws, `null`).
    - **Validates: Requirements 9.7, 9.8, 9.9, 13.9**

  - [x] 1.4 Implement structural-rule predicate and shared Bestiary grouping
    - Create `src/core/structuralRule.ts` (`ruleId === 'region' || ruleId.startsWith('landmark-')`).
    - Extract `groupEntries` and `BARRIER_DESCRIPTIONS` from `BestiaryRail.tsx` into `src/ui/bestiaryGroups.ts`. Re-import them in `BestiaryRail.tsx` so existing tests keep passing. Add a pure `totalEntryCount(entries)` helper.
    - Add example tests for the predicate (`region`, `landmark-banner`, `color-contrast`).
    - _Requirements: 1.7, 1.14, 1.15, 1.16_

  - [x]* 1.5 Write property test for count invariance
    - **Property 7: Bestiary and status counts are invariant under the Structural_Toggle**
    - Create `src/ui/bestiaryGroups.props.test.ts`. Generate `BestiaryEntry[]` and a boolean toggle. Assert the total, the sum of group counts and the status count all equal `entries.length`.
    - **Validates: Requirements 1.16**

  - [x] 1.6 Replace MirrorFrame with a full-bleed Mirror
    - Rename `MirrorFrame` to `Mirror` (`src/ui/Mirror.tsx`, `Mirror.module.css`) with `smart_relocate`, keeping its props, `SafeFrame` use, `measureEntries` and `haunt`.
    - Remove the arch and rounded clipping. Add the Bezel (6px or less, `--foxing` and `--tarnish`) and four corner Foxing_Spots. Keep `role="region"` with an accessible name.
    - Hide marks of Structural_Rule entries by default and draw them when a `showStructural` prop is true. Counts are never filtered.
    - Update `App.tsx` to use `Mirror`, with the layout still functional.
    - _Requirements: 1.2, 1.3, 1.4, 1.14, 1.15, 10.10_

  - [x] 1.7 Replace BestiaryRail with BestiaryDrawer and Structural_Toggle
    - Create `src/ui/BestiaryDrawer.tsx` and its CSS module. It has the "Bestiary (N)" toggle with `aria-expanded`, list rows (not cards) in IM Fell English with count and WCAG reference, an expandable row showing the description and every `DG-<rule>-<n>` id, and the "Show structural barriers" toggle with `aria-pressed`.
    - Initial open state comes from `matchMedia('(min-width: 900px)')` at mount: open at 900px or wider (Bestiary_Toggle `aria-expanded="true"`, no user action), closed below. A later resize does not change it. Only the user's toggle or Escape changes it after mount.
    - While closed, the panel uses `visibility: hidden` and `inert`, so its rows leave the accessibility tree and tab order. While open, each row is one visible button, so `getByRole('button', { name: /The Blind Eye/ })` matches exactly one element at Playwright's 1280px viewport with no click.
    - Row activation toggles expansion and selects the Monster through that one button. No second button carries the Monster name.
    - Escape closes the drawer and returns focus to the toggle. Selecting a row highlights its marks as `BestiaryRail` does today.
    - Wire it into `App.tsx`, pass `showStructural` to `Mirror`, and delete `BestiaryRail.tsx`, its CSS and its test once nothing imports them. Port its test cases to `BestiaryDrawer.test.tsx`.
    - _Requirements: 1.6, 1.7, 1.8, 1.9, 1.10, 1.14, 1.15, 1.16, 1.17, 10.7, 10.10, 13.5_

  - [x] 1.8 Add Top_Bar, Paste_Field and Calm_Toggle
    - Create `src/ui/TopBar.tsx` (h1 "Doppelgänger", demo picker labelled "Pick a demo page", Paste_Field, "Paste HTML" button, "Reveal the twin", Calm_Toggle with `aria-pressed`) and `src/ui/PasteField.tsx`. There is no Paste dialog: no `showModal`, no focus trap, no backdrop.
    - The Paste_Field is one `<textarea>` labelled "Or paste your page's HTML", rendered and visible from first render as a one-row field, and it exists once in the DOM. On focus, or when "Paste HTML" calls `focus()` on it, it expands (CSS `:focus-within`, absolutely positioned below the Top_Bar, no layout shift of the Mirror) into a larger non-modal panel. Escape collapses the panel and keeps the text. "Reveal the twin" stays outside the expanding panel. Activating it with pasted text collapses the panel and runs the existing sanitise-then-audit path. Under Calm_Mode the expansion is instant.
    - Wire `useCalmMode` into `App`, set `data-calm` on the root, and show "Your system asks for reduced motion." when the toggle is pressed off under a system preference.
    - Keep the `role="alert"` error text "Nothing was left after removing scripts. Paste a full HTML page." in the Top_Bar. Retire `InputControls.tsx` and port its tests.
    - _Requirements: 1.1, 1.5, 9.1, 9.2, 9.7, 9.9, 9.10, 10.11, 10.12, 13.3, 13.5_

  - [x] 1.9 Extract the shared downloadSpec function
    - Create `src/ui/downloadSpec.ts` exporting `downloadSpec(entries, pageName, source = 'index.html'): Promise<{ fileCount: number }>`. Move the zip-building code from `BindPanel`'s `download()` into it unchanged: call `exportSpec`, build the archive with JSZip, and trigger the anchor download named `<slug>-a11y-spec.zip`. `src/core` is not touched.
    - Change `BindPanel` to call `downloadSpec` with the source path the user typed. Keep its accessible name "Download Kiro spec (N tasks)" ("task" when N is 1).
    - _Requirements: 1.12, 1.18, 13.2, 13.3_

  - [x] 1.10 Add Dock, Dock_Download_Button and Bind_Dialog
    - Create `src/ui/Dock.tsx` (StatusLine, VoicePlayer, Dock_Download_Button, "Bind with Kiro" button, HonestyNote verbatim, existing footer line) and `src/ui/BindDialog.tsx`, a native `<dialog>` wrapping the unchanged `BindPanel`.
    - The Dock_Download_Button is named "Download Kiro spec (N tasks)", calls `downloadSpec` with the default source `index.html`, and is mounted only when `phase === 'audited'` and entries exist. It keeps a fixed position and size, has no entrance animation, and sits below every effect layer. After a download it shows "Saved N files. Unzip at your repo root, then open it in Kiro." in a `role="status"` element, whose text does not match `/barriers? holds? this page/`.
    - `App` holds `bindOpen` state. The dialog opens with `showModal()` only from the click handler of "Bind with Kiro". No audit-completion handler, effect or timer opens it. Focus moves into the dialog on open, Escape closes it, and focus returns to "Bind with Kiro" on close. The dialog has a button named "Close".
    - Download exclusivity: while `bindOpen` is false, `BindDialog` does not render `BindPanel`, so the dialog holds no download button. While `bindOpen` is true, the Dock unmounts the Dock_Download_Button (unmounted, not `inert`). At most one element matches role button with name `/Download Kiro spec/` at any time.
    - Before an audit, omit the Dock_Download_Button, the Bind button and the Possession controls, and keep the HonestyNote out of view. The Bind_Dialog holds no copy of the Honesty_Note text.
    - _Requirements: 1.11, 1.12, 1.13, 1.18, 1.19, 1.20, 1.21, 10.3, 10.4, 10.5, 10.6, 13.3, 13.4, 13.5_

  - [x]* 1.11 Write component tests for the layout
    - Test that the paste label, demo picker and Bestiary rows (at a mocked 1280px `matchMedia`) are queryable with no prior interaction. Test that below 900px the drawer is closed and its rows are not in the accessibility tree.
    - Test the Paste_Field: expands on focus and on "Paste HTML", no `dialog` element is involved, Escape collapses and keeps the text, "Reveal the twin" collapses it, and the empty-after-sanitising `role="alert"` message.
    - Test no auto-open: after an audit completes, no `dialog[open]` exists. Test the Bind_Dialog opens through "Bind with Kiro" with `showModal`, focus moves in, Escape closes it, and focus returns to "Bind with Kiro".
    - Test download exclusivity: `getAllByRole('button', { name: /Download Kiro spec/ })` has length 0 before an audit, 1 (in the Dock) when the dialog is closed, 1 (in the dialog) when it is open, and 1 (in the Dock) after closing. Spy on `downloadSpec` and assert both buttons call it with the same entries and page name, and that two calls with the same input give byte-identical archive contents.
    - Test the Dock gating before an audit and Bestiary_Toggle `aria-expanded`.
    - _Requirements: 1.5, 1.6, 1.12, 1.13, 1.18, 1.19, 1.20, 10.3, 10.4, 10.5, 10.6, 10.7, 10.11, 10.12, 13.5_

  - [x] 1.12 Add the app-UI axe e2e spec
    - Create `e2e/smoke-axe-ui.spec.ts`. It reveals the bakery demo, waits for the status text, injects the installed axe-core build with `page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })` (a file read at test time, so the app makes no network call and no dependency is added), and runs `axe.run` with `exclude` for the sandboxed iframes and `canvas[aria-hidden="true"]`. It expects zero violations.
    - It checks UI chrome only. The test name and a comment say that passing axe does not mean the page is accessible or compliant.
    - Do not edit `smoke-load`, `smoke-demo-audit`, `smoke-contrast`, `smoke-honesty` or `bind`.
    - _Requirements: 13.1, 13.3, 13.6, 13.12_

  - [x] 1.13 Gate: increment 1 green
    - Run `npm test` (including the optional test sub-tasks 1.3, 1.5 and 1.11, which are executed for Task 1), `npm run lint`, `npm run build` and `npm run test:e2e`, which runs the five existing specs unmodified plus `e2e/smoke-axe-ui.spec.ts`. Fix any failure in the app, not by editing the existing specs.
    - _Requirements: 13.1, 13.4, 13.5, 13.6_

- [x] 2. Increment 2: Candlelight (introduces frameLoop and flashBudget)
  - [x] 2.1 Implement the shared Frame_Loop
    - Create `src/core/frameLoop.ts` (`Clock`, `FrameLoop`, `createFrameLoop`) with register, unregister, `setVisible`, `isRunning`, delta passing and per-effect fault isolation that removes the effect and calls `console.error`.
    - Create `src/ui/useFrameLoop.ts` and a `FrameLoopContext` using real `requestAnimationFrame`, `performance.now` and `visibilitychange`. Provide it in `App`. Expose a Test_Seam that reports `isRunning()`.
    - Add example tests with a fake clock.
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.6, 12.7, 12.9, 13.10_

  - [ ]* 2.2 Write property test for Frame_Loop lifecycle
    - **Property 4: Frame_Loop runs exactly when an effect is registered and the document is visible**
    - Create `src/core/frameLoop.props.test.ts` with arbitrary sequences of register, unregister and `setVisible` using a fake `Clock`.
    - **Validates: Requirements 12.2, 12.3, 12.4, 13.9**

  - [x] 2.3 Implement the shared flash budget
    - Create `src/core/flashBudget.ts` (`createFlashBudget(maxPerWindow = 3, windowMs = 1000)` with `request(nowMs)`). Create one instance in `App` and share it through the `FrameLoopContext` provider.
    - _Requirements: 11.1, 11.3, 11.4_

  - [ ]* 2.4 Write property test for Frame_Loop fault isolation
    - **Property 5: A throwing effect is isolated without stopping the others**
    - Add to `src/core/frameLoop.props.test.ts`.
    - **Validates: Requirements 12.9**

  - [ ]* 2.5 Write property test for the flash budget
    - **Property 1: Flash budget admits at most 3 events per rolling second**
    - Create `src/core/flashBudget.props.test.ts` with arbitrary timestamp sequences. Assert no 1000 ms window of admitted events exceeds 3.
    - **Validates: Requirements 11.1, 11.2, 11.3, 11.5, 13.9**

  - [x] 2.6 Implement Darkness, Candle_Glow and "Light the room"
    - Create `src/ui/Darkness.tsx` inside `Mirror`: a near-black cover on the Twin side with a 220px (plus or minus 20px) radial `mask-image` centred on the Light_Target set by `--glow-x` and `--glow-y`. The Light_Target follows the pointer, glides to a focused Bestiary_Row or Mark, and stays at the last position when the pointer leaves.
    - Register the flicker as a Frame_Loop effect that gates each change on `flashBudget.request` (diameter variation 10% or less, at most 3 changes per second).
    - Add the "Light the room" button with `aria-pressed` toggling Darkness. Calm_Mode renders the room lit with no flicker.
    - Keep Marks, rows and the Seam focusable and in the accessibility tree (no `inert`, no `visibility: hidden`).
    - Existing e2e specs interact with the Twin, so confirm the Darkness layer has `pointer-events: none` and does not intercept clicks.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 9.4, 11.1_

  - [ ]* 2.7 Write component tests for Darkness
    - Test Light_Target following the pointer, gliding to focused elements, the toggle's `aria-pressed`, Calm_Mode lit state, and a flicker cadence that never exceeds 3 changes per second with a fake clock.
    - _Requirements: 2.3, 2.6, 2.7, 2.8, 2.9, 2.4, 9.4_

  - [x] 2.8 Gate: increment 2 green
    - Run `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e` (which includes `e2e/smoke-axe-ui.spec.ts`, so zero app-UI axe violations is required). Fix any failure.
    - _Requirements: 13.1, 13.4_

- [ ] 3. Increment 3: Quicksilver crack
  - [ ] 3.1 Replace CrackSlider with the mercury Seam
    - Rename `CrackSlider` to `Seam` (`src/ui/Seam.tsx`, CSS module) with `smart_relocate`. Keep `role="slider"`, the name "Mirror reveal", `aria-valuemin/max/now`, the Arrow, PageUp/PageDown and Home/End handling, and `onSliderFloor` behaviour.
    - Add the SVG `feTurbulence` and `feDisplacementMap` band with a bright specular edge, ripple of 6px or less via a Frame_Loop effect, and a spring that lags the pointer while dragging and settles within 1200 ms after release.
    - Add a shared `StaticSeam` (silver line with specular edge) used under Calm_Mode and when the filter capability check fails. Do not build the WebGL path.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11_

  - [ ]* 3.2 Write unit tests for the Seam
    - Port the `CrackSlider` keyboard tests. Add tests for spring settle time under 1200 ms with a fake clock, no ripple or spring under Calm_Mode, and the filter-unsupported fallback keeping every slider behaviour.
    - _Requirements: 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10_

  - [ ] 3.3 Gate: increment 3 green
    - Run `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e` (which includes `e2e/smoke-axe-ui.spec.ts`, so zero app-UI axe violations is required). Fix any failure.
    - _Requirements: 13.1, 13.4_

- [ ] 4. Increment 4: The shattering
  - [ ] 4.1 Implement Shatter geometry
    - Create `src/core/shatterGeometry.ts` with `ShatterSegment` and `generateShatter(seed, origin, size)`: a seeded PRNG (mulberry32), recursive branching, every `delayMs` at most 900, no `Date.now` and no `Math.random`.
    - _Requirements: 4.3, 4.6_

  - [ ] 4.2 Implement the Shatter run reducer
    - Create `src/core/shatterRun.ts`, a pure reducer where each start event increments the active run id and any earlier run is cancelled.
    - _Requirements: 4.10_

  - [ ]* 4.3 Write property test for Shatter determinism
    - **Property 2: Shatter geometry is a deterministic pure function**
    - Create `src/core/shatterGeometry.props.test.ts`. Assert equal results for equal inputs and all `delayMs` at most 900.
    - **Validates: Requirements 4.6, 13.8**

  - [ ]* 4.4 Write property test for reveal supersession
    - **Property 3: A new reveal always supersedes a playing Shatter**
    - Create `src/core/shatterRun.props.test.ts` with arbitrary start-event sequences. Assert only the last run is active.
    - **Validates: Requirements 4.10**

  - [ ] 4.5 Implement the Shatter canvas and wire it to Reveal
    - Create `src/ui/Shatter.tsx`: an `aria-hidden` Decorative_Canvas sized by CSS size times `devicePixelRatio`, drawn by a Frame_Loop effect over 900 ms (plus or minus 100 ms) from the click point, or from the Mirror centre for keyboard activation. Each silver flash gates on `flashBudget.request`.
    - Pick a fresh seed outside `src/core`. Accept a `shatterSeedOverride` prop as the Test_Seam that production never sets. On finish set `data-shatter="done"` on the Mirror and clear the canvas. Calm_Mode skips straight to `done`. The audit runs in parallel.
    - Keep the Seam, Bestiary_Toggle and Dock operable while it plays. Let the canvas have `pointer-events: none`.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.7, 4.8, 4.9, 4.10, 4.11, 4.12, 10.8, 11.3, 12.5, 13.10_

  - [ ]* 4.6 Write component tests for Shatter
    - Test the origin for pointer and keyboard activation, `data-shatter="done"` after the animation with a fake clock, cancel-and-restart, Calm_Mode skip, and the seed override.
    - _Requirements: 4.1, 4.2, 4.7, 4.8, 4.10, 4.11_

  - [ ] 4.7 Gate: increment 4 green
    - Run `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e` (which includes `e2e/smoke-axe-ui.spec.ts`, so zero app-UI axe violations is required). Fix any failure.
    - _Requirements: 13.1, 13.4_

- [ ] 5. Increment 5: Living monsters
  - [ ] 5.1 Implement Creature culling
    - Create `src/core/creatureCulling.ts` with `animatedCreatureIds(rects, viewport, glow, limit)`. It returns every id when the count is at or below the limit, otherwise exactly the ids whose rect intersects the viewport or the glow circle.
    - _Requirements: 5.16_

  - [ ] 5.2 Replace MonsterMark with static Creatures
    - Create `src/ui/Creature.tsx` and its CSS module, replacing `MonsterMark` (retire it). Keep the `.mark` class, the accessible name format, focus ring, Enter and Space selection, and highlight.
    - Add seven sub-components keyed by rule id (Blind Eye, Fading, Faceless, Nameless, Void Link, Babbler, Wraith as the fallback), each with a static pose and a text label naming the Monster. Copy describes what the barrier does and never portrays a user or disability.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.10, 5.11, 5.12, 5.13, 5.14, 5.15_

  - [ ]* 5.3 Write property test for Creature culling
    - **Property 8: The animated Creature set is exactly the viewport/glow-intersecting set**
    - Create `src/core/creatureCulling.props.test.ts`.
    - **Validates: Requirements 5.16**

  - [ ] 5.4 Animate Creatures and apply culling
    - Add Frame_Loop-driven animation to each sub-component (blink, ash shed, ink smudge, hole shading, glyph swirl, wisp) and pupils that turn toward the pointer. Use custom properties set by the loop, not free-running `@keyframes`.
    - Call `animatedCreatureIds` when there are more than 150 Creatures and draw the rest in the static pose. Calm_Mode keeps the static pose.
    - _Requirements: 5.9, 5.14, 5.16, 9.4, 12.1_

  - [ ]* 5.5 Write component tests for Creatures
    - Test accessible name, `.mark` class, keyboard selection, the static pose with label under Calm_Mode, and that no rendered text or label contains terms that frame a user or disability as the barrier.
    - _Requirements: 5.10, 5.11, 5.12, 5.13, 5.14, 5.15, 13.14_

  - [ ] 5.6 Gate: increment 5 green
    - Run `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e` (which includes `e2e/smoke-axe-ui.spec.ts`, so zero app-UI axe violations is required). Fix any failure, including `smoke-contrast` and `smoke-demo-audit` locators.
    - _Requirements: 13.1, 13.4_

- [ ] 6. Increment 6: Possession effects
  - [ ] 6.1 Add the speaking signal, tremble and oxblood glow
    - Add an optional `onSpeaking(earId | null)` prop to `VoicePlayer`, threaded through `App` and `Mirror` to the matching Creature. Apply tremble and an `--oxblood` glow while spoken. Keep `setSpokenHighlight` and the existing outline unchanged. Calm_Mode uses a static oxblood outline.
    - Unregister the effects in the existing teardown so "Stop" ends them within 100 ms. Keep the names "Possession", "Hear it" and "Stop".
    - _Requirements: 6.1, 6.8, 6.9, 6.10_

  - [ ] 6.2 Add the chromatic-aberration shiver
    - Add a Frame_Loop effect on utterance start that applies a shiver of 250 ms or less across the Mirror, gated on `flashBudget.request`. Extra shivers beyond 3 per second are dropped. Calm_Mode skips it.
    - _Requirements: 6.2, 6.3, 6.8, 11.1, 11.3_

  - [ ] 6.3 Add the ghostly Caption
    - Restyle the Caption as a film subtitle near the bottom of the Mirror with letters fading in one after another. Keep `data-testid="caption-line"` and expose the full line to assistive technology at once. Keep a 4.5:1 contrast ratio against its backing. Calm_Mode shows the text at once.
    - _Requirements: 6.4, 6.5, 6.6, 6.8, 10.9_

  - [ ] 6.4 Add the "Hear it healed" ash dissolve
    - Create `src/ui/particles.ts`, shared with `CreatureFading`, and dissolve each banished Monster into rising ash as its element is spoken. Calm_Mode shows the static highlight only.
    - _Requirements: 6.7, 6.8_

  - [ ]* 6.5 Write component tests for Possession effects
    - Test the shiver rate cap with a fake clock, effects ending on "Stop", Calm_Mode static replacements, and that the Caption keeps its test id and full text.
    - _Requirements: 6.3, 6.5, 6.8, 6.9, 6.10_

  - [ ] 6.6 Gate: increment 6 green
    - Run `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e` (which includes `e2e/smoke-axe-ui.spec.ts`, so zero app-UI axe violations is required). Fix any failure, including `smoke-honesty` and the Possession locators.
    - _Requirements: 13.1, 13.4_

- [ ] 7. Increment 7: Atmosphere
  - [ ] 7.1 Implement the heartbeat rate function
    - Create `src/core/heartbeatRate.ts` with `heartbeatRate(barrierCount)` returning pulses per second, 0.5 at 1 barrier, rising monotonically, capped at 2. It is only called for counts of 1 or more.
    - _Requirements: 7.3_

  - [ ]* 7.2 Write property test for heartbeat rate
    - **Property 9: Heartbeat rate is a monotonic, bounded function of barrier count**
    - Create `src/core/heartbeatRate.props.test.ts`.
    - **Validates: Requirements 7.3**

  - [ ] 7.3 Add motes, fog and the Heartbeat_Vignette
    - Create `src/ui/Atmosphere.tsx`: one `aria-hidden` Decorative_Canvas with 150 to 400 motes drifting through the Candle_Glow and fog along the bottom, as a Frame_Loop effect. Add the vignette with a pulse step of 0.15 or less per pulse, gated on `flashBudget.request`. Pause while the document is hidden through the loop's visibility handling. Calm_Mode renders none of it.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 10.8, 11.3, 12.5_

  - [ ] 7.4 Add synthesized sound and the Sound_Toggle
    - Create `src/ui/sound.ts` with a WebAudio drone started from the toggle click and a soft crack on Shatter start while the toggle is on. Off by default, `aria-pressed`, all nodes released within 500 ms of switching off, no audio files, no network. When `AudioContext` is missing, disable it and show "Sound is unavailable in this browser." Sound stays available under Calm_Mode.
    - _Requirements: 7.7, 7.8, 7.9, 7.10, 7.11, 7.12, 7.13_

  - [ ]* 7.5 Write component tests for Atmosphere and sound
    - Test the mote count range, no frames scheduled under Calm_Mode, toggle state, the unavailable message, and node release on switch-off with a fake `AudioContext`.
    - _Requirements: 7.1, 7.7, 7.10, 7.12, 9.6_

  - [ ] 7.6 Gate: increment 7 green
    - Run `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e` (which includes `e2e/smoke-axe-ui.spec.ts`, so zero app-UI axe violations is required). Fix any failure.
    - _Requirements: 13.1, 13.4_

- [ ] 8. Increment 8: The arrival, plus release checks
  - [ ] 8.1 Implement the Intro
    - Create `src/ui/Intro.tsx`: dark screen, flickering candle, unlit mirror, finger-drawn SVG Tagline stroke over real DOM text present from first render, then a glow on the demo picker. Flicker and stroke gate on `flashBudget.request` and stay at 3 brightness changes per second or fewer.
    - Any key, click or tap ends it at once. "Reveal the twin" during the Intro ends it and proceeds. It runs once per page load and skips under Calm_Mode. Never block the Top_Bar controls.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10_

  - [ ]* 8.2 Write component tests for the Intro
    - Test that the Tagline text is in the DOM at first render, skip on any input, once per load, Calm_Mode skip, and that Reveal during the Intro both ends it and starts the reveal.
    - _Requirements: 8.4, 8.5, 8.7, 8.8, 8.10_

  - [ ] 8.3 Add the Calm_Mode e2e spec
    - Add an e2e spec that turns on Calm_Mode and checks that no element has a running CSS animation, the Frame_Loop reports not running, and every Monster is visible.
    - The app-UI axe spec already exists from task 1.12 and keeps running in every gate. Extend it only to also cover the Intro and Calm_Mode states if that can be done without changing its bakery-reveal test.
    - _Requirements: 13.7, 9.3, 9.4, 9.5, 9.6_

  - [ ] 8.4 Add the frame-budget receipt script
    - Add a script under `scripts/` that records the per-frame draw time of all Effects (headless Playwright run) and writes it to `receipts.json` through `npm run receipts`. The number is never hand-edited.
    - _Requirements: 12.8_

  - [ ] 8.5 Gate: increment 8 green
    - Run `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e` (including `e2e/smoke-axe-ui.spec.ts` and the Calm_Mode spec). Confirm `package.json` has no new `dependencies` or `devDependencies`, and that no network request happens at runtime. Fix any failure.
    - _Requirements: 13.1, 13.4, 13.11, 13.12_

- [ ] 9. Final: full suite and commit
  - [ ] 9.1 Run the full suite and commit
    - Run `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e` (including `e2e/smoke-axe-ui.spec.ts`), plus `npm run receipts`. Confirm `src/core` existing files are unchanged with `git diff --stat` and that exported specs for the demo pages are byte-identical.
    - Commit the work with a real, descriptive message and no AI attribution anywhere.
    - _Requirements: 13.1, 13.2, 13.4, 13.13, 13.14_

## Notes

- Tasks marked with `*` are optional test sub-tasks and can be skipped for a faster MVP, except in Task 1, where 1.3, 1.5 and 1.11 are executed. The gate sub-tasks are not optional.
- Property tests carry the tag `// Feature: mirror-redesign, Property {n}: {text}`, with at least 100 runs each.
- Properties 1 to 9 map to tasks 2.5, 4.3, 4.4, 2.2, 2.4, 1.3, 1.5, 5.3 and 7.2.
- The Paste_Field contract (task 1.8) is fixed: one visible, labelled, operable textarea at all times that expands non-modally, with no dialog.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3", "1.4"] },
    { "id": 3, "tasks": ["1.5", "1.6"] },
    { "id": 4, "tasks": ["1.7"] },
    { "id": 5, "tasks": ["1.8", "1.9"] },
    { "id": 6, "tasks": ["1.10"] },
    { "id": 7, "tasks": ["1.11", "1.12"] },
    { "id": 8, "tasks": ["1.13"] },
    { "id": 9, "tasks": ["2.1"] },
    { "id": 10, "tasks": ["2.2", "2.3"] },
    { "id": 11, "tasks": ["2.4", "2.5", "2.6"] },
    { "id": 12, "tasks": ["2.7"] },
    { "id": 13, "tasks": ["2.8"] },
    { "id": 14, "tasks": ["3.1"] },
    { "id": 15, "tasks": ["3.2"] },
    { "id": 16, "tasks": ["3.3"] },
    { "id": 17, "tasks": ["4.1", "4.2"] },
    { "id": 18, "tasks": ["4.3", "4.4", "4.5"] },
    { "id": 19, "tasks": ["4.6"] },
    { "id": 20, "tasks": ["4.7"] },
    { "id": 21, "tasks": ["5.1", "5.2"] },
    { "id": 22, "tasks": ["5.3", "5.4"] },
    { "id": 23, "tasks": ["5.5"] },
    { "id": 24, "tasks": ["5.6"] },
    { "id": 25, "tasks": ["6.1"] },
    { "id": 26, "tasks": ["6.2"] },
    { "id": 27, "tasks": ["6.3"] },
    { "id": 28, "tasks": ["6.4"] },
    { "id": 29, "tasks": ["6.5"] },
    { "id": 30, "tasks": ["6.6"] },
    { "id": 31, "tasks": ["7.1"] },
    { "id": 32, "tasks": ["7.2", "7.3"] },
    { "id": 33, "tasks": ["7.4"] },
    { "id": 34, "tasks": ["7.5"] },
    { "id": 35, "tasks": ["7.6"] },
    { "id": 36, "tasks": ["8.1"] },
    { "id": 37, "tasks": ["8.2", "8.3", "8.4"] },
    { "id": 38, "tasks": ["8.5"] },
    { "id": 39, "tasks": ["9.1"] }
  ]
}
```
