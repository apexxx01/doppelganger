# Requirements Document

## Introduction

Doppelgänger currently reads as a generic SaaS page: a form column on the left, an arched mirror in the middle, a bestiary rail of identical cards on the right, and boxed panels below. This feature replaces that layout with a haunted antique mirror that fills the screen. The twin lives in candlelit darkness, the seam between the living page and the twin is liquid mercury, the Reveal action shatters the glass, each barrier appears as a small procedural creature, and the Possession voice haunts the page it reads.

The redesign is delivered as eight increments (Requirements 1 to 8), plus cross-cutting requirements for Calm mode, accessibility, performance and release (Requirements 9 to 13). Every increment ships on its own: after each one, `npm test`, `npm run lint`, `npm run build` and the Playwright suite all pass.

Scope limits carried from the request and the workspace steering:
- `src/core` is unchanged. Violation counts, entries and exported specs are produced by the same code as today.
- `src/ui/tokens.css` keeps every existing token. New tokens are added, none are removed or renamed.
- IM Fell English stays the display face and Atkinson Hyperlegible stays the UI face.
- No new npm dependencies. Effects use Canvas 2D, SVG filters, CSS and at most one small hand-written WebGL fragment shader.
- The live app makes no network calls at runtime. Pasted HTML renders only in a sandboxed iframe without `allow-scripts`.
- Ethics rules hold: the barrier is the monster, never the user or disability. Nothing claims the page is accessible or compliant.

Criterion IDs: each acceptance criterion is identified as `R<requirement>.<n>` (for example, R4.6 is criterion 6 of Requirement 4). Where a criterion names an observable (DOM attribute, computed style, canvas state, test ID), tests assert that observable. Determinism, invariant and round-trip properties are called out in the criteria that carry them (R4.6, R11.5, R12.2 to R12.4, R13.8, R13.9).

Steering note: `design-system.md` currently describes an arched frame and one orchestrated motion. This request supersedes both. Task 1 of the later task list updates that steering file to match the full-bleed layout and the multi-effect design.

Existing components this feature builds on: `App` (src/App.tsx), `InputControls`, `MirrorFrame`, `CrackSlider`, `MonsterMark`, `BestiaryRail`, `StatusLine`, `VoicePlayer`, `HonestyNote`, `BindPanel`, `SafeFrame`, and `haunt.ts` in src/ui. Existing e2e specs: smoke-load, smoke-demo-audit, smoke-contrast, smoke-honesty, bind.

## Glossary

