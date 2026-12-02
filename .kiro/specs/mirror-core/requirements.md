# Requirements Document

## Introduction

Mirror-core is the foundational layer of Doppelgänger. It establishes the project scaffold, three bundled demo pages, safe HTML rendering via sandboxed iframes, the browser-and-Node audit engine, the bestiary mapping from axe-core violations to named monsters, and the full mirror UI: arched frame, crack-slider, bestiary rail, status/honesty line, and input controls.

Speech synthesis, spec export, wards, and the Kiro Power are out of scope; they will have their own specs.

## Glossary

- **Auditor**: The function in `src/core/audit.ts` that accepts a `Document` and returns typed axe-core violations.
- **AuditResult**: The typed array element returned by the Auditor — `{ id, impact, description, nodes: Array<{ target: string[], html: string }> }`.
- **Bestiary_Mapper**: The function `mapViolations` in `src/core/bestiary.ts`.
- **BestiaryEntry**: A mapped violation record — `{ monsterName, ruleId, wcagSC, impact, selectors, elementCount, earId }`.
- **EARS_ID**: A stable identifier of the form `DG-<axe-rule-id>-<n>` assigned per violation instance.
- **Mirror_UI**: The React component that renders the arched frame, crack-slider, living side, twin side, and monster marks.
- **Crack_Slider**: The draggable divider separating the living and twin sides of the Mirror_UI.
- **Bestiary_Rail**: The sidebar listing one entry per violation group (by axe rule).
- **Sanitizer**: DOMPurify used to sanitize pasted or loaded HTML before rendering.
- **Safe_Frame**: The `<iframe sandbox="allow-same-origin" srcdoc=…>` element that renders sanitized HTML.
- **Demo_Page**: One of three bundled static HTML pages in `demo/pages/`.
- **Status_Line**: The single line under the Mirror_UI summarising barrier count and a call to action.
- **Honesty_Note**: The fixed disclaimer that automated checks find only some barriers and a clean mirror is not a certificate.
- **CI_Workflow**: The GitHub Actions workflow that runs lint → test → build on every push and pull request.

---

## Requirements

### Requirement 1: Project Scaffold

**User Story:** As a developer, I want a fully configured project scaffold, so that I can start building features on a consistent, CI-verified foundation.

#### Acceptance Criteria

1. THE Scaffold SHALL include a `vite.config.ts` that configures Vite for a React 18 TypeScript application.
2. THE Scaffold SHALL include a `tsconfig.json` with `"strict": true`, `"noUncheckedIndexedAccess": true`, and `"exactOptionalPropertyTypes": true`.
3. THE Scaffold SHALL include a Vitest configuration that runs all `*.test.ts` and `*.test.tsx` files via `npm test`.
4. THE Scaffold SHALL include a Playwright configuration that runs three smoke-test files via `npm run test:e2e`.
5. THE Scaffold SHALL include an ESLint configuration using `typescript-eslint` strict rules runnable via `npm run lint`.
6. THE Scaffold SHALL contain the directories `src/`, `src/core/`, `src/ui/`, `demo/pages/`, `packages/ward/`, `power/`, `.kiro/`, and a `receipts.json` file at the repository root.
7. THE Scaffold SHALL include an MIT `LICENSE` file at the repository root.
8. THE CI_Workflow SHALL run lint, then test, then build on every push and pull-request event.
9. IF any CI_Workflow step exits with a non-zero code, THEN the CI_Workflow SHALL mark the run as failed and SHALL NOT proceed to subsequent steps.
10. WHEN a developer runs `npm run dev` on a clean clone, THE Scaffold SHALL start the Vite dev server without errors.
11. WHEN a developer runs `npm run build` on a clean clone, THE Scaffold SHALL produce a `dist/` directory without errors.
12. WHEN a developer runs `npm test` on a clean clone, THE Scaffold SHALL execute Vitest and exit with code 0.
13. WHEN a developer runs `npm run lint` on a clean clone, THE Scaffold SHALL execute ESLint and exit with code 0.

---

### Requirement 2: Demo Pages

**User Story:** As a presenter, I want three bundled HTML demo pages that naturally contain common accessibility barriers, so that I can demonstrate Doppelgänger without relying on third-party sites.

#### Acceptance Criteria

