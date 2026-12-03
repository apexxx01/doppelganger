# Implementation Plan: possession-voice

## Overview

Implementation is TypeScript throughout, matching the design. Core logic comes first and is tested early: `src/core/timerFallback.ts`, then `src/core/a11yWalk.ts` with its fast-check properties. UI follows: `MirrorFrame` `onTwinReady`, then `VoicePlayer` (captions, engine selection, highlight, controls, fallback note, approximation label), then `App.tsx` wiring. The last tasks run `npm test`, `npm run lint` and `npm run build`, then commit.

The design resolves the R7.7 selector gap with option (i): every DOM-backed Utterance gets a `selector`. That is the matching Bestiary_Entry's axe selector, or else a computed ancestor-indexed CSS path. Task 1 aligns requirements.md with this.

## Tasks

- [x] 1. Align requirements.md wording with the selector resolution
  - In the Glossary, change the `Utterance` definition so `selector` is present on every Utterance: the matching Bestiary_Entry's axe selector, otherwise a deterministic ancestor-indexed CSS path that resolves to exactly that element in the same Document.
  - Add R1.10 under Requirement 1: THE A11y_Walk SHALL set a non-empty `selector` on every Utterance, equal to the matching entry's last axe `target` entry when one exists, otherwise a deterministic ancestor-indexed CSS path that resolves to exactly the element that produced the Utterance.
  - Reword R7.7 so it points at R1.10 and no longer implies that some Utterances lack a `selector`. R7.1 keeps working for every spoken element.
  - Keep R3.5 as written. It remains a subset of R1.10.
  - Run `validate_spec_format` on requirements.md and fix any errors.
  - _Requirements: 1.10, 3.5, 7.1, 7.7_

- [x] 2. Implement the timer fallback duration function
  - [x] 2.1 Create `src/core/timerFallback.ts`
    - Export `timerFallbackMs(wordCount: number, rate: number): number` implementing `Math.max(1200, (60000 / (150 * rate)) * Math.max(1, wordCount))`.
    - Keep it pure. No React, no DOM, no `src/ui` imports.
    - _Requirements: 9.2, 9.8, 11.7_

  - [x] 2.2 Write property test for `timerFallbackMs`
    - Create `src/core/timerFallback.test.ts` using fast-check, at least 100 runs.
    - **Property 7: Timer fallback duration is bounded and monotonic**
    - Generate `rate` in 0.5–2 and `wordCount` in 1–500. Assert the result is at least 1200. Sample two rates per run and assert the result does not increase as the rate increases.
    - Add one example test: a 1-word utterance at rate 1 gives 1200.
    - **Validates: Requirements 9.8, 11.7**

