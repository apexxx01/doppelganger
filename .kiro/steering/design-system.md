---
inclusion: fileMatch
fileMatchPattern: "src/**/*.{tsx,ts,css}"
---
# Design system — "foxed glass"

The app is an antique mirror. The real page lives in clear silvered glass; its twin lives in the tarnish behind it. Decay on old mirrors is called *foxing* (brown spotting where the silver fails). That is our visual vocabulary — not pumpkins, not neon, not generic Halloween.

## Palette (tokens in `src/ui/tokens.css`)
- `--silver` #DDE3E6 — clear mirror glass (living side background)
- `--ink` #1E2430 — text on glass
- `--tarnish` #241A17 — the twin's backing (dark, warm, not black)
- `--foxing` #A8864F — decay spots, monster marks
- `--oxblood` #7A2630 — wards, blocks, danger
- `--quicksilver` #F4F7F8 — the heal glint (one moment only)

## Type
- UI and body: **Atkinson Hyperlegible** (designed for low-vision readers — the subject demands it).
- Bestiary names and the title only: **IM Fell English** (old printed bestiary). Never for body text.
- Type scale 1.25, body 17px/1.55, max line length 72ch.

## Layout
- The mirror is the hero: an arched frame holding the page under audit, the crack-slider dividing real and twin. Bestiary rail on the right; one line under the mirror says what needs you now ("7 barriers hold this page. Bind them with Kiro.").
- One orchestrated motion only: the crack running across the glass on reveal, and its reverse (the heal glint) when a barrier is banished. Respect `prefers-reduced-motion` (swap to a crossfade).
- No numbered markers, no ALL-CAPS eyebrows, no card grids, no gradient washes, no arrow-suffixed buttons.
- Buttons say what happens: "Reveal the twin", "Hear it", "Bind with Kiro", "Copy ward command".
