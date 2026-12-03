# Requirements Document

## Introduction

Possession is the moment a visitor hears a page the way a screen-reader user meets it. A pure walk of the page's accessibility tree produces an ordered list of utterances. The mirror area reads those utterances aloud with the Web Speech API, shows live captions, and highlights the spoken element on the twin. A second mode reads the same page with named things spoken by their names, so the visitor can compare before and after.

The feature is an approximation of a screen reader and is labelled as one. It adds no network calls and no LLM calls. Barriers are the subject of the copy; people who use assistive technology are never the subject.

Acceptance criteria use stable IDs `R<story>.<n>`. Utterances for violating elements carry the existing `DG-<rule>-<n>` ID from `BestiaryEntry.earId`.

## Glossary

- **Possession**: The feature described in this document.
- **A11y_Walk**: The pure function in `src/core/a11yWalk.ts` that walks a Document in reading order and returns Utterance records.
- **Utterance**: A record `{ text, role, name, earId?, selector? }`. `text` is the string spoken and captioned, `role` is the spoken role word, `name` is the accessible name (empty string when absent), `earId` is the `DG-<rule>-<n>` ID of a matching bestiary violation, and `selector` is present on every Utterance and is the matching Bestiary_Entry's axe selector, otherwise a deterministic ancestor-indexed CSS path that resolves to exactly that element in the same Document.
- **Walk_Mode**: Either `as-met` (unnamed controls are spoken as a screen reader announces them) or `healed` (named things are spoken with their names, and the barrier-driven fallbacks are replaced by the name the element would have once fixed).
- **Reading_Order**: Depth-first DOM order of the rendered tree, skipping elements that are hidden from the accessibility tree (`hidden` attribute, `aria-hidden="true"`, `display: none` or `visibility: hidden` inline styles).
- **Bestiary_Entry**: An existing `BestiaryEntry` from `src/core/bestiary.ts`.
- **Voice_Player**: The UI controller that plays, pauses, resumes and stops utterances through the Web Speech API or the timer fallback.
- **Caption_Line**: The always-visible text element that shows the `text` of the current Utterance.
- **Twin**: The right-hand iframe in the mirror that shows the page with its barriers.
- **Spoken_Highlight**: The visual outline drawn on the Twin around the element for the current Utterance.
- **Speech_API**: `window.speechSynthesis` and `SpeechSynthesisUtterance`.
- **Timer_Fallback**: The mode in which captions advance on a timer because the Speech_API is unavailable.
- **Approximation_Label**: The visible text stating that Possession approximates a screen reader and is not one.
- **Mirror_Area**: The region of the app rendered by `MirrorFrame` and the controls placed with it.

## Requirements

### Requirement 1: Walk the accessibility tree in reading order

**User Story:** As a developer, I want a deterministic walk of the page's accessibility tree, so that the spoken page is reproducible and testable.

#### Acceptance Criteria

1. R1.1 THE A11y_Walk SHALL accept a Document, an array of Bestiary_Entry values and a Walk_Mode, and SHALL return an array of Utterance records in Reading_Order.
2. R1.2 THE A11y_Walk SHALL compute each accessible name with `dom-accessibility-api` `computeAccessibleName`.
3. R1.3 THE A11y_Walk SHALL read no global other than the Document passed in, and SHALL call neither `Date.now` nor `Math.random`.
4. R1.4 THE A11y_Walk SHALL leave the passed Document's serialized HTML unchanged.
5. R1.5 WHEN an element is hidden from the accessibility tree, THE A11y_Walk SHALL return no Utterance for that element or any of its descendants.
6. R1.6 WHEN a text node holds non-whitespace text outside a named control, THE A11y_Walk SHALL return one Utterance with role `text` whose `text` is the whitespace-collapsed content.
7. R1.7 WHEN the Document contains a heading, link, button, image, form control or landmark, THE A11y_Walk SHALL return an Utterance whose `role` is the element's explicit ARIA role or its implicit role.
8. R1.8 FOR ALL Documents and Walk_Modes, calling THE A11y_Walk twice with equal inputs SHALL return deeply equal results (determinism property).
9. R1.9 FOR ALL Documents, THE A11y_Walk SHALL return the same Utterance sequence when the Document is serialized and parsed again (round-trip property).
10. R1.10 THE A11y_Walk SHALL set a non-empty `selector` on every Utterance, equal to the matching entry's last axe `target` entry when one exists, otherwise a deterministic ancestor-indexed CSS path that resolves to exactly the element that produced the Utterance.

