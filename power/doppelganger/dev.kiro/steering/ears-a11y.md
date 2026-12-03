# EARS accessibility requirements

Doppelgänger writes each detectable accessibility barrier as one EARS requirement. This file explains how to write one, how to read one, and what a passing check does and does not tell you.

## The EARS_ID

Every requirement carries an EARS_ID of the form `DG-<rule>-<n>`.

- `<rule>` is the axe rule ID in lower case, such as `image-alt`, `label`, `link-name`, `button-name`, `html-has-lang` or `color-contrast`.
- `<n>` is a number starting at 1, counted within that rule.
- The ID matches `DG-[a-z0-9-]+-[0-9]+`.

Each requirement carries **exactly one** EARS_ID. Never put two IDs on one requirement, and never reuse an ID for a different element. If one rule fails on three elements, write three requirements: `DG-image-alt-1`, `DG-image-alt-2`, `DG-image-alt-3`.

Quote the EARS_ID everywhere the requirement shows up:

- In the requirement itself, as a bold prefix.
- In task titles, for example `Banish DG-image-alt-1: The Blind Eye at img.hero`.
- In the `_Requirements:_` line of each task.
- In every ward message, so a failing change names the barrier it brought back.

## How to write a requirement

1. Pick the EARS pattern that matches the situation (see the examples below).
2. Name the element, using a selector and the source file.
3. State the observable result in terms code can check: an attribute, an accessible name, an axe rule result, an exit code.
4. Add the EARS_ID as the bold prefix.
5. Describe the barrier as a fault in the page. The barrier is the monster. Never describe a user or a disability as the problem.

Template: `**DG-<rule>-<n>** — <EARS sentence>.`

## How to read a requirement

Read left to right:

1. The bold `DG-<rule>-<n>` tells you which axe rule and which numbered instance.
2. The leading keyword (`THE SYSTEM SHALL`, `WHEN`, `WHILE`, `IF … THEN`) tells you when the requirement applies.
3. The element selector tells you where to look.
4. The `SHALL` clause tells you the result to produce.
5. The final check is the ward: it re-runs the axe rule and must no longer report that EARS_ID.

## Examples, one per EARS pattern

These are the patterns that apply to accessibility barriers.

### Ubiquitous: THE SYSTEM SHALL

Applies to a property that must always hold.

> **DG-image-alt-1** — THE SYSTEM SHALL make the element matching `img.hero` in `index.html` have meaningful alternative text written by a human, or `alt=""` if it is purely decorative.

### Event-driven: WHEN … THE SYSTEM SHALL

Applies to behaviour that follows a trigger.

> **DG-button-name-1** — WHEN the page loads, THE SYSTEM SHALL expose an accessible name that says what the element matching `button.menu` does.

### State-driven: WHILE … THE SYSTEM SHALL

Applies to behaviour that must hold during a state.

> **DG-color-contrast-1** — WHILE the element matching `p.notice` is displayed, THE SYSTEM SHALL render its text with a contrast ratio of at least 4.5:1 against its background (3:1 for large text).

### Unwanted behaviour: IF … THEN THE SYSTEM SHALL

Applies to a fault condition and the response to it.

> **DG-label-1** — IF the element matching `input#email` has no programmatic label, THEN THE SYSTEM SHALL give it a `<label for>`, a wrapping `<label>`, or `aria-label` / `aria-labelledby`.

The optional-feature pattern (`WHERE …`) and the complex form (`WHILE … WHEN …`) are not used for barrier requirements.

## What a pass means

A passing check means **no detectable barriers of the checked kinds**. It never means the page is "accessible" or "compliant".

Automated checks find only some barriers. A clean result covers the axe rules that ran and nothing else. Never write a requirement, a task, a commit message or a report that says a page is accessible or compliant because a check passed. Say "no detectable barriers of these kinds" instead.