- **App**: The Doppelgänger React application.
- **Top_Bar**: The header strip, about 56px tall, across the top of the App.
- **Dock**: The strip along the bottom of the App holding the status line, Possession controls, the Dock_Download_Button, the Bind button and the Honesty_Note.
- **Dock_Download_Button**: The button in the Dock with the accessible name "Download Kiro spec (N tasks)" (N = entry count, "task" for 1). It downloads the spec bundle through the same function as the Bind_Dialog's download action.
- **Mirror**: The full-bleed region between the Top_Bar and the Dock that shows the living page and the Twin.
- **Bezel**: The thin tarnished-silver border drawn around the Mirror's edge, using `--foxing` and `--tarnish`.
- **Foxing_Spots**: Decorative brown decay spots drawn in the corners of the Mirror.
- **Living_Page**: The audited page rendered clear on one side of the Seam.
- **Twin**: The haunted rendering of the audited page on the other side of the Seam.
- **Seam**: The vertical boundary between the Living_Page and the Twin, operated through the Mirror reveal slider (`CrackSlider`).
- **Mirror_Reveal_Slider**: The element with role `slider` and accessible name "Mirror reveal".
- **Bestiary_Drawer**: The panel on the right edge of the Mirror, toggled by the Bestiary_Toggle, listing the Bestiary_Rows. It starts open when the viewport is 900px wide or more and closed below that. It never opens or closes without a user action or that viewport-width default.
- **Bestiary_Toggle**: The button labelled "Bestiary (N)", where N is the total number of bestiary entries for the audited page.
- **Bestiary_Row**: One row in the Bestiary_Drawer for one monster type, showing monster name (IM Fell English), count and WCAG reference.
- **Entry**: A `BestiaryEntry` produced by `mapViolations` in `src/core/bestiary.ts`.
- **Monster**: The creature type for an axe rule (The Fading, The Blind Eye, The Nameless, The Void Link, The Faceless, The Babbler, The Wraith).
- **Creature**: The procedural drawing of a Monster pinned to a failing element. It replaces the current `MonsterMark` badge.
- **Mark**: A focusable, selectable element pinned to a failing element. Every Creature is a Mark and keeps the `.mark` class and accessible name used by existing tests.
- **Structural_Rule**: An axe rule in the Wraith group whose id is `region` or begins with `landmark-`.
- **Structural_Toggle**: The control labelled "Show structural barriers" in the Bestiary_Drawer.
- **Darkness**: The near-black covering of the Twin side of the Mirror.
- **Candle_Glow**: A warm radial mask about 220px in diameter that reveals the Twin through the Darkness.
- **Light_Target**: The point where the Candle_Glow is centred. It follows the pointer, or the focused element when focus is on a Bestiary_Row or Mark.
- **Light_The_Room_Button**: The button labelled "Light the room" that removes the Darkness.
- **Shatter**: The crack animation that plays when a reveal starts.
- **Shatter_Seed**: An integer that fully determines the Shatter crack geometry and timing.
- **Possession_Controls**: The group with role `group` and name "Possession" (Hear it, Stop, rate and related controls from `VoicePlayer`).
- **Caption**: The element with `data-testid="caption-line"` showing the current spoken line.
- **Utterance**: One spoken element of the Possession walk.
- **Atmosphere**: Dust motes, fog, the heartbeat vignette and optional sound.
- **Heartbeat_Vignette**: A darkened edge of the Mirror that pulses slowly.
- **Sound_Toggle**: The control that turns the synthesized WebAudio sound on and off.
- **Intro**: The arrival sequence: candle, unlit mirror, fog-written tagline, picker glow.
- **Tagline**: The text "Every website has an evil twin. Kiro banishes it, for good."
- **Calm_Mode**: The state in which all motion and flashing effects are off. It is on when the user has set `prefers-reduced-motion: reduce` or has switched on the Calm_Toggle.
- **Calm_Toggle**: The visible control labelled "Calm mode" in the Top_Bar.
- **Frame_Loop**: The single shared `requestAnimationFrame` loop that drives every animated effect.
- **Effect**: Any animated visual or audio behaviour in this spec (Candle_Glow flicker, Seam ripple, Shatter, Creature animation, Possession effects, Atmosphere, Intro).
- **Decorative_Canvas**: Any `<canvas>` used only for Effects.
- **Honesty_Note**: The text "Automated checks find only some barriers. A clean mirror is not a certificate."
- **Bind_Dialog**: The native `<dialog>` that contains `BindPanel`. It is opened only by a user activating "Bind with Kiro", never automatically.
- **Paste_Field**: The textarea labelled "Or paste your page's HTML", always rendered and visible in the Top_Bar as a one-row field. It expands into a larger panel below the Top_Bar while it has focus.
- **Flash**: A pair of opposing changes in relative luminance of 10% or more of the maximum, over an area larger than the WCAG 2.3.1 general flash threshold.
- **Test_Seam**: A documented hook (a `data-*` attribute or a settable seed) that lets tests run Effects deterministically and observe completion.

## Requirements

### Requirement 1: Full-bleed mirror layout

**User Story:** As a visitor, I want the mirror to fill the screen like a real antique mirror, so that the page under audit is the whole experience instead of one panel in a dashboard.

#### Acceptance Criteria

