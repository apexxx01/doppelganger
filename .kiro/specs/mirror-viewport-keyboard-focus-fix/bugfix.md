# Bugfix Requirements Document

## Introduction

Doppelgänger audited its own UI with axe-core in Chromium and detected a barrier: rule `scrollable-region-focusable` (serious, WCAG 2.1.1 Keyboard). The mirror's scroll container, the `div` with `className={styles.viewport}` in `src/ui/MirrorFrame.tsx`, has `tabIndex={-1}`. It scrolls vertically but cannot be reached with the Tab key, so a keyboard user cannot scroll the page under audit. The container must be keyboard-focusable, show a clear focus indicator, keep its `role="region"` and `aria-label`, and still accept programmatic focus from the Bestiary rail.

This fix removes one detected barrier. Automated checks catch only part of WCAG, so it does not make the app "accessible" or "compliant".

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a keyboard user tabs through the page THEN the system skips the mirror viewport, because it has `tabIndex={-1}` and is not in the tab order
1.2 WHEN a keyboard user wants to scroll the page under audit THEN the system gives no keyboard route to the scrollable viewport, so arrow, Page Up/Down, Home and End keys cannot scroll it
1.3 WHEN axe-core audits the app's own UI in Chromium THEN the system reports a `scrollable-region-focusable` violation (serious, WCAG 2.1.1) for the viewport

### Expected Behavior (Correct)

2.1 WHEN a keyboard user tabs through the page THEN the system SHALL include the mirror viewport in the tab order (`tabIndex={0}`)
2.2 WHEN the viewport has keyboard focus THEN the system SHALL let the user scroll it with the arrow, Page Up/Down, Home and End keys, and SHALL show a clear visible focus indicator defined in `src/ui/MirrorFrame.module.css` that is not hidden by the viewport's child content
2.3 WHEN axe-core audits the app's own UI in Chromium THEN the system SHALL NOT report `scrollable-region-focusable` for the viewport
2.4 WHEN the Bestiary rail selects a monster THEN the system SHALL CONTINUE TO move focus to the viewport programmatically through the forwarded ref (`mirrorRef.current?.focus()`)

### Unchanged Behavior (Regression Prevention)

3.1 WHEN the viewport renders THEN the system SHALL CONTINUE TO expose `role="region"` with the accessible name `Mirror showing <label>`
3.2 WHEN the user selects a monster in the Bestiary rail THEN the system SHALL CONTINUE TO set the selected rule and clamp the slider position as it does today
3.3 WHEN the user drags or keys the crack slider THEN the system SHALL CONTINUE TO move the twin clip and keep slider focus behaviour unchanged
3.4 WHEN the mirror renders THEN the system SHALL CONTINUE TO show the living page, the twin layer, the monster marks and the captions with the same layout, arch shape and scroll sizing
3.5 WHEN the viewport is focused by pointer click THEN the system SHALL CONTINUE TO avoid a distracting focus ring (indicator limited to `:focus-visible`)

### Bug Condition

```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type MirrorViewportElement
  OUTPUT: boolean

  RETURN X.isScrollable = true AND X.tabIndex < 0 AND NOT X.containsFocusableDescendant
END FUNCTION
```

```pascal
// Property: Fix Checking
FOR ALL X WHERE isBugCondition(X) DO
  result ← MirrorFrame'(X)
  ASSERT result.tabIndex = 0
     AND result.role = "region"
     AND result.ariaLabel = "Mirror showing " + label
     AND result.hasVisibleFocusStyle
     AND result.acceptsProgrammaticFocus
END FOR
```

```pascal
// Property: Preservation Checking
FOR ALL X WHERE NOT isBugCondition(X) DO
  ASSERT F(X) = F'(X)
END FOR
```

### Acceptance Test

A regression test in `src/ui/MirrorFrame.test.tsx` SHALL assert that the viewport has `tabIndex` 0, `role="region"` and the `Mirror showing <label>` accessible name, and that calling `focus()` on the forwarded ref makes it `document.activeElement`.

### Delivery (after design and tasks)

Run `npm test` and `npm run lint`, then commit with a short, real message and no AI attribution.
