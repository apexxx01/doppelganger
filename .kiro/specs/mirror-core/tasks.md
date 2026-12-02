# Implementation Plan: mirror-core

## Overview

Implement the complete Doppelgänger mirror-core foundation: project scaffold, pure core logic with property tests, three bundled demo pages, the safe render pipeline, all UI components, and a final verified commit. Each task targets one file or one cohesive unit (component + CSS module + test). Tasks build incrementally — no step produces code that is not wired into the app by the end of the previous group.

## Tasks

- [x] 1. Initialise package.json with all dependencies and npm scripts
  - Create `package.json` at the repository root with `name`, `version`, `private: true`, and `scripts`: `dev`, `build`, `preview`, `test`, `lint`, `test:e2e`, `receipts`, `ward`
  - Add `dependencies`: `react`, `react-dom`, `axe-core`, `dompurify`
  - Add `devDependencies`: `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`, `@types/dompurify`, `vitest`, `jsdom`, `@vitest/coverage-v8`, `fast-check`, `eslint`, `typescript-eslint`, `eslint-plugin-react`, `eslint-plugin-react-hooks`, `dom-accessibility-api`, `playwright`, `@playwright/test`
  - _Requirements: R1.1, R1.3, R1.4, R1.5_

- [x] 2. Create TypeScript configurations
  - Create `tsconfig.json` with `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `jsx: react-jsx`, and project paths pointing to `src/`
  - Create `tsconfig.node.json` for the Vite config file (CommonJS module, no JSX)
  - _Requirements: R1.2_

- [x] 3. Create vite.config.ts
  - Configure `@vitejs/plugin-react`
  - Add `test` block: `environment: 'jsdom'`, `setupFiles: ['./src/test-setup.ts']`, glob patterns `**/*.test.{ts,tsx}`
  - Add path alias `@` → `src/`
  - _Requirements: R1.1, R1.3_

- [x] 4. Create eslint.config.js
  - Use flat config with `typescript-eslint` strict preset
  - Add `no-restricted-globals` rule that disallows `window`, `document`, `navigator`, `Date`, `Math` for files under `src/core/`
  - Add `eslint-plugin-react` and `eslint-plugin-react-hooks` recommended rules
  - _Requirements: R1.5_

- [x] 5. Create playwright.config.ts
  - Configure base URL `http://localhost:5173`, output dir `e2e/`, use Chromium
  - _Requirements: R1.4_

- [x] 6. Create directory structure, placeholder files, and root files
  - Create directories: `src/`, `src/core/`, `src/ui/`, `demo/pages/`, `packages/ward/`, `power/`, `e2e/`
  - Create `packages/ward/.gitkeep` and `power/.gitkeep`
  - Create `receipts.json` containing `{}`
  - Create `LICENSE` (MIT) at the repository root
  - Create `index.html` as the Vite entry point with Google Fonts `<link>` tags for Atkinson Hyperlegible and IM Fell English; include the `<div id="root">` mount point
  - _Requirements: R1.6, R1.7_

- [x] 7. Create GitHub Actions CI workflow
  - Create `.github/workflows/ci.yml` with jobs `ci` (lint → test → build on every push/PR) and `e2e` (Playwright, triggered only on `main` pushes, `needs: ci`)
  - _Requirements: R1.8, R1.9_

- [x] 8. Create src/test-setup.ts and src/vite-env.d.ts
  - `test-setup.ts`: import `axe-core` and call `axe.configure({ allowedOrigins: ['<unsafe_all_origins>'] })` so axe runs against jsdom documents in Vitest
  - `vite-env.d.ts`: add `/// <reference types="vite/client" />` for CSS Module import types
  - Note: plain `axe-core` (no `/node` suffix) is the correct import — it auto-detects jsdom
  - _Requirements: R1.3, R4.2_

- [x] 9. Implement src/core/sanitize.ts and src/core/sanitize.test.ts
  - `sanitize.ts`: thin DOMPurify wrapper; `sanitize(html: string): string`; never throws; returns `''` on failure
  - `sanitize.test.ts`: property tests using `fast-check`
    - [x]* 9.1 Write property test for sanitizer idempotence (Property 1 — `sanitize(sanitize(html)) === sanitize(html)`)
      - **Property 1: Sanitizer idempotence**
      - **Validates: Requirements R3.4**
    - [ ]* 9.2 Write property test for no-scripts output (Property 2 — output must not contain `<script`)
      - **Property 2: Sanitizer removes scripts**
      - **Validates: Requirements R3.5**
    - [ ]* 9.3 Write property test for no-event-handler attributes (Property 3 — output must not match `/\s+on\w+=/i`)
      - **Property 3: Sanitizer removes event-handler attributes**
      - **Validates: Requirements R3.6**
  - _Requirements: R3.1, R3.4, R3.5, R3.6_

- [x] 10. Implement src/core/audit.ts and src/core/audit.test.ts
  - `audit.ts`: accepts `Document`, runs `axe.run(doc)`, returns `Promise<AuditResult[]>`; rejects with actionable `Error` on failure; never mutates the document
  - Export `AuditResult` interface: `{ id, impact, description, nodes: Array<{ target: string[], html: string }> }`
  - Import plain `axe-core` (no `/node` path — axe auto-detects jsdom)
  - `audit.test.ts`: example tests for type contract (R4.1), error rejection (R4.4); property tests:
    - [x]* 10.1 Write property test for audit determinism (Property 4 — same `Document` → same results, `outerHTML` unchanged)
      - **Property 4: Audit determinism**
      - **Validates: Requirements R4.5, R4.6**
    - [ ]* 10.2 Write property test for AuditResult shape completeness (Property 5 — every element has non-empty `id`, `impact`, `description`, valid `nodes`)
      - **Property 5: AuditResult shape completeness**
      - **Validates: Requirements R4.3**
  - _Requirements: R4.1, R4.2, R4.3, R4.4, R4.5, R4.6_

- [x] 11. Implement src/core/bestiary.ts and src/core/bestiary.test.ts
  - `bestiary.ts`: `mapViolations(results: AuditResult[]): BestiaryEntry[]`; `MONSTER_MAP` constant; `EARS_ID` assignment algorithm (sort by ruleId, number within group from 1); pure, no globals
  - Export `BestiaryEntry` interface: `{ monsterName, ruleId, wcagSC, impact, selectors, elementCount, earId }`
  - `bestiary.test.ts`: example tests for all 6 named rule mappings and The Wraith fallback (R5.3); property tests:
    - [x]* 11.1 Write property test for bestiary determinism and ID uniqueness (Property 6 — `JSON.stringify` byte-identical, no duplicate `earId`)
      - **Property 6: Bestiary determinism and ID uniqueness**
      - **Validates: Requirements R5.5, R5.6**
    - [ ]* 11.2 Write property test for BestiaryEntry shape completeness (Property 7 — all required fields present, `earId` matches `/^DG-.+-\d+$/`)
      - **Property 7: BestiaryEntry shape completeness**
      - **Validates: Requirements R5.2**
    - [ ]* 11.3 Write property test for unknown rule IDs mapping to The Wraith (Property 8)
      - **Property 8: Unknown rule IDs map to The Wraith**
      - **Validates: Requirements R5.3**
    - [ ]* 11.4 Write property test for EARS ID sort order (Property 9 — ruleId lexicographic order, numeric suffix from 1, no gaps)
      - **Property 9: EARS ID sort order**
      - **Validates: Requirements R5.4**
  - _Requirements: R5.1, R5.2, R5.3, R5.4, R5.5, R5.6, R5.7_

- [-] 12. Checkpoint — core logic complete
  - Ensure all tests pass, ask the user if questions arise.

- [~] 13. Create demo/pages/bakery.html and demo/pages/bakery.test.ts
  - `bakery.html`: Foxglove Bakery landing page; naturally embeds `color-contrast`, `image-alt`, `label`, `link-name`, `button-name`, and `html-has-lang` barriers; no `lang` attribute on `<html>`; no third-party brands
  - `bakery.test.ts`: load `bakery.html` into jsdom, run `audit()`, assert ≥4 distinct axe rule violations excluding `color-contrast` (which jsdom cannot evaluate)
  - _Requirements: R2.1, R2.2, R2.3, R2.4, R2.5, R2.6, R2.7_

- [~] 14. Create demo/pages/newsletter.html and demo/pages/newsletter.test.ts
  - `newsletter.html`: Fernwood Newsletter sign-up page; naturally embeds `color-contrast`, `image-alt`, `label`, `link-name`, `button-name` barriers; has `<html lang="en">` (no `html-has-lang` violation); no third-party brands
  - `newsletter.test.ts`: same jsdom audit assertion — ≥4 distinct violations excluding `color-contrast`
  - _Requirements: R2.1, R2.2, R2.3, R2.5, R2.6, R2.7_

- [~] 15. Create demo/pages/events.html and demo/pages/events.test.ts
  - `events.html`: Saltmarsh Events listing page; naturally embeds `color-contrast`, `image-alt`, `label`, `link-name`, `button-name` barriers; has `<html lang="en">`; no third-party brands
  - `events.test.ts`: same jsdom audit assertion — ≥4 distinct violations excluding `color-contrast`
  - _Requirements: R2.1, R2.2, R2.3, R2.5, R2.6, R2.7_

- [~] 16. Create src/ui/SafeFrame.tsx and src/ui/SafeFrame.test.tsx
  - `SafeFrame.tsx`: renders `<iframe sandbox="allow-same-origin" srcdoc={html} title="Page under audit">` — the `sandbox` attribute value is a string literal, never constructed dynamically; `allow-scripts` must not appear
  - `SafeFrame.test.tsx`: mount `SafeFrame` in jsdom, query the `<iframe>`, assert `sandbox === "allow-same-origin"` and that the string does not contain `allow-scripts`
  - _Requirements: R3.2, R3.3_

- [~] 17. Create src/ui/tokens.css
  - Define all CSS custom properties: palette (`--silver`, `--ink`, `--tarnish`, `--foxing`, `--oxblood`, `--quicksilver`), typography (`--font-ui`, `--font-bestiary`, `--font-size-base`, `--line-height`, `--measure`, `--scale`), spacing (`--space-xs` through `--space-xl`), mirror vars (`--arch-radius`, `--crack-width`)
  - Use `@font-face` declarations pointing to self-hosted fonts in `public/fonts/` (zero-runtime-network-calls constraint); note in a comment that font files must be downloaded from Google Fonts and placed in `public/fonts/` before first build
  - _Requirements: R1.1_

- [~] 18. Create src/ui/CrackSlider.tsx, src/ui/CrackSlider.module.css, and src/ui/CrackSlider.test.tsx
  - `CrackSlider.tsx`: WAI-ARIA slider (APG 1.2); `role="slider"`, `aria-valuemin="0"`, `aria-valuemax="100"`, `aria-valuenow`, `aria-label="Mirror reveal"`, `tabIndex={0}`; keyboard handlers for ArrowRight (+1, cap 100), ArrowLeft (−1, floor 0), Home (0), End (100); pointer capture on drag
  - `CrackSlider.module.css`: crack thumb via `clip-path` polygon; `prefers-reduced-motion` variant (no animation)
  - `CrackSlider.test.tsx`: assert ARIA attributes (R6.3); fire keyboard events and assert `aria-valuenow` changes (R6.4–6.7); assert state updates within same render cycle (R6.8)
  - _Requirements: R6.2, R6.3, R6.4, R6.5, R6.6, R6.7, R6.8_

- [~] 19. Create src/ui/MonsterMark.tsx and src/ui/MonsterMark.module.css
  - `MonsterMark.tsx`: after iframe `load` event, resolve each `BestiaryEntry`'s selectors against `iframeRef.current.contentDocument`, call `getBoundingClientRect()`, store position as percentage of scrollHeight/scrollWidth; render absolute-positioned `<div role="img" aria-label="{monsterName} — {earId}">` with foxing outline and label badge; silently skip + `console.warn` when `querySelector` returns null; entrance animation wrapped in `@media (prefers-reduced-motion: no-preference)`
  - `MonsterMark.module.css`: foxing-coloured border, label badge, highlighted state (`--oxblood`), reduced-motion entrance
  - _Requirements: R6.10_

- [ ] 20. Create src/ui/MirrorFrame.tsx, src/ui/MirrorFrame.module.css, and src/ui/MirrorFrame.test.tsx
  - `MirrorFrame.tsx`: arched container (CSS border-radius arch); living side (`<SafeFrame html={cleanHtml} />`); twin side (`<SafeFrame>` + `.twin` CSS class); `MonsterMark` overlays in `.markLayer` (`position: absolute; inset: 0; pointer-events: none`); `CrackSlider` as divider; initial reveal animation (crack runs 0→50 over 600ms; reduced-motion: crossfade instead)
  - `MirrorFrame.module.css`: arch shape, `.twin` filter (`saturate(0.15) sepia(0.4)`, `mix-blend-mode: multiply`, `--foxing` background), `.markLayer` layout, crack reveal `@keyframes` with `prefers-reduced-motion` variant
  - `MirrorFrame.test.tsx`: property test:
    - [ ]* 20.1 Write property test for monster mark count matching entry count (Property 10 — DOM `.mark` count equals `entries.length`)
      - **Property 10: Monster mark count matches entry count**
      - **Validates: Requirements R6.10**
  - _Requirements: R6.1, R6.2, R6.9, R6.10_

- [ ] 21. Create src/ui/BestiaryRail.tsx, src/ui/BestiaryRail.module.css, and src/ui/BestiaryRail.test.tsx
  - `BestiaryRail.tsx`: group entries by `ruleId` preserving sorted order; render one `<button>` card per distinct rule with monster name, plain-language description (from `BARRIER_DESCRIPTIONS` lookup), rule badge, WCAG SC, element count, and EARS_ID; `aria-pressed="true"` on selected card; on selection call parent's `onSelect` and move focus to mirror area
  - `BestiaryRail.module.css`: rail layout, card styles, `.selected` state
  - `BestiaryRail.test.tsx`: property tests:
    - [ ]* 21.1 Write property test for rail entry count matching distinct rule IDs (Property 11)
      - **Property 11: Bestiary rail entry count matches distinct rule IDs**
      - **Validates: Requirements R7.1**
    - [ ]* 21.2 Write property test for rail entry containing all required display fields (Property 12)
      - **Property 12: Rail entry contains all required display fields**
      - **Validates: Requirements R7.2**
  - Example tests: highlight on select (R7.3), focus move (R7.4), keyboard activation with Enter/Space (R7.5)
  - _Requirements: R7.1, R7.2, R7.3, R7.4, R7.5_

- [ ] 22. Create src/ui/StatusLine.tsx, src/ui/StatusLine.module.css, and src/ui/StatusLine.test.tsx
  - `StatusLine.tsx`: renders `"${N} barrier${N !== 1 ? 's' : ''} hold this page. Bind them with Kiro."` for N > 0; renders `"No detectable barriers of these kinds found."` for N = 0 (never "accessible" or "compliant")
  - `StatusLine.module.css`: underline typography
  - `StatusLine.test.tsx`: property test:
    - [ ]* 22.1 Write property test for status line format (Property 13 — plural/singular, no "accessible"/"compliant" at N=0)
      - **Property 13: Status line format**
      - **Validates: Requirements R8.1, R8.5**
  - _Requirements: R8.1, R8.5_

- [~] 23. Create src/ui/HonestyNote.tsx, src/ui/HonestyNote.module.css, and src/ui/HonestyNote.test.tsx
  - `HonestyNote.tsx`: pure component, no props; always renders `<p>"Automated checks find only some barriers. A clean mirror is not a certificate."</p>`; never hidden via CSS while mounted
  - `HonestyNote.module.css`: small-print styling
  - `HonestyNote.test.tsx`: mount component, assert it is in the document and its `textContent` matches the exact required string (R8.3); assert no inline `display: none`, `visibility: hidden`, or `opacity: 0` (R8.4)
  - _Requirements: R8.2, R8.3, R8.4_

- [ ] 24. Create src/ui/InputControls.tsx, src/ui/InputControls.module.css, and src/ui/InputControls.test.tsx
  - `InputControls.tsx`: `<textarea id="paste-input">` with `<label for="paste-input">` and `<select id="demo-picker">` with `<label for="demo-picker">`; button labelled "Reveal the twin"; `disabled` on button when textarea empty and picker unselected; `aria-busy="true"` on form during loading; `<div role="alert">` for error state; internal `InputState` union type
  - `InputControls.module.css`: input layout, loading/error/empty state styles
  - `InputControls.test.tsx`: property test:
    - [ ]* 24.1 Write property test for reveal button disabled when both inputs empty (Property 14)
      - **Property 14: Reveal button disabled when both inputs empty**
      - **Validates: Requirements R9.4**
  - Example tests: accessible name via `computeAccessibleName` (R9.1, R9.8); picker lists 3 demo pages (R9.2); button label "Reveal the twin" (R9.3); loading state renders `aria-busy` (R9.6); error state renders `role="alert"` (R9.7)
  - _Requirements: R9.1, R9.2, R9.3, R9.4, R9.5, R9.6, R9.7, R9.8_

- [~] 25. Create src/types.ts
  - Export `DemoName` union: `'bakery' | 'newsletter' | 'events'`
  - Export `AppState` discriminated union: `idle`, `loading`, `audited` (with `cleanHtml`, `entries`, `selectedRuleId`, `sliderPosition`), `error`
  - _Requirements: R6.1, R9.5_

- [~] 26. Create src/main.tsx
  - React 18 `createRoot` entry point; mounts `<App />` into `document.getElementById('root')`
  - Import `src/ui/tokens.css` so custom properties are available globally
  - _Requirements: R1.10_

- [~] 27. Create src/App.tsx — full application wiring
  - Single `useState<AppState>` with all state transitions: `idle → loading → audited | error`, `audited → loading`, `error → idle`
  - On "Reveal the twin": sanitize input, set hidden `<SafeFrame>` srcdoc, await `load` event, pass `contentDocument` to `audit()`, pass result to `mapViolations()`, transition to `audited`
  - Render `InputControls`, `MirrorFrame`, `BestiaryRail`, `StatusLine`; conditionally render `HonestyNote` only when `phase === 'audited'`; on `BestiaryRail` selection set `selectedRuleId` and call `mirrorRef.current?.focus()`
  - Iframe load timeout: if `load` does not fire within a reasonable threshold, transition to `error` with the timeout message
  - _Requirements: R3.3, R6.1, R7.3, R7.4, R8.2, R9.5, R9.6, R9.7_

- [~] 28. Checkpoint — UI complete
  - Ensure all tests pass, ask the user if questions arise.

- [~] 29. Create e2e/smoke-load.spec.ts
  - Playwright test: navigate to `localhost:5173`, assert main heading visible, assert textarea and picker present with non-empty accessible names via `page.accessibility.snapshot()`
  - _Requirements: R1.10, R9.1, R9.8_

- [~] 30. Create e2e/smoke-demo-audit.spec.ts
  - Playwright test: select "Foxglove Bakery" from the picker, click "Reveal the twin", wait up to 10 seconds for at least one `.mark` element to appear in the DOM
  - _Requirements: R2.7, R6.10_

- [~] 31. Create e2e/smoke-honesty.spec.ts
  - Playwright test: complete any audit, assert honesty note is visible and its `textContent` matches `"Automated checks find only some barriers. A clean mirror is not a certificate."` exactly
  - _Requirements: R8.2, R8.3_

- [~] 32. Create e2e/smoke-contrast.spec.ts
  - Playwright test: for each of the three demo pages, inject and run axe-core in the real browser context, assert at least one `color-contrast` violation — this is the only place `color-contrast` is verifiable (jsdom has no layout engine)
  - _Requirements: R2.3, R2.7_

- [~] 33. Final verification and commit
  - Run `npm run lint && npm test -- --run && npm run build` and confirm all three commands exit with code 0
  - Run `git add -A && git commit -m "bootstrap mirror-core foundation"`
  - No code changes in this task — only verification and commit
  - _Requirements: R1.8, R1.11, R1.12, R1.13_

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Checkpoints at tasks 12 and 28 ensure incremental validation before moving forward
- Property tests use `fast-check` with the default 100 runs per property
- Plain `axe-core` (no `/node` path) is correct for both browser and jsdom — it auto-detects the environment
- jsdom cannot evaluate `color-contrast`; demo page jsdom tests exclude it; task 32 (Playwright) verifies it in a real browser
- Self-hosted fonts in `public/fonts/` satisfy the zero-runtime-network-calls constraint; task 17 notes the manual download step
- `allow-scripts` must never appear in any `sandbox` attribute on a `<SafeFrame>`

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "6"] },
    { "id": 2, "tasks": ["3", "4", "5", "7"] },
    { "id": 3, "tasks": ["8"] },
    { "id": 4, "tasks": ["9.1", "9.2", "9.3"] },
    { "id": 5, "tasks": ["10.1", "10.2"] },
    { "id": 6, "tasks": ["11.1", "11.2", "11.3", "11.4"] },
    { "id": 7, "tasks": ["12"] },
    { "id": 8, "tasks": ["13", "14", "15"] },
    { "id": 9, "tasks": ["16", "17"] },
    { "id": 10, "tasks": ["18", "25"] },
    { "id": 11, "tasks": ["19"] },
    { "id": 12, "tasks": ["20.1"] },
    { "id": 13, "tasks": ["21.1", "21.2"] },
    { "id": 14, "tasks": ["22.1", "23", "24.1"] },
    { "id": 15, "tasks": ["26"] },
    { "id": 16, "tasks": ["27"] },
    { "id": 17, "tasks": ["28"] },
    { "id": 18, "tasks": ["29", "30", "31", "32"] },
    { "id": 19, "tasks": ["33"] }
  ]
}
```
