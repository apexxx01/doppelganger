# Design Document

## Overview

Fix each barrier at its source in `index.html`. Verification is automatic: the `ward` checker re-audits the page with axe-core and fails while any criterion below is unmet. Once banished, a barrier is guarded by a Kiro hook so it cannot come back.

## Remediation by barrier

### The Faceless — `button-name` (WCAG 4.1.2)

Add visible text, or aria-label on icon-only buttons, and mark decorative SVG icons aria-hidden="true".

Affected: `.cart`

### The Babbler — `html-has-lang` (WCAG 3.1.1)

Add lang="en" (or the page language) to the <html> element.

Affected: `html`

### The Blind Eye — `image-alt` (WCAG 1.1.1)

Describe what the image shows and why it is there. Never use the file name. AI-written alt text must be reviewed by a person.

Affected: `img[src$="elderberry.jpg"]`, `img[src$="valerian.jpg"]`, `img[src$="ginger.jpg"]`

### The Void Link — `link-name` (WCAG 2.4.4 / 4.1.2)

Put words inside the link, or aria-label on icon-only links. "Read more" needs context, e.g. "Read more about the harvest supper".

Affected: `a[href$="elderberry"]`, `a[href$="valerian"]`, `a[href$="ginger"]`

## Testing strategy

- `npm run ward -- check index.html` exits 0 only when every criterion is met.
- Property: after a fix, re-auditing never reports a banished EARS ID again (enforced by the ward hook).
- Colour contrast needs a real browser; verify it with the Doppelgänger mirror or Playwright.