1. THE Scaffold SHALL contain exactly three Demo_Page files at `demo/pages/bakery.html`, `demo/pages/newsletter.html`, and `demo/pages/events.html`.
2. Each Demo_Page SHALL be a complete, valid HTML5 document loadable standalone as a file or via `srcdoc`.
3. Each Demo_Page SHALL contain at least one instance each of the following barrier types: `color-contrast`, `image-alt`, `label`, `link-name`, and `button-name`.
4. At least one Demo_Page SHALL contain a `html-has-lang` barrier (the `<html>` element lacks a `lang` attribute or has an empty one).
5. Each Demo_Page SHALL represent a realistic, plausible site (bakery landing page, newsletter sign-up, small events listing) with no exaggerated or artificial markup.
6. No Demo_Page SHALL contain third-party brand names, logos, or trademarked terms.
7. WHEN a Demo_Page is loaded into the Safe_Frame, THE Auditor SHALL detect at least four distinct axe rule violations on that page.

---

### Requirement 3: Safe HTML Render

**User Story:** As a user, I want to paste arbitrary HTML and see it rendered safely, so that the app never executes untrusted scripts on my behalf.

#### Acceptance Criteria

1. WHEN HTML is submitted for rendering, THE Sanitizer SHALL process the HTML with DOMPurify before any other use.
2. THE Safe_Frame SHALL render sanitized HTML using `<iframe sandbox="allow-same-origin" srcdoc=…>` exclusively; the `allow-scripts` sandbox keyword SHALL never appear on the Safe_Frame.
3. WHEN a Demo_Page is loaded, THE Mirror_UI SHALL route it through the same Safe_Frame path as pasted HTML.
4. THE Sanitizer SHALL be idempotent: `sanitize(sanitize(html))` SHALL equal `sanitize(html)` for any string input. *(Property: idempotence — verify with fast-check over arbitrary strings.)*
5. THE Sanitizer SHALL produce output that contains no `<script` substring for any string input. *(Property: no-scripts — verify with fast-check over arbitrary strings.)*
6. THE Sanitizer SHALL produce output that contains no attribute matching the pattern `\s+on\w+=` for any string input. *(Property: no-event-handlers — verify with fast-check over arbitrary strings.)*

---

### Requirement 4: Audit Engine

**User Story:** As a developer, I want a pure audit function that runs both in the browser and under jsdom in tests, so that core logic can be verified without a browser.

#### Acceptance Criteria

1. THE Auditor SHALL accept a `Document` parameter and return a `Promise<AuditResult[]>`.
2. THE Auditor SHALL use the axe-core browser build when called in a browser context and the axe-core Node build when called in a jsdom context.
3. THE Auditor SHALL return an array where each element contains `id` (string), `impact` (string), `description` (string), and `nodes` (array of `{ target: string[], html: string }`).
4. IF axe-core throws or rejects, THEN THE Auditor SHALL reject with an `Error` whose `message` describes the failure and instructs the user on the next step.
5. THE Auditor SHALL not mutate any property of the passed `Document` or any global object.
6. WHEN THE Auditor is called twice with the same `Document` in the same state, THE Auditor SHALL return arrays whose elements have identical `id`, `impact`, and `node.target` values in the same order. *(Property: audit determinism — verify with fast-check by constructing synthetic Documents.)*

---

### Requirement 5: Bestiary Mapping

**User Story:** As a developer, I want a pure function that maps axe violations to bestiary monsters with stable EARS IDs, so that every violation is named, counted, and consistently identified across renders.

#### Acceptance Criteria

1. THE Bestiary_Mapper SHALL accept an `AuditResult[]` and return a `BestiaryEntry[]`.
2. Each BestiaryEntry SHALL contain: `monsterName` (string), `ruleId` (string), `wcagSC` (string), `impact` (string), `selectors` (string[]), `elementCount` (number), and `earId` (string of the form `DG-<ruleId>-<n>`).
3. THE Bestiary_Mapper SHALL assign the following monster names for the corresponding rule IDs: `color-contrast` → "The Fading"; `image-alt` → "The Blind Eye"; `label` → "The Nameless"; `link-name` → "The Void Link"; `button-name` → "The Faceless"; `html-has-lang` → "The Babbler"; any other rule → "The Wraith".
4. THE Bestiary_Mapper SHALL assign EARS_IDs by sorting violations first by `ruleId` lexicographically, then by DOM order within that rule, numbering from 1.
5. THE Bestiary_Mapper SHALL be deterministic: calling it twice with the same `AuditResult[]` SHALL return a JSON-serialisable output that is byte-identical both times. *(Property: bestiary determinism — verify with fast-check.)*
6. THE Bestiary_Mapper SHALL produce output where no two BestiaryEntry objects share the same `earId`. *(Property: ID uniqueness — verify with fast-check.)*
7. THE Bestiary_Mapper SHALL be a pure function: it SHALL not call `Date.now`, `Math.random`, or any DOM global that is not passed as a parameter.

---

### Requirement 6: Mirror UI

**User Story:** As a user, I want to see the real page and its evil twin side-by-side in an arched mirror frame, so that the contrast between accessible and inaccessible experience is immediately visible.

