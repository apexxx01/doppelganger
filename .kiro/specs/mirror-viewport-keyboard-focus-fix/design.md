# Mirror Viewport Keyboard Focus Fix Bugfix Design

## Overview

Doppelgänger audited its own UI with axe-core in Chromium and detected `scrollable-region-focusable` (serious, WCAG 2.1.1 Keyboard). The mirror's scroll container, the `div` with `className={styles.viewport}` in `src/ui/MirrorFrame.tsx`, had `tabIndex={-1}`. It scrolls vertically, but Tab skipped it, so a keyboard user could not scroll the page under audit.

The fix is already implemented and committed as `ed0e468`. It is small and local:

- `tabIndex={-1}` became `tabIndex={0}` on the viewport `div`.
- The `:focus-visible` indicator in `MirrorFrame.module.css` changed from an inset `box-shadow` to a 3px oxblood `outline` with `outline-offset: -3px`.
- `role="region"` and `aria-label` stay as they were.
- A regression test was added to `src/ui/MirrorFrame.test.tsx`.

This removes one detected barrier. Automated checks catch only part of WCAG, so the fix does not make the app "accessible" or "compliant".

**Verification status.** Two checks have not been done and this document does not claim them:

- axe-core has not been re-run in a real browser against the fixed build, so the absence of `scrollable-region-focusable` is not yet confirmed.
- The focus ring has not been looked at over the iframes in a real browser, so its visibility there is not yet confirmed.

## Glossary

- **Bug_Condition (C)**: The viewport is scrollable, has `tabIndex < 0`, and contains no focusable descendant. Tab cannot reach it and axe reports `scrollable-region-focusable`.
- **Property (P)**: The viewport is in the tab order, keeps its region role and accessible name, shows a visible focus indicator on keyboard focus, and still accepts programmatic focus.
- **Preservation**: Behavior outside the bug condition that must not change: the region's name, Bestiary selection logic, slider behavior, mirror layout, and no focus ring on pointer focus.
- **MirrorFrame**: The component in `src/ui/MirrorFrame.tsx`. It forwards a ref to the viewport `div` through `focusRef`.
- **viewport**: The `.viewport` element: `overflow-y: auto`, `height: min(70vh, 720px)`, arch-shaped `border-radius`. It holds the living page, the twin layer and the monster marks.
- **mirrorRef**: The `useRef<HTMLDivElement>` in `src/App.tsx` that is passed to `MirrorFrame` as `ref`.
- **`:focus-visible`**: The pseudo-class that matches keyboard-driven focus. It is the browser's heuristic and generally does not match pointer clicks on a non-input element.

## Bug Details

### Bug Condition

The viewport is a scroll container whose only content is the stage, which holds sandboxed iframes and non-interactive marks. Content inside an iframe does not count as a focusable descendant of the viewport for axe's rule. With `tabIndex={-1}` the element could be focused by script, but it was never in the Tab sequence. Keyboard users therefore had no way to put focus on the scrollable area and use arrow, Page Up/Down, Home and End to scroll it.

**Formal Specification:**
```
FUNCTION isBugCondition(X)
  INPUT: X of type MirrorViewportElement
  OUTPUT: boolean

  RETURN X.isScrollable = true
         AND X.tabIndex < 0
         AND NOT X.containsFocusableDescendant
END FUNCTION
```

### Examples

- A keyboard user tabs from the input controls. Before the fix, focus jumps past the mirror to the next control, and the mirror cannot be scrolled. After the fix, the mirror receives focus and shows the ring.
- axe-core runs on the app in Chromium. Before the fix, it reports `scrollable-region-focusable` for the viewport. After the fix, it should not. This is not yet confirmed (see Overview).
- A user selects a monster in the Bestiary rail. Before and after the fix, `mirrorRef.current?.focus()` moves focus to the viewport. The element was already programmatically focusable with `tabIndex={-1}`, so this path worked before and must keep working.
- A user clicks inside the mirror with a mouse. Before and after the fix, no ring is drawn, because the indicator is limited to `:focus-visible`.
- Edge case: the mirror is in its clouding state (audit running) and has no content yet. The viewport is still in the tab order. This is accepted: the element is a labelled region, and an empty region reached by Tab is a minor cost compared with conditionally changing `tabIndex`.

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- The viewport keeps `role="region"` and the accessible name `Mirror showing <label>` (3.1).
- Selecting a monster in the Bestiary rail still toggles the selected rule and clamps the slider position to at most 30 (3.2).
- The crack slider drags and keys as before, and its focus behavior is unchanged (3.3).
- The living page, twin layer, monster marks and captions keep their layout, arch shape and scroll sizing (3.4).
- Pointer focus on the viewport does not draw a ring (3.5).