1. THE App SHALL render a Top_Bar of 56px (plus or minus 4px) height containing the heading level 1 "Doppelgänger", the demo picker labelled "Pick a demo page", the Paste_Field, a "Paste HTML" button, the "Reveal the twin" button and the Calm_Toggle.
2. THE App SHALL render the Mirror so that it spans the full viewport width and the full height between the Top_Bar and the Dock, with no arched frame and no rounded clipping.
3. THE App SHALL draw a Bezel of 6px or less around the Mirror's edge using `--foxing` and `--tarnish`.
4. THE App SHALL draw Foxing_Spots in all four corners of the Mirror.
5. THE App SHALL render the Paste_Field visible from first render with no prior interaction, and WHEN the user activates the "Paste HTML" button or focuses the Paste_Field, THE App SHALL expand the Paste_Field into its larger panel and move focus into it, without opening a dialog.
6. WHEN the Bestiary_Toggle is activated while the Bestiary_Drawer is closed, THE App SHALL open it over the right edge of the Twin and set `aria-expanded` to `true` on the Bestiary_Toggle, and WHEN it is activated while the drawer is open, THE App SHALL close it and set `aria-expanded` to `false`. WHEN the App loads with a viewport 900px wide or more, THE Bestiary_Drawer SHALL be open and the Bestiary_Toggle `aria-expanded` SHALL be `true` with no user action. Below 900px the Bestiary_Drawer SHALL start closed, and its rows SHALL be out of the accessibility tree and tab order while it is closed.
7. THE Bestiary_Toggle SHALL display the text "Bestiary (N)", where N equals the total of all Entry counts for the audited page, and "Bestiary (0)" before any audit.
8. THE Bestiary_Drawer SHALL present each Monster as a Bestiary_Row (a list row, not a card) showing the Monster name in IM Fell English, the count and the WCAG reference.
9. WHEN a Bestiary_Row is activated, THE Bestiary_Row SHALL expand to show the Monster description and the `DG-<rule>-<n>` EARS identifiers of that Monster's Entry, and set `aria-expanded` to `true`. The Bestiary_Row button SHALL be the only button whose accessible name contains the Monster name, so that `getByRole('button', { name: /The Blind Eye/ })` matches exactly one element.
10. WHEN a Bestiary_Row is activated, THE App SHALL also select that Monster and highlight every Mark belonging to that Monster's Entry.
11. THE Dock SHALL contain the status line, the Possession_Controls, a button labelled "Bind with Kiro" and the Honesty_Note, with the Honesty_Note text verbatim.
12. WHEN the user activates the "Bind with Kiro" button, THE App SHALL open the Bind_Dialog with `showModal`, containing `BindPanel` (explanation, source path field, requirements.md preview and its own download action). THE App SHALL NOT open the Bind_Dialog in any other way, including when an audit completes.
13. WHILE no Entry has been audited, THE Dock SHALL omit the Dock_Download_Button, the Bind button and the Possession_Controls and SHALL keep the Honesty_Note out of view, as the current App does before an audit.
14. WHEN an audit completes, THE App SHALL hide the marks of every Structural_Rule Entry by default.
15. WHEN the Structural_Toggle is switched on, THE App SHALL draw the marks of Structural_Rule Entries.
16. THE App SHALL compute Bestiary_Toggle, Bestiary_Row and status line counts from all Entries, so that switching the Structural_Toggle leaves every count unchanged.
17. THE Structural_Toggle SHALL expose its state through `aria-pressed` or a checkbox role with the accessible name "Show structural barriers".
18. WHEN an audit completes with one or more Entries and the Bind_Dialog is closed, THE Dock SHALL show a visible, enabled Dock_Download_Button with no further user action, and WHEN the user activates it, THE App SHALL start a download of `<slug>-a11y-spec.zip` through the same exported function the Bind_Dialog's download action calls (determinism property: for the same Entries, page name and source path, both actions produce byte-identical archive contents).
19. WHILE the Bind_Dialog is open, THE Dock SHALL NOT render the Dock_Download_Button, and WHILE the Bind_Dialog is closed, THE App SHALL NOT render the Bind_Dialog's download action, so that at most one element in the document matches role button with name /Download Kiro spec/ at any time (invariant property over open and closed state).
20. WHEN the Bind_Dialog closes, THE App SHALL render the Dock_Download_Button again and return focus to the "Bind with Kiro" button.
21. THE Dock_Download_Button SHALL keep a fixed position and size from the moment it is rendered, and every Decorative_Canvas, the Darkness layer, the Intro overlay and the Shatter layer SHALL have `pointer-events: none` over it, so a click on it is never intercepted.

### Requirement 2: Candlelight

