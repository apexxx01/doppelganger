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
- The mirror is the whole screen. Four regions, sized by tokens in `src/ui/tokens.css`:
  - **Top_Bar** (`--topbar-height`, 56px): title, demo picker, always-visible paste field, "Paste HTML", "Reveal the twin", Calm mode toggle.
  - **Mirror**: full-bleed between Top_Bar and Dock, showing the living page and the twin either side of the Seam (the mercury crack-slider). No arch, no rounded clipping. The twin sits in darkness lit by a pointer-following candle glow (`--candle-diameter`, `--glow-candle`).
  - **Bezel** (`--bezel-width`, 6px max): thin tarnished border in `--foxing` and `--tarnish` around the Mirror edge, with foxing spots in the four corners.
  - **Dock** (`--dock-height`): status line, Possession controls, download and "Bind with Kiro" buttons, honesty note. One line says what needs you now ("7 barriers hold this page. Bind them with Kiro.").
- The Bestiary is a drawer (`--drawer-width`) over the right edge of the mirror, open by default at 900px and wider. Monsters are list rows, not cards. Bind explanation lives in a modal that only the user opens.
- `--arch-radius` stays defined for compatibility but the arched frame is retired.
- Motion is a set of cooperating effects, not one: candle flicker, mercury seam ripple, shatter on reveal, living creatures, possession tremble/shiver/ash, atmosphere (motes, fog, heartbeat vignette), a one-time intro. All run on one shared frame loop and one shared flash budget (no more than 3 flashes per second). Possession glow uses `--glow-oxblood`; the heal glint uses `--quicksilver`/`--glow-quicksilver`.
- Calm mode (system `prefers-reduced-motion` or the visible toggle) turns every effect off and shows static poses with text labels. Nothing may be the only carrier of meaning.
- No numbered markers, no ALL-CAPS eyebrows, no card grids, no gradient washes, no arrow-suffixed buttons.
- Buttons say what happens: "Reveal the twin", "Hear it", "Bind with Kiro", "Copy ward command".