**Scope:**
All inputs that are not a keyboard user reaching a non-focusable scroll container are unaffected. This includes:
- Mouse and touch interaction with the mirror.
- The slider, the Bestiary rail buttons, the input controls and the Bind panel.
- Every other component in `src/ui/`.

The expected correct behavior itself is defined in Property 1 below.

## Hypothesized Root Cause

The cause is confirmed by reading the code and by the axe report, not only hypothesized:

1. **Focus-management intent copied into the wrong tab order**: `tabIndex={-1}` was chosen so the Bestiary rail could call `.focus()` on the viewport without adding a tab stop. That satisfied the programmatic path but left a scrollable region unreachable by keyboard. This is the root cause.
2. **No focusable descendant to inherit the role**: The viewport's content is iframes and decorative marks. Nothing inside it is a tab stop, so axe has no focusable child that would excuse the container.
3. **Focus indicator existed but was never used by keyboard users**: The `:focus-visible` rule was present, so the style was only ever seen after a programmatic focus from the rail.

A second, separate weakness was found while fixing this: the original indicator was an inset `box-shadow`, which paints as part of the element's own background. Child content such as the iframes can paint over it. That is why the indicator was changed along with the `tabIndex`, rather than left as it was.

## Correctness Properties

Property 1: Bug Condition - Mirror viewport is keyboard-focusable

_For any_ mirror viewport where the bug condition holds (a scrollable container with `tabIndex < 0` and no focusable descendant), the fixed `MirrorFrame` SHALL render the viewport with `tabIndex` 0, `role="region"` and the accessible name `Mirror showing <label>`, SHALL draw a visible focus indicator when it has keyboard focus, and SHALL accept programmatic focus through the forwarded ref so that it becomes `document.activeElement`.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

Property 2: Preservation - Mirror and Bestiary behavior outside the defect

_For any_ input where the bug condition does NOT hold (pointer interaction, slider use, Bestiary selection logic, layout and rendering of the page, twin and marks), the fixed code SHALL produce the same result as the original code. The viewport name and role stay the same, and pointer focus does not draw a ring.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

## Fix Implementation

### Changes Required

Implemented in commit `ed0e468`.

**File**: `src/ui/MirrorFrame.tsx`

**Element**: the viewport `div` (`ref={focusRef}`, `className={styles.viewport}`)

**Specific Changes**:
1. **Tab order**: `tabIndex={-1}` changed to `tabIndex={0}`. This is the whole behavioral fix.
2. **Semantics kept**: `role="region"` and `aria-label={`Mirror showing ${label}`}` are unchanged. A region with a name is the right landmark for a scrollable, labelled area, and a tab stop on it is announced with that name.

**File**: `src/ui/MirrorFrame.module.css`

**Rule**: `.viewport:focus-visible`

**Specific Changes**:
3. **Focus style**: the inset `box-shadow: inset 0 0 0 3px var(--oxblood)` is replaced by `outline: 3px solid var(--oxblood); outline-offset: -3px;`. The base `.viewport` rule keeps `outline: none`, so the ring only appears under `:focus-visible`.

**File**: `src/ui/MirrorFrame.test.tsx`

**Specific Changes**:
4. **Regression test**: a new `describe` block renders `MirrorFrame` with a ref and asserts the region is tabbable and focusable (details under Testing Strategy).

### Focus-style choice

| Option | Result | Decision |
|---|---|---|
| Inset `box-shadow` (the previous style) | Paints with the element's own background, so child iframes can cover it. The ring could be hidden exactly where users look. | Replaced |
| `outline` with `outline-offset: -3px` | Drawn inside the viewport edge, so the frame's padding does not clip it. Outlines are not part of the box and do not change layout. Follows `border-radius` in current Chromium. | Chosen |
| Positive `outline-offset` (outside the viewport) | Would sit on the decorative frame and be partly clipped or lost against the dark backing. | Rejected |
| Overlay pseudo-element above the iframes | Most certain to be on top, but adds markup/CSS and a stacking decision for a small gain. | Not needed unless the visual check fails |