**User Story:** As a visitor, I want the twin to live in darkness that my pointer lights like a candle, so that finding the monsters feels like exploring a haunted room.

#### Acceptance Criteria

1. THE App SHALL render the Twin side of the Mirror in Darkness, with a background luminance darker than `--tarnish`.
2. WHILE the Darkness is on, THE App SHALL reveal the Twin inside a Candle_Glow of 220px (plus or minus 20px) diameter centred on the Light_Target.
3. WHILE the Darkness is on and the pointer is over the Mirror, THE App SHALL set the Light_Target to the pointer position.
4. WHILE the Darkness is on and Calm_Mode is off, THE Candle_Glow SHALL vary in diameter by no more than 10% and in warmth by a subtle amount, at a rate no greater than 3 changes per second.
5. WHILE the Darkness is on, THE App SHALL render each Creature at full opacity only inside the Candle_Glow.
6. WHEN a Bestiary_Row or a Mark receives keyboard focus, THE App SHALL glide the Light_Target to the centre of the corresponding element.
7. WHEN the pointer is outside the Mirror and no Bestiary_Row or Mark has focus, THE App SHALL keep the Candle_Glow at its last Light_Target.
8. WHEN the Light_The_Room_Button is activated, THE App SHALL remove the Darkness so that the whole Twin is visible, and SHALL set `aria-pressed` to `true` on the button.
9. WHEN the Light_The_Room_Button is activated a second time, THE App SHALL restore the Darkness.
10. THE Mirror's content (Marks, Bestiary_Rows, Seam) SHALL remain focusable and readable by assistive technology while the Darkness is on.

### Requirement 3: Quicksilver crack

**User Story:** As a visitor, I want the seam between the living page and the twin to behave like liquid mercury, so that dragging it feels physical.

#### Acceptance Criteria

1. THE Seam SHALL render as a liquid-mercury band with a bright specular edge, using SVG `feTurbulence` and `feDisplacementMap`, or one WebGL fragment shader.
2. WHILE Calm_Mode is off, THE Seam SHALL ripple continuously with a displacement of 6px or less.
3. WHILE the user drags the Seam, THE Seam SHALL lag the pointer with a spring response so that the Seam bulges toward the pointer.
4. WHEN the user releases the Seam, THE Seam SHALL wobble and settle at the released position within 1200 ms.
5. THE Mirror_Reveal_Slider SHALL keep `role="slider"`, the accessible name "Mirror reveal", and `aria-valuemin`, `aria-valuemax` and `aria-valuenow` reflecting the position.
6. WHEN the Mirror_Reveal_Slider has focus and the user presses ArrowLeft or ArrowRight, THE Mirror_Reveal_Slider SHALL move the Seam by the current small step.
7. WHEN the Mirror_Reveal_Slider has focus and the user presses PageUp or PageDown, THE Mirror_Reveal_Slider SHALL move the Seam by the current large step.
8. WHEN the Mirror_Reveal_Slider has focus and the user presses Home or End, THE Mirror_Reveal_Slider SHALL move the Seam to the minimum or the maximum position.
9. WHILE Calm_Mode is on, THE Seam SHALL render as a static silver line with a specular edge, with no ripple, wobble or spring.
10. IF the browser cannot create the WebGL context or SVG filter, THEN THE Seam SHALL fall back to the static silver line and keep every slider behaviour.
11. THE Seam SHALL preserve the existing slider floor behaviour set by `onSliderFloor` while Possession is playing.

### Requirement 4: The shattering

**User Story:** As a visitor, I want the mirror to crack when I reveal the twin, so that the moment of revelation feels dramatic.

#### Acceptance Criteria

