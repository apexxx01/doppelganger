# Doppelgänger

Every website has an evil twin. Doppelgänger shows it to you, Kiro banishes it, and wards keep it from coming back.

## The evil twin

The evil twin is a view of a page in which each detectable accessibility barrier appears as a Monster, pinned to the element that fails. An automated audit with axe-core finds the barriers. Each Monster is named after what the barrier does, for example "To a screen reader, this button has no face."

## The Bestiary

| Monster | axe rule | WCAG SC |
|---|---|---|
| The Fading | `color-contrast` | 1.4.3 |
| The Blind Eye | `image-alt` | 1.1.1 |
| The Nameless | `label` | 1.3.1 / 4.1.2 |
| The Void Link | `link-name` | 2.4.4 / 4.1.2 |
| The Faceless | `button-name` | 4.1.2 |
| The Babbler | `html-has-lang` | 3.1.1 |
| The Wraith | every other axe violation | per rule |

## The EARS ID scheme

Every barrier gets an ID of the form `DG-<rule>-<n>`. `<rule>` is the axe rule ID and `<n>` counts from 1 within that rule, in document order. For example, `DG-image-alt-2` is the second image without alt text. Quote the ID in task titles, fix notes and ward messages.

## Bind

Binding turns an audited page into a Kiro spec bundle at `.kiro/specs/<slug>-a11y/`, with `requirements.md`, `design.md` and `tasks.md`. Each barrier becomes one EARS acceptance criterion carrying its `DG-<rule>-<n>` ID. The same page always produces the same bundle. Read [steering/ears-a11y.md](steering/ears-a11y.md) for how to write and read these requirements.

## Banish

Banishing is working through the bound tasks, one barrier at a time, and fixing each at its source. Follow the [banish skill](../skills/banish/SKILL.md) ([SKILL.md](../skills/banish/SKILL.md)). Choose each fix using [steering/barrier-fixes.md](steering/barrier-fixes.md). A fix must keep the element visible and in the accessibility tree.

## Ward

A ward checks files against the bound requirements and blocks any change that brings a banished barrier back, quoting its `DG-<rule>-<n>` ID. It runs in Node, makes no network calls and no LLM calls. Follow the [ward skill](../skills/ward/SKILL.md) ([SKILL.md](../skills/ward/SKILL.md)).

## Honesty

Automated checks find only some barriers. A clean mirror is not a certificate.

A passing check means no detectable barriers of the checked kinds. Never describe a page as "accessible" or "compliant" on that basis. Any alt text or label written by an AI is marked "needs human review".

## Ethics

The barrier is the monster. Copy never frames disabled people as scary, broken or pitiable.