The 3px oxblood ring (`--oxblood`, #7A2630) uses an existing design-system token. Its contrast against the silver glass (`--silver`/`--quicksilver`) is high, but its contrast against arbitrary pasted page content has not been measured.

**Known risk, not yet checked.** `.viewport`, `.stage` and `.twinLayer` are positioned elements. A positioned element's outline is painted with its own layer, and positioned children can paint after it. The comment in the CSS says an outline paints above the viewport's own background, and that is accurate for the background. It has not been shown in a browser that the ring stays on top of the iframes and the twin layer at the viewport's edge. The visual check below exists to settle this. If the ring is covered, the fallback is the overlay pseudo-element row in the table above.

### Bestiary rail focus path

1. `BestiaryRail` calls `onSelect(ruleId)` when a monster is chosen.
2. In `src/App.tsx`, the `onSelect` handler updates state with `setState`: it toggles `selectedRuleId` and sets `sliderPosition` to `Math.min(s.sliderPosition, 30)`. It then calls `mirrorRef.current?.focus()`.
3. `mirrorRef` is passed as `ref` to `MirrorFrame`, which forwards it to the viewport `div`.

`tabIndex={0}` does not change this path. A `div` with any numeric `tabIndex` can be focused by script, so the call works before and after the fix. Because the focus arrives from a script call after a keyboard or pointer activation of a rail button, the browser's `:focus-visible` heuristic usually draws the ring after keyboard use and not after a mouse click. This depends on the browser and has not been checked here.

One behavior to be aware of: with the viewport now a tab stop, a user can Tab back to it at any time, not only after choosing a monster. That is intended.

## Testing Strategy

### Validation Approach

The bug is a single attribute and a style change, so the strategy is a focused regression test plus the existing suite for preservation, followed by two browser checks that have not yet been run.

### Exploratory Bug Condition Checking

**Goal**: Show the defect on the unfixed code and confirm the root cause.

**Test Plan**: Run the new regression test against the code from before `ed0e468`.

**Test Cases**:
1. **Tab order test**: `region.tabIndex` is asserted to be 0 (fails on unfixed code, where it is -1).
2. **axe in a browser**: run axe-core on the unfixed build in Chromium and observe `scrollable-region-focusable`. This is how the bug was found, and it was done before the fix.

**Expected Counterexamples**:
- `tabIndex` reads -1 and the region is skipped by Tab.
- axe reports `scrollable-region-focusable` for the viewport.

### Fix Checking

**Goal**: Verify that for all inputs where the bug condition holds, the fixed component behaves as specified.

**Pseudocode:**
```
FOR ALL X WHERE isBugCondition(X) DO
  result := MirrorFrame_fixed(X)
  ASSERT result.tabIndex = 0
     AND result.role = "region"
     AND result.ariaLabel = "Mirror showing " + label
     AND result.hasVisibleFocusStyle
     AND result.acceptsProgrammaticFocus
END FOR
```

### Preservation Checking

**Goal**: Verify that for all inputs where the bug condition does NOT hold, behavior is unchanged.

**Pseudocode:**
```
FOR ALL X WHERE NOT isBugCondition(X) DO
  ASSERT MirrorFrame_original(X) = MirrorFrame_fixed(X)
END FOR
```

**Testing Approach**: The diff touches one attribute and one CSS rule, so the existing component and property tests are the preservation check. Property-based generation would add little for this change, and none was added.

**Test Cases**:
1. **Monster mark count**: the existing property test (monster mark count matches entry count) in `MirrorFrame.test.tsx` continues to pass.
2. **Rail and slider tests**: `BestiaryRail.test.tsx` and `CrackSlider.test.tsx` continue to pass.
3. **Region name**: the new test looks the region up by role and name, which also covers 3.1.

### Unit Tests

Implemented in `src/ui/MirrorFrame.test.tsx`, in the block "mirror viewport is keyboard-focusable (axe scrollable-region-focusable, WCAG 2.1.1)":

- Renders `MirrorFrame` with `cleanHtml="<p>Hello</p>"`, no entries, `label="a bakery page"`, and a ref object.
- Finds the element with `getByRole('region', { name: 'Mirror showing a bakery page' })`.
- Asserts `region.tabIndex` is 0, that `ref.current` is that element, and that after `ref.current?.focus()` it is `document.activeElement`.

What this test does not cover: the CSS focus style (jsdom does not evaluate `:focus-visible` or paint), and the actual axe result.

### Property-Based Tests

No new property-based test. The existing fast-check property (monster mark count equals entry count) stays as the preservation check for the mirror's marks.

### Integration Tests

- **Real-browser axe run (not done)**: run axe-core in Chromium against the fixed build and confirm `scrollable-region-focusable` no longer appears. Until this is done, requirement 2.3 is not verified.
- **Visual check of the focus ring (not done)**: Tab to the mirror in a real browser with a demo page loaded, and confirm the oxblood ring is visible over the iframes, the twin layer and the arch corners. Also click inside the mirror to confirm no ring appears for pointer focus (3.5), and select a monster in the rail to see what the programmatic focus looks like. This settles the stacking risk noted under "Focus-style choice".
- **Scroll by keyboard (not done)**: with the viewport focused, confirm arrow, Page Up/Down, Home and End scroll it (2.2).

Delivery checks from the requirements are `npm test` and `npm run lint`.