1. WHEN the user activates "Reveal the twin" with a pointer, THE Shatter SHALL start cracking from the click point in Mirror coordinates.
2. WHEN the user activates "Reveal the twin" with the keyboard, THE Shatter SHALL start cracking from the centre of the Mirror.
3. WHILE the Shatter plays, THE Shatter SHALL draw branching cracks outward across a Decorative_Canvas over 900 ms (plus or minus 100 ms).
4. WHILE the Shatter plays, THE Shatter SHALL draw a faint silver flash along each fracture, with no more than 3 Flashes in any one-second period.
5. WHEN the cracks finish growing, THE Twin SHALL show through the cracks into the Darkness.
6. THE Shatter SHALL generate crack geometry as a pure function of the Shatter_Seed, the origin point and the Mirror size, so that identical inputs give identical geometry.
7. WHEN the Shatter finishes, THE App SHALL set `data-shatter="done"` on the Mirror element and remove the Shatter canvas content.
8. WHERE the Test_Seam supplies a Shatter_Seed, THE Shatter SHALL use that seed in place of the default.
9. WHILE the Shatter plays, THE App SHALL keep the Mirror_Reveal_Slider, Bestiary_Toggle and Dock controls operable.
10. IF a new reveal starts while a Shatter is playing, THEN THE Shatter SHALL cancel the playing Shatter and start a new one.
11. WHILE Calm_Mode is on, THE App SHALL skip the Shatter and show the audited Twin immediately.
12. THE audit SHALL run in parallel with the Shatter, so that the Shatter adds no wait before the audit result is shown beyond the 900 ms animation.

### Requirement 5: Living monsters

**User Story:** As a visitor, I want each barrier to appear as a small creature that acts out what the barrier does, so that I understand it at a glance.

#### Acceptance Criteria

1. THE App SHALL draw one Creature for each failing element mapped to a non-hidden Entry, positioned over that element.
2. THE Creature for The Blind Eye SHALL render as a closed eye that blinks open to a sightless eye.
3. THE Creature for The Fading SHALL render as text that sheds ash particles.
4. THE Creature for The Faceless SHALL render as a blank porcelain mask.
5. THE Creature for The Nameless SHALL render as a smudge of ink where a name should be.
6. THE Creature for The Void Link SHALL render as a hole that darkens the light around it.
7. THE Creature for The Babbler SHALL render as a swirl of garbled glyphs.
8. THE Creature for The Wraith SHALL render as a thin smoke wisp.
9. WHILE Calm_Mode is off, THE Creature SHALL turn the pupils or eyes of every Creature that has them toward the pointer.
10. THE Creature SHALL keep the accessible name currently carried by the Mark, including the Monster name.
11. THE Creature SHALL be focusable by keyboard, show a visible focus indicator, and be selectable with Enter or Space exactly as a Mark is today.
12. WHEN a Creature is selected, THE App SHALL select the corresponding Monster and highlight its Marks, as the current Marks do.
13. THE Creature SHALL describe the barrier, naming what the barrier does to a screen reader, and SHALL NOT portray a user or a disability as the Monster.
14. WHILE Calm_Mode is on, THE Creature SHALL render in a static pose that shows the Monster type clearly through shape and a text label.
15. THE Creatures SHALL keep the `.mark` class so that `locator('.mark')` continues to find them.
16. WHEN the number of Creatures exceeds 150, THE App SHALL animate only the Creatures inside the Candle_Glow or in the viewport and draw the rest in the static pose.

### Requirement 6: Possession effects

**User Story:** As a visitor, I want the page to react as it is read aloud, so that I feel what the screen-reader walk is doing.

#### Acceptance Criteria

1. WHILE an Utterance is spoken, THE App SHALL tremble the spoken element, glow it in `--oxblood`, and keep the existing spoken highlight outline.
2. WHEN an Utterance starts, THE App SHALL play a chromatic-aberration shiver of 250 ms or less across the Mirror.
3. THE App SHALL start no more than 3 shivers in any one-second period, dropping extra shivers.
4. THE Caption SHALL be a ghostly film subtitle positioned near the bottom of the Mirror, with letters fading in one after another.
5. THE Caption SHALL keep `data-testid="caption-line"` and show the full text of the current line to assistive technology without waiting for the letter fade.
6. THE Caption SHALL keep a contrast ratio of 4.5:1 or more against its backing at all times.
7. WHEN the user plays "Hear it healed", THE App SHALL dissolve each banished Monster into rising ash as its element is spoken.
8. WHILE Calm_Mode is on, THE App SHALL replace the tremble, shiver and ash with a static highlight, show Caption text at once, and keep the oxblood glow as a static outline.
9. WHEN the user activates "Stop", THE App SHALL end all Possession effects within 100 ms.
10. THE Possession_Controls SHALL keep the accessible names "Possession" (group), "Hear it" and "Stop", and the approximation-of-a-screen-reader label.