- [x] 3. Implement the accessibility-tree walk
  - [x] 3.1 Create `src/core/a11yWalk.ts` with types, traversal and selectors
    - Export `WalkMode`, `Utterance` and `a11yWalk(doc, entries, mode)`.
    - Import only `dom-accessibility-api` and `./bestiary.js` types. No React, no `src/ui` imports, no `Date.now`, no `Math.random`.
    - Build a `Map<Element, BestiaryEntry>` from `entry.selectors.at(-1)` resolved against `doc`. Wrap each `querySelector` in try/catch and skip invalid or non-matching selectors with a code comment explaining the skip.
    - Walk `doc.body` depth-first in reading order. Skip subtrees with `hidden`, `aria-hidden="true"`, or inline `display:none` / `visibility:hidden`.
    - Emit `text` utterances for non-whitespace text outside named controls, with whitespace collapsed.
    - Compute role with `getRole`, falling back to the explicit `role` attribute. Compute the accessible name with `computeAccessibleName`. Set `name` to `''` when absent.
    - Set `earId` from the matching entry and leave it undefined otherwise.
    - Set `selector` on every Utterance: the entry's axe selector when matched, otherwise an ancestor-indexed CSS path such as `body > div:nth-child(2) > p:nth-child(1)`.
    - Document the precondition in a docstring: the Document must be attached to a window, because `computeAccessibleName` throws `no window available` otherwise.
    - Never mutate `doc`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.10, 3.1, 3.3, 3.4, 3.5, 3.7, 11.1_

  - [x] 3.2 Add spoken-text construction and healed mode to `a11yWalk.ts`
    - Implement the `as-met` rules: unnamed `img` with a usable file name gives `image, IMG_4471 dot jpg`, unnamed `img` with none gives `image`, unnamed link gives `link`, unnamed button gives `button`, unnamed text input or textarea gives `edit text`, and named controls give `role, name`.
    - Make `img alt=""` produce no Utterance in either mode.
    - File-name extraction: reject `data:` URIs and values with no path segment. Take the last `/` segment. Replace `.` with ` dot `. Replace any other character outside `[A-Za-z0-9_-]` with a space. Collapse whitespace.
    - Implement `healed` mode: named controls are spoken as `role, name`. Unnamed controls use the fallback chain `title`, then `placeholder`, then the image file name, then the bare role word.
    - Strip tag-like `<[^>]*>` runs from attribute-derived strings (`alt`, `title`, `placeholder`, `src`) before use. Pass every `text` through one `collapseWhitespace(...).trim()` helper. Never emit an empty `text`.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 4.1, 4.3, 4.4, 5.1, 5.2, 5.3_

  - [x] 3.3 Write unit tests for `a11yWalk`
    - Create `src/core/a11yWalk.test.ts`, with documents built the way `audit.test.ts` builds them (`document.implementation.createHTMLDocument`).
    - Cover one case per rule in the text-construction table: unnamed img with and without a usable file name, `alt=""`, `data:` URI and path-less `src`, special-character replacement, unnamed a/button/input/textarea, and named control.
    - Cover heading and landmark role detection, and an explicit `role="button"` on a `div`.
    - Cover hidden-subtree exclusion via `hidden`, `aria-hidden` and inline `display:none`.
    - Cover the healed fallback order: `title`, then `placeholder`, then file name, then role word.
    - Cover `earId`/`selector` attachment, an entry whose selector matches nothing being ignored, and `earId` kept in `healed` mode.
    - Cover R1.10: every Utterance has a non-empty `selector`, and `doc.querySelectorAll(selector)` returns exactly the element that produced it.
    - Cover the case where `getRole` returns null.
    - _Requirements: 1.5, 1.6, 1.7, 1.10, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 3.1, 3.3, 3.4, 3.5, 3.7, 4.4, 5.1, 5.2, 5.3_

  - [x] 3.4 Write property test for walk determinism
    - Create `src/core/a11yWalk.props.test.ts` with a shared fast-check arbitrary that builds small random DOM trees (headings, links, buttons, inputs, images with and without alt, nested divs, hidden wrappers) and a helper that turns them into a jsdom Document. At least 100 runs.
    - **Property 1: Walk determinism**
    - Run the walk twice per mode and assert deep equality.
    - **Validates: Requirements 1.8, 11.6**

  - [x] 3.5 Write property test for walk purity and round trip
    - Append to `src/core/a11yWalk.props.test.ts`.
    - **Property 2: Walk is side-effect-free**
    - Assert `doc.documentElement.outerHTML` is unchanged after the walk. Assert that serializing, re-parsing and re-walking yields the same Utterance sequence.
    - **Validates: Requirements 1.4, 1.9**

  - [x] 3.6 Write property test for violation coverage
    - Append to `src/core/a11yWalk.props.test.ts`.
    - **Property 3: Violation coverage**
    - Generate documents with a random subset of `image-alt`, `link-name`, `button-name` and `label` triggering elements. Run the real `audit()` and `mapViolations()` (jsdom plus axe, as `audit.test.ts` does), then `a11yWalk`. Assert every spoken violating element's `earId` appears. Use a reduced `numRuns` if axe is slow, and say so in a comment.
    - **Validates: Requirements 3.2, 11.6**

  - [x] 3.7 Write property test for no invented EARS IDs
    - Append to `src/core/a11yWalk.props.test.ts`.
    - **Property 4: No invented EARS IDs**
    - Assert every Utterance `earId` is a member of `entries.map(e => e.earId)`.
    - **Validates: Requirements 3.6, 11.6**

  - [x] 3.8 Write property test for no raw markup in spoken text
    - Append to `src/core/a11yWalk.props.test.ts`.
    - **Property 5: No raw markup in spoken text**
    - Bias text nodes and attribute values (`alt`, `title`, `placeholder`, `src`) toward tag-like strings. Assert no Utterance `text` matches `/<[a-zA-Z/!]/`, and that every `text` is trimmed, non-empty and free of consecutive whitespace.
    - **Validates: Requirements 4.2, 4.4, 11.6**

  - [x] 3.9 Write property test for healed-mode monotonicity
    - Append to `src/core/a11yWalk.props.test.ts`.
    - **Property 6: Healed mode never speaks fewer things than warranted**
    - Assert `healed.length >= asMet.length - countOfAltEmptyImages`.
    - **Validates: Requirements 5.7**

