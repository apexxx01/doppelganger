---
inclusion: always
---
# Tech steering

## Stack
- Vite + React 18 + TypeScript (strict). CSS Modules + CSS custom properties. No UI kit, no Tailwind.
- axe-core (in-browser and in Node via jsdom), dom-accessibility-api for accessible names, DOMPurify for pasted HTML.
- Vitest + fast-check for unit/property tests; Playwright for 3 smoke tests. Node 20+.
- Hosting: static build on Vercel. **The live app makes zero network calls at runtime** and zero LLM calls. Everything runs in the visitor's browser.

## Layout
```
src/            app (React)
src/core/       pure, framework-free logic: audit, bestiary mapping, a11y-tree walk, spec export, ward compiler
src/ui/         components
demo/pages/     our own haunted demo pages (static HTML) used in the app and the video
packages/ward/  Node CLI `ward` (jsdom + axe) that checks files against compiled wards
power/          the Kiro Power (plugin.json, skills/, mcp.json)
haunted-shop/   separate demo project used for the heal + ward video take
.kiro/          specs, hooks, steering (never gitignored)
receipts.json   every number we publish, produced by scripts, never hand-edited
```

## Rules
- `src/core` is pure and deterministic: no Date.now, no Math.random, no DOM globals except what is passed in. This is what makes spec export byte-stable and property-testable.
- Pasted HTML renders only in `<iframe sandbox="allow-same-origin" srcdoc=…>` after DOMPurify. **Never** `allow-scripts` on user HTML.
- Every exported spec and every ward message carries the EARS ID `DG-<rule>-<n>`.
- Errors tell the user what to do next. No silent catches.
- Commands: `npm run dev`, `npm test`, `npm run build`, `npm run ward -- <path>`, `npm run receipts`.
- Commit small, with real messages. No AI attribution anywhere.