### Requirement 7: Atmosphere

**User Story:** As a visitor, I want drifting dust, fog and a heartbeat, so that the room feels inhabited.

#### Acceptance Criteria

1. WHILE Calm_Mode is off, THE Atmosphere SHALL draw between 150 and 400 dust motes drifting through the Candle_Glow on one Decorative_Canvas.
2. WHILE Calm_Mode is off, THE Atmosphere SHALL roll low fog along the bottom of the Mirror.
3. WHILE Calm_Mode is off and the page holds one or more barriers, THE Heartbeat_Vignette SHALL pulse at a rate that rises with the barrier count, from 0.5 pulses per second at 1 barrier to a maximum of 2 pulses per second.
4. THE Heartbeat_Vignette SHALL change the vignette opacity by 0.15 or less per pulse and stay within the Flash limit of Requirement 11.
5. WHILE the document is hidden, THE Atmosphere SHALL pause the mote and fog updates.
6. WHEN the document becomes visible, THE Atmosphere SHALL resume the mote and fog updates.
7. THE Sound_Toggle SHALL be off by default and SHALL expose its state through `aria-pressed`.
8. WHEN the Sound_Toggle is switched on, THE Atmosphere SHALL start a low drone synthesized with WebAudio, started from that user gesture.
9. WHILE the Sound_Toggle is on, THE Atmosphere SHALL play a soft synthesized crack sound when a Shatter starts.
10. WHEN the Sound_Toggle is switched off, THE Atmosphere SHALL stop and release all audio nodes within 500 ms.
11. THE Atmosphere SHALL load no audio files and make no network request.
12. IF the browser provides no `AudioContext`, THEN THE Sound_Toggle SHALL be disabled and show the text "Sound is unavailable in this browser."
13. WHILE Calm_Mode is on, THE Sound_Toggle SHALL remain available and keep its user-chosen state, because sound is not a visual motion Effect.

### Requirement 8: The arrival

**User Story:** As a first-time visitor, I want an atmospheric arrival, so that the first seconds set the mood without making me wait.

#### Acceptance Criteria

1. WHEN the App loads and Calm_Mode is off, THE Intro SHALL show a dark screen, then a flickering candle lighting an unlit mirror.
2. WHEN the candle has lit the mirror, THE Intro SHALL write the Tagline on the glass as a finger-drawn SVG stroke animation.
3. WHEN the Tagline is written, THE Intro SHALL make the demo picker glow.
4. THE Tagline SHALL be present in the DOM as readable text from first render, so that assistive technology can read it during the Intro.
5. WHEN the user presses any key or clicks or taps anywhere during the Intro, THE Intro SHALL end and show the final state at once.
6. THE Intro SHALL leave the Top_Bar controls operable from the first render, so that no input is blocked.
7. THE Intro SHALL run once per page load and not repeat after a reveal.
8. WHILE Calm_Mode is on, THE App SHALL skip the Intro and show the Tagline and the lit mirror at once.
9. THE Intro SHALL contain no Flash and a candle flicker of no more than 3 brightness changes per second.
10. WHEN the user activates "Reveal the twin" during the Intro, THE Intro SHALL end and the reveal SHALL proceed.

### Requirement 9: Calm mode

**User Story:** As a visitor who is sensitive to motion, I want one switch that makes the whole app still, so that I can use it comfortably and still see every monster.

#### Acceptance Criteria