- [x] 4. Checkpoint - Core complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Expose the Twin document from MirrorFrame
  - [x] 5.1 Add `onTwinReady` to `src/ui/MirrorFrame.tsx`
    - Add an optional `onTwinReady?: (doc: Document) => void` prop, called from the Twin `SafeFrame`'s existing `onLoad`, mirroring `onLivingReady`.
    - Change no other prop or behavior. Leave the sandbox as `allow-same-origin` only.
    - _Requirements: 6.3, 7.9, 11.3_

  - [x] 5.2 Add a unit test for `onTwinReady`
    - In `src/ui/MirrorFrame.test.tsx`, assert the callback fires with the Twin's `contentDocument` after load. Assert the Twin iframe's `sandbox` attribute is still exactly `allow-same-origin`.
    - _Requirements: 7.9, 11.3_

- [x] 6. Build the VoicePlayer
  - [x] 6.1 Create the `VoicePlayer` shell, captions and approximation label
    - Create `src/ui/VoicePlayer.tsx` and `src/ui/VoicePlayer.module.css`. Use only CSS Modules and custom properties from `tokens.css`.
    - Props: `getTwinDocument`, `entries`, `phase`, `reducedMotion`, `onSliderFloor`.
    - Render nothing when `phase` is not `audited`.
    - In `audited`, render a role `group` containing a "Hear it" button, the Approximation_Label with the exact R10.1 text, and `aria-describedby` on the group pointing at the label. The label is visible without interaction.
    - On "Hear it", read `getTwinDocument()` and call `a11yWalk(doc, entries, mode)`. If the Document is null or the walk throws, show a message that names the failure and tells the visitor to reveal the page again, and start no playback.
    - For zero Utterances, show "Nothing on this page reaches the speech voice. Try a page with visible content."
    - Render the Caption_Line inside an `aria-hidden="true"` container as a plain React text child (no `dangerouslySetInnerHTML`). Show "End of page" after the final Utterance.
    - Keep copy free of "accessible", "compliant", "certified", brand names and arrow suffixes.
    - Keep the `idle | playing | paused | stopped` state machine, `mode`, `utterances`, `index` and `rate` in state.
    - _Requirements: 4.5, 6.1, 6.2, 6.3, 6.5, 6.6, 6.7, 6.8, 10.1, 10.2, 10.3, 10.4, 10.6, 10.7, 10.8, 11.4, 11.5_

  - [x] 6.2 Add speech engine selection, playback loop and timer fallback
    - Feature-detect `window.speechSynthesis` and `SpeechSynthesisUtterance`. Wait for `voiceschanged` or 1000 ms. If there is no API or no voice, use the timer path driven by `timerFallbackMs(wordCount, rate)`.
    - Prefer a voice matching `document.documentElement.lang` with `localService === true`. Make no network request.
    - Speak each Utterance with one `SpeechSynthesisUtterance`. Call `speechSynthesis.cancel()` before each `speak()`. Advance on `end`.
    - Treat `canceled` and `interrupted` errors as expected. For any other `error`, stop and show a message naming `event.error` and telling the visitor to press "Hear it" to try again.
    - Show `<p role="status">` with "Voice is unavailable in this browser. Captions will keep going without sound." only while the fallback is active.
    - _Requirements: 6.4, 6.9, 6.10, 9.1, 9.2, 9.3, 9.5, 9.6, 9.7, 11.2_

  - [x] 6.3 Add the spoken highlight to `VoicePlayer.tsx`
    - Export `setSpokenHighlight(doc, selector | null, { reducedMotion })`. It removes the previous `data-dg-spoken` attribute before setting the next, and injects or updates one `<style id="dg-spoken-style">` in the Twin Document, alongside `haunt.ts`'s `dg-haunt` style.
    - Use an outline colour pair with at least 3:1 contrast against `--tarnish` and `--silver`. Limit the transition to 200 ms unless `reducedMotion` is true, in which case use a static outline.
    - Call `scrollIntoView` only when the element is outside the viewport, with `behavior: reducedMotion ? 'auto' : 'smooth'`.
    - When the element sits behind the living side, call `onSliderFloor(35)`.
    - Clear the highlight on stop and on end.
    - Write only to the live `contentDocument`. Never alter `cleanHtml` or `srcDoc`.
    - Call the helper for every current Utterance, since all Utterances have a selector under R1.10.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10_

  - [x] 6.4 Add playback controls and the healed toggle to `VoicePlayer.tsx`
    - Add "Pause" while playing, "Resume" while paused, and "Stop" while playing or paused. Each control's accessible name equals its visible label.
    - Add the "Speaking rate" control with 0.5–2 in steps of 0.25, default 1. A rate change applies to the next Utterance only.
    - Escape inside the control group acts as Stop while playing or paused.
    - Keep focus on the activated control, or on its replacement when "Pause" and "Resume" swap, using a shared ref position.
    - Add the "Hear it healed" toggle with `aria-pressed` true while `healed`. Switching mode stops playback, resets `index` to 0 and recomputes Utterances from the same Document. Show a text note beside it saying healed speech is an illustration and any fallback name needs human review.
    - Make every control keyboard operable with a visible focus indicator, using styles from `VoicePlayer.module.css`.
    - _Requirements: 5.4, 5.5, 5.6, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 8.11, 8.12, 9.4, 10.5, 10.8_

  - [x] 6.5 Add teardown to `VoicePlayer.tsx`
    - Cancel speech, clear the highlight and clear any pending timer when `phase` leaves `audited`, when the audited page changes, and on unmount.
    - _Requirements: 8.13, 8.14_

  - [x] 6.6 Write unit tests for `VoicePlayer`
    - Create `src/ui/VoicePlayer.test.tsx` (Testing Library, jsdom, stubbed `speechSynthesis` and `SpeechSynthesisUtterance`).
    - Cover "Hear it" visible only in `audited`, the zero-utterance message, the walk-failure message, and `aria-hidden` on the caption container.
    - Cover the at-most-one-queued-utterance invariant (cancel before speak), non-benign error message, and "End of page" on completion.
    - Cover Pause, Resume and Stop transitions with focus retention, and Escape acting as Stop.
    - Cover the rate control's bounds and default, the approximation label text, and `aria-describedby`.
    - Cover the healed toggle's `aria-pressed` and note.
    - Cover the fallback note with `role="status"` when speech is stubbed absent. With fake timers, check timer-driven advance matches `timerFallbackMs`.
    - Cover teardown on unmount and on phase change by spying on `cancel`.
    - Include a copy check that no UI string contains "accessible", "compliant" or "certified".
    - _Requirements: 4.5, 6.1, 6.2, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.10, 8.11, 8.12, 8.13, 8.14, 9.2, 9.3, 9.7, 10.1, 10.2, 10.4_

  - [x] 6.7 Write unit tests for the spoken highlight
    - Create `src/ui/VoicePlayer.highlight.test.tsx`.
    - Assert the `data-dg-spoken` attribute moves between elements and never sits on two at once, and is cleared on stop and end.
    - Assert `scrollIntoView` gets `behavior: 'auto'` under stubbed `prefers-reduced-motion: reduce` and `'smooth'` otherwise.
    - Assert `onSliderFloor(35)` is called when the element is behind the living side.
    - Assert the Twin iframe `srcdoc` and `sandbox` are unchanged after highlighting.
    - Assert the outline colour pair meets 3:1 against `--tarnish` and `--silver`.
    - _Requirements: 7.2, 7.3, 7.5, 7.6, 7.8, 7.9, 7.10_

