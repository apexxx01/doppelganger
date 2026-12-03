# Implementation Plan

- [x] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** - Mirror viewport is keyboard-focusable
  - Bug condition: `isBugCondition(X)` where `X.isScrollable = true AND X.tabIndex < 0 AND NOT X.containsFocusableDescendant`
  - Regression test in `src/ui/MirrorFrame.test.tsx`, block "mirror viewport is keyboard-focusable (axe scrollable-region-focusable, WCAG 2.1.1)"
  - Renders `MirrorFrame` with `cleanHtml="<p>Hello</p>"`, no entries, `label="a bakery page"` and a ref object
  - Finds the region with `getByRole('region', { name: 'Mirror showing a bakery page' })`
  - Asserts `region.tabIndex` is 0, `ref.current` is that element, and after `ref.current?.focus()` it is `document.activeElement`
  - Counterexample on the original code: `tabIndex` reads -1, Tab skips the viewport, and axe reports `scrollable-region-focusable`
  - The test does not cover the CSS focus style or the real axe result (jsdom does not paint or evaluate `:focus-visible`); those are tasks 4.1 to 4.3
  - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.4_

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - Mirror and Bestiary behavior outside the defect
  - Non-bug condition: pointer interaction, slider use, Bestiary selection logic, layout and rendering of the page, twin and marks
  - The existing fast-check property in `MirrorFrame.test.tsx` (monster mark count equals entry count) is the preservation check for marks
  - `BestiaryRail.test.tsx` and `CrackSlider.test.tsx` cover selection toggling, slider clamping and slider keys
  - The new region lookup by role and name also covers the unchanged accessible name
  - No new property-based test was added: the diff is one attribute and one CSS rule
  - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 3. Fix for non-focusable mirror viewport

  - [x] 3.1 Implement the fix
    - `src/ui/MirrorFrame.tsx`: viewport `div` `tabIndex={-1}` changed to `tabIndex={0}`; `role="region"` and `aria-label` unchanged
    - `src/ui/MirrorFrame.module.css`: `.viewport:focus-visible` inset `box-shadow` replaced by `outline: 3px solid var(--oxblood); outline-offset: -3px;`; base `.viewport` keeps `outline: none`
    - Committed as `ed0e468`
    - _Bug_Condition: isBugCondition(X) where X.isScrollable = true AND X.tabIndex < 0 AND NOT X.containsFocusableDescendant_
    - _Expected_Behavior: result.tabIndex = 0 AND role = "region" AND ariaLabel = "Mirror showing " + label AND hasVisibleFocusStyle AND acceptsProgrammaticFocus_
    - _Preservation: region name and role, Bestiary selection and slider clamp, slider behavior, mirror layout, no ring on pointer focus_
    - _Requirements: 2.1, 2.2, 2.4, 3.1, 3.2, 3.3, 3.4, 3.5_

  - [x] 3.2 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Mirror viewport is keyboard-focusable
    - Re-ran the same regression test from task 1 as part of `npm test`; it passes
    - _Requirements: 2.1, 2.4_

  - [x] 3.3 Verify preservation tests still pass
    - **Property 2: Preservation** - Mirror and Bestiary behavior outside the defect
    - `npm test` passes, including the existing MirrorFrame, BestiaryRail and CrackSlider tests
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

  - [x] 3.4 Run delivery checks and commit
    - `npm test` passes
    - `npm run lint` passes
    - Committed as `ed0e468`

- [ ] 4. Verify the fix in a real browser (not yet done)
  - jsdom cannot evaluate axe's scroll checks, `:focus-visible` or painting order, so these checks need Chromium with a demo page loaded
  - Do not describe the result as "accessible" or "compliant"; automated checks catch only part of WCAG

  - [ ] 4.1 Re-run axe-core against the fixed build
    - Run axe-core in Chromium on the built app (for example `npm run build`, then the preview server)
    - Confirm `scrollable-region-focusable` is no longer reported for the viewport
    - Record any other violations found; do not fold them into this fix
    - Until this passes, requirement 2.3 is unverified
    - _Requirements: 2.3_

  - [ ] 4.2 Visually check the focus ring over the iframes
    - Tab to the mirror with a demo page loaded and confirm the oxblood ring is visible over the living-page iframe, the twin layer and the arch corners
    - Risk: `.viewport`, `.stage` and `.twinLayer` are positioned, so positioned children may paint over the outline
    - If the ring is covered, fall back to an overlay pseudo-element above the iframes (for example `.viewport::after` with `pointer-events: none` and a stacking order above `.stage`), keeping `:focus-visible` as the only trigger
    - Also select a monster in the Bestiary rail and note how the programmatic focus ring looks
    - After any CSS change, re-run `npm test` and `npm run lint`
    - _Requirements: 2.2, 2.4_

  - [ ] 4.3 Confirm pointer focus draws no ring and keyboard scrolling works
    - Click inside the mirror with a mouse and confirm no focus ring appears (3.5)
    - With the viewport focused by Tab, confirm arrow, Page Up/Down, Home and End scroll it (2.2)
    - _Requirements: 2.2, 3.5_

- [ ] 5. Checkpoint - Ensure all tests pass
  - Ensure `npm test` and `npm run lint` pass after any change from task 4.2
  - Update `design.md` Verification status once tasks 4.1 to 4.3 are done
  - Ask the user if questions arise