1. THE Calm_Toggle SHALL be visible in the Top_Bar at all times, with the accessible name "Calm mode" and `aria-pressed` reflecting its state.
2. WHERE the user's browser reports `prefers-reduced-motion: reduce`, THE App SHALL start with Calm_Mode on and the Calm_Toggle pressed.
3. WHEN the Calm_Toggle is switched on, THE App SHALL stop every Effect, including particles, flicker, ripple, shake, pulse, shiver, fog, Shatter and Intro.
4. WHILE Calm_Mode is on, THE App SHALL light the room (no Darkness) and show every Creature in a static pose.
5. WHILE Calm_Mode is on, THE App SHALL set the computed `animation-name` of every element in the App to `none` and the computed `transition-duration` to `0s`, except for opacity or colour transitions of 0.01s or less.
6. WHILE Calm_Mode is on, THE Frame_Loop SHALL schedule no animation frames.
7. WHEN the Calm_Toggle changes, THE App SHALL store the state in `localStorage` under a documented key inside a `try`/`catch` block.
8. IF `localStorage` is unavailable or throws, THEN THE App SHALL keep the Calm_Mode state in memory for the session and show no error to the user.
9. WHEN the App loads and `localStorage` holds a Calm_Mode state, THE App SHALL start with that state, unless `prefers-reduced-motion: reduce` is set, in which case Calm_Mode SHALL be on.
10. WHEN the Calm_Toggle is switched off while `prefers-reduced-motion: reduce` is set, THE App SHALL keep Calm_Mode on and keep the Calm_Toggle pressed, and show the text "Your system asks for reduced motion."
11. WHEN Calm_Mode turns on during a playing Effect, THE App SHALL end that Effect within 100 ms.

### Requirement 10: Keyboard and dialog accessibility

**User Story:** As a keyboard or screen-reader user, I want every control reachable with a clear focus indicator, so that I can use the whole app without a pointer.

#### Acceptance Criteria

1. THE App SHALL make every interactive control reachable and operable by keyboard alone.
2. THE App SHALL show a visible focus indicator with a contrast ratio of 3:1 or more against adjacent colours on every focusable element, including Creatures and Bestiary_Rows.
3. WHEN the user opens the Bind_Dialog, THE App SHALL open it with `HTMLDialogElement.showModal` and move focus into the dialog.
4. WHILE the Bind_Dialog is open, THE App SHALL keep keyboard focus inside it.
5. WHEN the Bind_Dialog closes, THE App SHALL return focus to the "Bind with Kiro" button.
6. WHEN the user presses Escape while the Bind_Dialog is open, THE App SHALL close it.
7. WHEN the Bestiary_Drawer is open and the user presses Escape, THE App SHALL close the drawer and return focus to the Bestiary_Toggle.
8. THE App SHALL mark every Decorative_Canvas `aria-hidden="true"` and exclude it from the tab order.
9. THE App SHALL keep a contrast ratio of 4.5:1 or more for all text in the UI chrome (Top_Bar, Bestiary_Drawer, Dock, Bind_Dialog, Paste_Field, Caption), measured against its real backing.
10. THE App SHALL expose the Mirror region with an accessible name and the Bestiary_Drawer as a labelled region.
11. WHEN the user activates "Reveal the twin" with text in the Paste_Field, THE App SHALL collapse the Paste_Field panel and start the reveal exactly as the current paste path does, and WHEN the user presses Escape in the Paste_Field, THE App SHALL collapse the panel and keep the text.
12. IF the pasted HTML is empty after sanitising, THEN THE App SHALL keep the error text "Nothing was left after removing scripts. Paste a full HTML page." visible in a `role="alert"` element in the Top_Bar.

### Requirement 11: Flash safety

**User Story:** As a visitor with photosensitive epilepsy, I want no effect to flash, so that the app is safe to open.

#### Acceptance Criteria

1. THE App SHALL produce no more than 3 Flashes in any one-second period, from any single Effect or from all Effects combined.
2. THE App SHALL keep every Effect that changes brightness (candle flicker, silver flash, shiver, heartbeat) below the WCAG 2.3.1 general flash and red flash thresholds.
3. THE Shatter silver flash, the shiver and the heartbeat SHALL share one flash budget, so that their combined count stays within the limit of acceptance criterion 1.
4. THE flash budget SHALL be a pure, deterministic function that takes event times and returns whether a new brightness event is allowed.
5. FOR ALL sequences of requested brightness events, the flash budget SHALL admit no more than 3 events in any one-second window (invariant property).

### Requirement 12: Performance and the shared frame loop

**User Story:** As a visitor on a laptop, I want the effects to run at 60fps, so that the interface feels smooth and does not drain my battery.

#### Acceptance Criteria

