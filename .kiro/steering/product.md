---
inclusion: always
---
# Doppelgänger — product steering

**One line:** Every website has an evil twin. Doppelgänger shows it to you, Kiro banishes it, and wards keep it from coming back.

## What it does
1. **Reveal.** A page (pasted HTML or a bundled demo page) is audited in the browser with axe-core. Its accessibility barriers render as a haunted "evil twin" behind a cracked-mirror slider. Each real violation becomes a barrier monster pinned to the failing element.
2. **Possession.** A deterministic walk of the real accessibility tree is read aloud with the browser's speech synthesis, with live captions, so you hear the page the way a screen-reader user meets it ("image. IMG_4471 dot jpg. link. link."). Always labelled as an approximation of a screen reader.
3. **Bind.** One click exports a Kiro spec bundle: `.kiro/specs/<slug>-a11y/{requirements,design,tasks}.md`, one EARS acceptance criterion per violation, IDs `DG-<axe-rule>-<n>`. Deterministic: same input → byte-identical output. No LLM.
4. **Heal.** Kiro runs the tasks; a File Save hook re-audits the touched file and the mirror heals as each requirement passes.
5. **Ward.** The same requirements compile into Kiro hooks plus a Node checker (`ward`) that blocks any change reintroducing a banished barrier, quoting the EARS ID.

## The bestiary (WebAIM Million top-6 + one)
| Monster | Barrier (axe rule) | WCAG SC |
|---|---|---|
| The Fading | low contrast (`color-contrast`) | 1.4.3 |
| The Blind Eye | image without alt (`image-alt`) | 1.1.1 |
| The Nameless | input without label (`label`) | 1.3.1 / 4.1.2 |
| The Void Link | empty link (`link-name`) | 2.4.4 / 4.1.2 |
| The Faceless | button without name (`button-name`) | 4.1.2 |
| The Babbler | missing page language (`html-has-lang`) | 3.1.1 |
| The Wraith | every other axe violation | per rule |

## Ethics — non-negotiable
- **The barrier is the monster. Never the user, never disability.** Copy never frames disabled people as scary, broken or pitiable. Monsters are named after what the barrier *does* ("To a screen reader, this button has no face").
- **No overclaiming.** Automated checks catch only part of WCAG. A healed mirror means "no detectable barriers of these kinds", never "accessible" or "compliant". Say so wherever a score or "healed" state is shown.
- AI-written alt text or labels are always marked "needs human review".
- No third-party brand names, logos or sites in the app's bundled demos. Demo pages are our own.

## Numbers we may cite (verified)
WebAIM Million 2026 (1,000,000 home pages, Feb 2026): 95.9% had detected WCAG 2 failures; 56.1 errors per page on average; the six most common error types have been the same for 7 years and make up 96% of detected errors. Top six: low contrast 83.9%, missing alt 53.1%, unlabelled inputs 51%, empty links 46.3%, empty buttons 30.6%, missing lang 13.5%.
Any other number must come from a real run recorded in `receipts.json`.