### Requirement 2: Speak unnamed controls as a screen reader announces them

**User Story:** As a visitor, I want unnamed controls to sound the way they sound to a screen-reader user, so that I understand what the barrier does.

#### Acceptance Criteria

1. R2.1 WHEN an `img` has no `alt` attribute and has a `src` with a file name, THE A11y_Walk SHALL return an Utterance with role `image` and `text` equal to `image, ` followed by the file name with every `.` replaced by ` dot ` (for `IMG_4471.jpg`, `image, IMG_4471 dot jpg`).
2. R2.2 WHEN an `img` has no `alt` attribute and has no `src` file name, THE A11y_Walk SHALL return an Utterance with `text` equal to `image`.
3. R2.3 WHEN an `a` element with an `href` has an empty accessible name, THE A11y_Walk SHALL return an Utterance with `text` equal to `link`.
4. R2.4 WHEN a `button` element has an empty accessible name, THE A11y_Walk SHALL return an Utterance with `text` equal to `button`.
5. R2.5 WHEN an `input` or `textarea` element that accepts text has an empty accessible name, THE A11y_Walk SHALL return an Utterance with `text` equal to `edit text`.
6. R2.6 WHEN an `img` has `alt=""`, THE A11y_Walk SHALL return no Utterance for that image.
7. R2.7 WHEN a control has a non-empty accessible name in `as-met` mode, THE A11y_Walk SHALL return an Utterance whose `text` is the role word, a comma, a space and the accessible name (for example `link, Order a cake`).
8. R2.8 THE A11y_Walk SHALL set `name` to the empty string for every Utterance whose accessible name is empty.
9. R2.9 WHERE the file name in an `img` `src` contains characters outside letters, digits, `_`, `-` and `.`, THE A11y_Walk SHALL replace each such character with a space in `text`.
10. R2.10 WHEN a `src` is a `data:` URI or has no path segment, THE A11y_Walk SHALL treat the image as having no `src` file name.

### Requirement 3: Carry the EARS ID of each barrier

**User Story:** As a developer, I want each utterance for a failing element to name the requirement it breaks, so that I can trace what I hear to the spec.

#### Acceptance Criteria

1. R3.1 WHEN an element matches a selector in a Bestiary_Entry, THE A11y_Walk SHALL set `earId` on that element's Utterance to the entry's `earId`.
2. R3.2 FOR ALL Documents in which axe reports an `image-alt`, `link-name`, `button-name` or `label` violation on an element that the walk speaks, THE A11y_Walk SHALL return an Utterance carrying that violation's `earId` (coverage property).
3. R3.3 WHEN an element matches no Bestiary_Entry, THE A11y_Walk SHALL leave `earId` undefined on that Utterance.
4. R3.4 WHEN a Bestiary_Entry selector matches no element in the Document, THE A11y_Walk SHALL ignore that entry and SHALL return the remaining Utterances unchanged.
5. R3.5 THE A11y_Walk SHALL set `selector` on every Utterance that has an `earId` to the matching axe selector, so the UI can locate the element on the Twin.
6. R3.6 FOR ALL Documents and Bestiary_Entry arrays, every `earId` in the returned Utterances SHALL be an `earId` from the input array (no invented IDs).
7. R3.7 WHILE Walk_Mode is `healed`, THE A11y_Walk SHALL keep `earId` and `selector` on the Utterances for elements that match a Bestiary_Entry.

### Requirement 4: Keep utterances free of markup

**User Story:** As a visitor, I want captions and speech to contain only readable words, so that I never hear or see tag soup.

#### Acceptance Criteria