1. THE App SHALL run every animated Effect from the single Frame_Loop and call `requestAnimationFrame` from no other place.
2. WHEN no Effect is animating, THE Frame_Loop SHALL stop and schedule no further frames.
3. WHEN an Effect registers, THE Frame_Loop SHALL start if it is stopped.
4. WHILE the document is hidden, THE Frame_Loop SHALL stop, and WHEN the document becomes visible, THE Frame_Loop SHALL resume if any Effect is registered.
5. THE App SHALL size each Decorative_Canvas to its CSS size multiplied by `devicePixelRatio`, and resize it when the Mirror size or `devicePixelRatio` changes.
6. THE Frame_Loop SHALL pass each Effect a time delta so that Effect speed does not depend on the display refresh rate.
7. THE Frame_Loop SHALL accept an injected clock and scheduler, so that tests can drive it with no real timers.
8. THE Effects SHALL draw each frame within a budget of 8 ms on a typical laptop, measured by a recorded run, and the measured value SHALL be written to `receipts.json` by a script, not by hand.
9. IF an Effect throws during a frame, THEN THE Frame_Loop SHALL remove that Effect, log the error to the console, and keep running the other Effects.

### Requirement 13: Incremental delivery, tests and release

**User Story:** As the maintainer, I want every increment shippable and verified, so that the app is never broken between tasks.

#### Acceptance Criteria

1. THE App SHALL pass `npm test`, `npm run lint`, `npm run build` and the Playwright suite, including the app-UI axe test of R13.6, after each of Requirements 1 to 8 is implemented, in that order, starting with the first increment.
2. THE App SHALL keep `src/core` byte-identical to its state before this feature, and exported specs for the same input SHALL stay byte-identical.
3. THE App SHALL keep the accessible names, roles and test IDs used by existing e2e tests: "Pick a demo page", "Or paste your page's HTML", "Reveal the twin", "Mirror reveal", group "Possession", "Hear it", "Stop", `caption-line`, the "Download Kiro spec" button, the `.mark` class, the level 1 heading "Doppelgänger", the `status` role, and the Honesty_Note text.
4. THE existing e2e specs (smoke-load, smoke-demo-audit, smoke-contrast, smoke-honesty, bind) SHALL pass unchanged.
5. THE App SHALL satisfy every existing e2e locator on first render or after "Reveal the twin" without any test step that opens a dialog or drawer, and without the App opening one automatically. The Paste_Field (R1.5), the Bestiary_Rows at a 1280px viewport (R1.6) and the Dock_Download_Button (R1.18) are visible by default, and each locator in e2e/*.spec.ts SHALL match exactly one element (Playwright strict mode) whether the Bind_Dialog is open or closed (R1.19).
6. THE e2e suite SHALL include, from the first increment, a new file `e2e/smoke-axe-ui.spec.ts` with a test that reveals the bakery demo, runs axe-core on the App UI excluding the sandboxed iframes and the Decorative_Canvases, and expects zero violations.
7. THE e2e suite SHALL include a test that turns on Calm_Mode and verifies that no element has a running CSS animation, no Decorative_Canvas is animating, the Frame_Loop is stopped, and every Monster is still visible.
8. THE unit test suite SHALL include a determinism test: FOR ALL Shatter_Seeds, origins and Mirror sizes, generating crack geometry twice SHALL give equal results, and the geometry SHALL finish within 900 ms of simulated time.
9. THE unit test suite SHALL include tests for the flash budget (Requirement 11.5), the Frame_Loop lifecycle (Requirement 12.2 to 12.4, 12.9) and the Calm_Mode persistence round trip (store then load returns the stored state, including when `localStorage` throws).
10. WHERE a Test_Seam is provided, THE App SHALL expose it with no effect on the production behaviour shown to visitors.
11. THE App SHALL add no entry to `dependencies` or `devDependencies` in `package.json` for this feature.
12. THE App SHALL make no network request at runtime.
13. WHEN all increments are complete, THE maintainer SHALL commit the work with a message that carries no AI attribution.
14. THE App SHALL keep the ethics rules: no Monster copy frames a user or disability as the barrier, AI-written text is marked "needs human review", and a healed or clean state never claims "accessible" or "compliant".