- [x] 7. Wire VoicePlayer into the app
  - In `src/App.tsx`, track `twinDoc: Document | null`, set from `MirrorFrame`'s `onTwinReady` and reset to `null` on each new reveal using the existing `runId` guard.
  - Render `<VoicePlayer>` in the verdict area while `state.phase === 'audited'`, passing `entries`, `phase`, `getTwinDocument`, a `reducedMotion` value from a `matchMedia('(prefers-reduced-motion: reduce)')` hook, and the existing slider setter as `onSliderFloor`.
  - Keep the HonestyNote visible after playback ends.
  - Add no network call and no new iframe permission.
  - _Requirements: 6.1, 6.2, 6.3, 7.10, 8.13, 10.5, 11.2, 11.3_

- [x] 8. Checkpoint - Feature wired
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Smoke coverage
  - [x] 9.1 Extend `e2e/smoke-demo-audit.spec.ts` with the Possession path
    - Add steps to the existing spec rather than a new spec file, since the project caps smoke tests at three: Reveal a demo page, press "Hear it", expect the Caption_Line to show text, then press "Stop".
    - Assert the approximation label is visible. Do not assert on sound.
    - _Requirements: 6.1, 6.3, 6.5, 8.6, 10.1_

- [ ] 10. Final verification and commit
  - [x] 10.1 Run `npm test`
    - Run `npm test -- --run` and fix any failure. Do not weaken or skip tests.
    - _Requirements: 11.8_

  - [x] 10.2 Run `npm run lint`
    - Fix every lint error without disabling rules.
    - _Requirements: 11.1, 11.8_

  - [x] 10.3 Run `npm run build`
    - Fix any type or build error.
    - _Requirements: 11.8_

  - [-] 10.4 Commit the feature
    - Run `git status` and stage only the files changed for this feature, by name (no `git add -A` or `git add .`). These are the possession-voice spec files, `requirements.md` and `tasks.md`, plus `src/core/a11yWalk.ts`, `src/core/timerFallback.ts`, their test files, `src/ui/VoicePlayer.tsx`, `src/ui/VoicePlayer.module.css`, `src/ui/VoicePlayer.test.tsx`, `src/ui/VoicePlayer.highlight.test.tsx`, `src/ui/MirrorFrame.tsx`, `src/ui/MirrorFrame.test.tsx`, `src/App.tsx` and `e2e/smoke-demo-audit.spec.ts`, whichever of them changed.
    - Commit with a real, descriptive message, for example `Add Possession: spoken walk of the twin with captions, highlight and timer fallback`. Include no AI attribution or co-author trailer.
    - Do not push.
    - _Requirements: 11.8_

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP.
- Each task references specific requirements for traceability.
- Property tests for `a11yWalk` share `src/core/a11yWalk.props.test.ts`, so they are sequenced rather than parallel.
- Highlight code lives in `VoicePlayer.tsx` per the design, so the VoicePlayer tasks are also sequenced.
- Property tests validate universal correctness properties. Unit tests validate specific examples and edge cases.
- Possession is an approximation of a screen reader. No copy may claim a page is accessible or compliant.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2.1", "5.1"] },
    { "id": 1, "tasks": ["2.2", "3.1", "5.2"] },
    { "id": 2, "tasks": ["3.2"] },
    { "id": 3, "tasks": ["3.3", "3.4"] },
    { "id": 4, "tasks": ["3.5"] },
    { "id": 5, "tasks": ["3.6"] },
    { "id": 6, "tasks": ["3.7"] },
    { "id": 7, "tasks": ["3.8"] },
    { "id": 8, "tasks": ["3.9"] },
    { "id": 9, "tasks": ["4"] },
    { "id": 10, "tasks": ["6.1"] },
    { "id": 11, "tasks": ["6.2"] },
    { "id": 12, "tasks": ["6.3"] },
    { "id": 13, "tasks": ["6.4"] },
    { "id": 14, "tasks": ["6.5"] },
    { "id": 15, "tasks": ["6.6", "6.7", "7"] },
    { "id": 16, "tasks": ["8"] },
    { "id": 17, "tasks": ["9.1"] },
    { "id": 18, "tasks": ["10.1"] },
    { "id": 19, "tasks": ["10.2"] },
    { "id": 20, "tasks": ["10.3"] },
    { "id": 21, "tasks": ["10.4"] }
  ]
}
```