1. R4.1 THE A11y_Walk SHALL return `text`, `role` and `name` values that contain no `<` or `>` characters originating from markup.
2. R4.2 FOR ALL Documents, including Documents whose text content or attribute values contain markup-like strings, THE A11y_Walk SHALL return Utterances whose `text` never matches the pattern `<[a-zA-Z/!]` after decoding (no-raw-HTML property).
3. R4.3 WHEN an attribute value used for speech contains `<` followed by a tag-like string, THE A11y_Walk SHALL strip each tag-like substring from that value before it enters `text`.
4. R4.4 THE A11y_Walk SHALL return `text` values that are trimmed, contain no consecutive whitespace characters, and are non-empty.
5. R4.5 THE Caption_Line SHALL render the Utterance `text` as a React text child and SHALL NOT use `dangerouslySetInnerHTML`.

### Requirement 5: Heal mode for before-and-after listening

**User Story:** As a visitor, I want to hear the page as if the barriers were fixed, so that I can compare the two experiences.

#### Acceptance Criteria

1. R5.1 WHILE Walk_Mode is `healed`, THE A11y_Walk SHALL speak each control that has a non-empty accessible name as the role word, a comma, a space and that name.
2. R5.2 WHILE Walk_Mode is `healed`, THE A11y_Walk SHALL speak an unnamed control using the best available fallback name, taken in this order: `title` attribute, `placeholder` attribute, `alt`-free image file name spoken as words (extension dropped, every run of characters other than letters and digits replaced by one space, so `photos/sourdough-miche.jpg` becomes `sourdough miche`), then the role word alone.
3. R5.3 WHILE Walk_Mode is `healed`, THE A11y_Walk SHALL speak `link` or `button` or `edit text` for an unnamed control that has none of the fallbacks in R5.2.
4. R5.4 WHEN the Voice_Player switches Walk_Mode, THE Voice_Player SHALL stop playback, reset the current position to the first Utterance and recompute Utterances from the same Document.
5. R5.5 THE Mirror_Area SHALL show a toggle labelled "Hear it healed" that has `aria-pressed` equal to `true` while Walk_Mode is `healed` and `false` otherwise.
6. R5.6 THE Mirror_Area SHALL show a note beside the toggle, in text, that healed speech is an illustration of what names would be announced and that any generated or fallback name needs human review.
7. R5.7 FOR ALL Documents, the number of Utterances in `healed` mode SHALL be at least the number in `as-met` mode minus the number of images with `alt=""` (monotonicity property).

### Requirement 6: Hear it, with captions

**User Story:** As a visitor, I want a "Hear it" button that reads the page aloud with captions, so that I experience the page as some visitors do.

#### Acceptance Criteria

1. R6.1 WHEN the app is in the `audited` phase, THE Mirror_Area SHALL show a button labelled "Hear it".
2. R6.2 WHILE the app is in the `idle`, `loading` or `error` phase, THE Mirror_Area SHALL show no "Hear it" button.
3. R6.3 WHEN the visitor activates "Hear it", THE Voice_Player SHALL compute Utterances from the Twin's Document and begin playback at the first Utterance.
4. R6.4 WHILE Voice_Player is playing, THE Voice_Player SHALL speak each Utterance `text` with one `SpeechSynthesisUtterance` and advance to the next Utterance when the previous one ends.
5. R6.5 THE Caption_Line SHALL be visible whenever the Voice_Player is playing or paused, and SHALL show the `text` of the current Utterance.
6. R6.6 THE Caption_Line SHALL render in a container with `aria-hidden="true"` so that an assistive-technology user's own screen reader does not announce each caption twice.
7. R6.7 WHEN the final Utterance ends, THE Voice_Player SHALL move to the `stopped` state and show the Caption_Line text "End of page".
8. R6.8 WHEN the Walk returns zero Utterances, THE Voice_Player SHALL show the message "Nothing on this page reaches the speech voice. Try a page with visible content." and SHALL start no playback.
9. R6.9 WHILE Voice_Player is playing, THE Voice_Player SHALL cancel any queued speech before it speaks the next Utterance, so that at most one `SpeechSynthesisUtterance` is queued at a time (invariant property).
10. R6.10 WHEN the Speech_API raises an `error` event on an utterance other than `canceled` or `interrupted`, THE Voice_Player SHALL stop playback and show a message naming the error and telling the visitor to press "Hear it" to try again.

### Requirement 7: Highlight the spoken element on the Twin

**User Story:** As a visitor, I want to see which element is being read, so that I can connect the sound to the page.

#### Acceptance Criteria