#### Acceptance Criteria

1. THE Mirror_UI SHALL render an arched frame containing a living side (real page) and a twin side (evil copy).
2. THE Mirror_UI SHALL render a Crack_Slider dividing the living and twin sides, draggable to any integer position from 0 to 100.
3. THE Crack_Slider SHALL expose `role="slider"`, `aria-valuemin="0"`, `aria-valuemax="100"`, `aria-label`, and `aria-valuenow` set to the current integer position.
4. WHEN the Crack_Slider has keyboard focus and the user presses ArrowRight, THE Crack_Slider SHALL increase `aria-valuenow` by 1 (capped at 100).
5. WHEN the Crack_Slider has keyboard focus and the user presses ArrowLeft, THE Crack_Slider SHALL decrease `aria-valuenow` by 1 (floored at 0).
6. WHEN the Crack_Slider has keyboard focus and the user presses Home, THE Crack_Slider SHALL set `aria-valuenow` to 0.
7. WHEN the Crack_Slider has keyboard focus and the user presses End, THE Crack_Slider SHALL set `aria-valuenow` to 100.
8. WHEN the Crack_Slider moves, THE Mirror_UI SHALL update `aria-valuenow` to the current integer position within the same render cycle.
9. THE twin side SHALL apply a visual desaturation filter and a `--foxing` colour overlay to distinguish it from the living side.
10. WHEN THE Bestiary_Mapper has produced BestiaryEntry objects, THE Mirror_UI SHALL render one monster mark overlay per BestiaryEntry, positioned at the bounding box of the corresponding failing element on the twin side.

---

### Requirement 7: Bestiary Rail

**User Story:** As a user, I want a sidebar listing every named monster with its details, so that I can understand each barrier and navigate between them.

#### Acceptance Criteria

1. THE Bestiary_Rail SHALL render one entry per distinct axe rule ID present in the current BestiaryEntry list.
2. Each Bestiary_Rail entry SHALL display: monster name, a plain-language description of what the barrier does, the axe rule ID, the WCAG SC, element count, and EARS_ID.
3. WHEN a Bestiary_Rail entry is selected, THE Mirror_UI SHALL highlight the monster marks associated with that rule ID.
4. WHEN a Bestiary_Rail entry is selected, THE Mirror_UI SHALL move focus to the mirror area to support keyboard navigation without a mouse.
5. THE Bestiary_Rail SHALL be navigable by keyboard: each entry SHALL be focusable and activatable with Enter or Space.

---

### Requirement 8: Status Line and Honesty Note

**User Story:** As a user, I want a summary of barrier count and a permanent honesty note, so that I am never misled about the completeness of automated checking.

#### Acceptance Criteria

1. THE Status_Line SHALL appear directly below the Mirror_UI and SHALL display the total barrier count and a call-to-action sentence of the form "N barriers hold this page. Bind them with Kiro." where N is the integer count of BestiaryEntry objects.
2. THE Honesty_Note SHALL be visible in the DOM whenever the Mirror_UI is in an audited state.
3. THE Honesty_Note SHALL read: "Automated checks find only some barriers. A clean mirror is not a certificate."
4. THE Honesty_Note SHALL not be hidden via `display: none`, `visibility: hidden`, `opacity: 0`, or any equivalent CSS or JavaScript mechanism while the Mirror_UI is in an audited state.
5. WHEN the barrier count is 0, THE Status_Line SHALL not claim the page is accessible or compliant.

---

### Requirement 9: Input Controls

**User Story:** As a user, I want a text area, a demo-page picker, and a clearly labelled trigger button, so that I can load a page and start the audit in one interaction.

#### Acceptance Criteria

1. THE Input_Controls SHALL render a `<textarea>` with an accessible label for pasting HTML.
2. THE Input_Controls SHALL render a `<select>` or equivalent picker listing the three Demo_Pages by their human-readable names.
3. THE Input_Controls SHALL render a button labelled "Reveal the twin" that triggers the audit.
4. WHEN the textarea is empty and the demo picker has no selection, THE Input_Controls SHALL set the "Reveal the twin" button's `disabled` attribute.
5. THE Input_Controls SHALL render a designed empty state (before any page is loaded) that communicates what to do next.
6. WHILE an audit is in progress, THE Input_Controls SHALL render a loading state that is non-blocking (the user can still interact with other controls).
7. IF the audit fails, THEN THE Input_Controls SHALL render an error state with a message that tells the user what went wrong and what to do next.
8. THE `<textarea>` and the picker SHALL each have an accessible name exposed via `aria-label` or an associated `<label>` element, verifiable with dom-accessibility-api.