1. R7.1 WHILE an Utterance is current and has a `selector`, THE Voice_Player SHALL apply the Spoken_Highlight to the element matching that selector in the Twin's Document.
2. R7.2 WHEN the current Utterance changes, THE Voice_Player SHALL remove the Spoken_Highlight from the previous element before applying it to the next (invariant: at most one highlighted element at a time).
3. R7.3 WHEN playback stops or ends, THE Voice_Player SHALL remove the Spoken_Highlight from the Twin.
4. R7.4 WHEN the highlighted element is outside the Twin's visible area, THE Voice_Player SHALL scroll the mirror viewport so that the element is inside it.
5. R7.5 WHILE the user agent reports `prefers-reduced-motion: reduce`, THE Voice_Player SHALL apply the Spoken_Highlight as a static outline and SHALL scroll with `behavior: "auto"`.
6. R7.6 WHILE the user agent does not report `prefers-reduced-motion: reduce`, THE Voice_Player SHALL apply the Spoken_Highlight with a transition no longer than 200 ms.
7. R7.7 THE Voice_Player SHALL highlight the element identified by the `selector` that R1.10 guarantees on every Utterance, so every spoken element can be highlighted.
8. R7.8 THE Spoken_Highlight SHALL be drawn with a colour pair that has a contrast ratio of at least 3:1 against both the `--tarnish` and `--silver` tokens.
9. R7.9 THE Voice_Player SHALL highlight the Twin's element and SHALL NOT change the Twin's served `cleanHtml` string (the iframe sandbox remains `allow-same-origin` only).
10. R7.10 WHEN the Spoken_Highlight is applied while the crack slider hides the element behind the living side, THE Voice_Player SHALL move `sliderPosition` to 35 or lower so that the element shows on the Twin.

### Requirement 8: Playback controls

**User Story:** As a visitor, I want play, pause, stop and a rate control, so that I can listen at my own pace with a keyboard.

#### Acceptance Criteria

1. R8.1 WHILE Voice_Player is in the `playing` state, THE Mirror_Area SHALL show a button labelled "Pause".
2. R8.2 WHILE Voice_Player is in the `paused` state, THE Mirror_Area SHALL show a button labelled "Resume".
3. R8.3 WHILE Voice_Player is in the `playing` or `paused` state, THE Mirror_Area SHALL show a button labelled "Stop".
4. R8.4 WHEN the visitor activates "Pause", THE Voice_Player SHALL pause speech, keep the current Utterance and caption, and enter the `paused` state.
5. R8.5 WHEN the visitor activates "Resume", THE Voice_Player SHALL continue from the current Utterance and enter the `playing` state.
6. R8.6 WHEN the visitor activates "Stop", THE Voice_Player SHALL cancel speech, clear the Spoken_Highlight, reset the position to the first Utterance and enter the `stopped` state.
7. R8.7 THE Mirror_Area SHALL show a rate control labelled "Speaking rate" that offers values from 0.5 to 2 in steps of 0.25 and defaults to 1.
8. R8.8 WHEN the visitor changes the speaking rate, THE Voice_Player SHALL apply the new rate to the next Utterance spoken.
9. R8.9 THE Mirror_Area SHALL make every playback control reachable with the Tab key and operable with the Enter or Space key, or the arrow keys for the rate control, with a visible focus indicator.
10. R8.10 WHEN the visitor presses the Escape key while focus is inside the playback controls and Voice_Player is playing or paused, THE Voice_Player SHALL behave as for "Stop".
11. R8.11 WHEN playback state changes, THE Mirror_Area SHALL keep keyboard focus on the control the visitor activated, or on its replacement control when the activated control is swapped (for example "Pause" to "Resume").
12. R8.12 THE Mirror_Area SHALL give each playback control an accessible name equal to its visible label.
13. R8.13 WHEN the app leaves the `audited` phase or the page under audit changes, THE Voice_Player SHALL cancel speech and clear the Spoken_Highlight.
14. R8.14 WHEN the component unmounts, THE Voice_Player SHALL cancel speech and clear any timer.

### Requirement 9: Fallback when speech is unavailable

**User Story:** As a visitor whose browser has no speech voice, I want the captions to keep going, so that I still follow the page.

#### Acceptance Criteria

1. R9.1 IF `window.speechSynthesis` or `SpeechSynthesisUtterance` is undefined, THEN THE Voice_Player SHALL use the Timer_Fallback.
2. R9.2 WHILE the Timer_Fallback is active and Voice_Player is playing, THE Voice_Player SHALL advance to the next Utterance after a duration of `max(1200, 60000 / (150 * rate) * wordCount)` milliseconds, where `wordCount` is the number of whitespace-separated words in the current Utterance `text`.
3. R9.3 WHILE the Timer_Fallback is active, THE Mirror_Area SHALL show the note "Voice is unavailable in this browser. Captions will keep going without sound."
4. R9.4 WHILE the Timer_Fallback is active, THE Voice_Player SHALL support play, pause, resume, stop and the rate control with the same observable behaviour as with the Speech_API, except for sound.
5. R9.5 IF the Speech_API is available but `getVoices()` returns no voices after the `voiceschanged` event or 1000 ms, THEN THE Voice_Player SHALL use the Timer_Fallback and show the note in R9.3.
6. R9.6 THE Voice_Player SHALL make no network request, and WHERE a voice has `localService` equal to `false`, THE Voice_Player SHALL prefer a voice with `localService` equal to `true` when one matches the document language.
7. R9.7 THE unavailable-voice note SHALL be exposed with `role="status"`.
8. R9.8 FOR ALL rate values in the supported range and all word counts of at least 1, the Timer_Fallback duration SHALL be at least 1200 ms and SHALL not increase when rate increases (monotonicity property).

### Requirement 10: Label the approximation

**User Story:** As a visitor, I want to be told this is an approximation, so that I do not take it for a real screen reader.

#### Acceptance Criteria

1. R10.1 WHILE the "Hear it" button is shown, THE Mirror_Area SHALL show the Approximation_Label with the text "An approximation of a screen reader, not a real one. Real screen readers differ in voice, verbosity and keyboard commands."
2. R10.2 THE Approximation_Label SHALL be associated with the playback controls through `aria-describedby`.
3. R10.3 THE Approximation_Label SHALL be visible without any interaction while the playback controls are visible.
4. R10.4 THE Possession copy SHALL contain none of the words "accessible", "compliant" or "certified" as a claim about the audited page.
5. R10.5 WHEN playback reaches the `stopped` state after the final Utterance, THE Mirror_Area SHALL keep the existing HonestyNote text visible in the verdict area.
6. R10.6 THE Possession copy SHALL describe the barrier as the cause of a poor listening experience, and SHALL NOT describe visitors, people with disabilities or assistive-technology users as scary, broken or pitiable.
7. R10.7 THE Possession copy SHALL name no third-party brand, product or site (for example no screen-reader product names).
8. R10.8 THE Possession buttons SHALL carry labels that state the action ("Hear it", "Hear it healed", "Pause", "Resume", "Stop") and SHALL carry no arrow suffix.

### Requirement 11: Constraints on the implementation

**User Story:** As a maintainer, I want Possession to follow the project's rules, so that it stays deterministic, offline and safe.

#### Acceptance Criteria

1. R11.1 THE A11y_Walk SHALL reside in `src/core/a11yWalk.ts` and SHALL import no module from `src/ui` and no React module.
2. R11.2 THE Possession feature SHALL make zero network requests at runtime and zero LLM calls.
3. R11.3 THE Possession feature SHALL read the Twin's Document from the existing sanitized `cleanHtml` iframe, and SHALL NOT add `allow-scripts` to any iframe sandbox.
4. R11.4 IF the A11y_Walk throws, THEN THE Voice_Player SHALL show a message that names the failure and tells the visitor to reveal the page again, and SHALL start no playback.
5. R11.5 THE Possession feature SHALL add only styles written as CSS Modules and CSS custom properties from `src/ui/tokens.css`.
6. R11.6 THE A11y_Walk SHALL be covered by `fast-check` property tests for the determinism property (R1.8), the coverage property (R3.2), the no-invented-ID property (R3.6) and the no-raw-HTML property (R4.2).
7. R11.7 THE Timer_Fallback duration function SHALL be a pure function in `src/core` covered by a property test for R9.8.
8. R11.8 WHEN the project's `npm test`, `npm run lint` and `npm run build` commands run, THE Possession feature SHALL pass all three with no failing test, no lint error and no build error.
