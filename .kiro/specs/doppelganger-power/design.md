# Design Document

## Overview

Doppelgänger ships as an installable Kiro power at `power/doppelganger/`, packaged to the Agent Plugins format (manifest + `dev.kiro/` overview and steering + `skills/`). The power lets any `Target_Repo` run the `ward` check and the bind/banish/ward workflow without cloning this repository.

This feature is a packaging and documentation change. It adds:

- `power/doppelganger/plugin.json` — the `Manifest`.
- `power/doppelganger/dev.kiro/INSTRUCTIONS.md` — the `Overview`.
- `power/doppelganger/dev.kiro/steering/ears-a11y.md` and `barrier-fixes.md` — the `Steering_Files`.
- `power/doppelganger/skills/ward/SKILL.md` + `scripts/ward.mjs` (the `Ward_Copy`) — the `Ward_Skill`.
- `power/doppelganger/skills/banish/SKILL.md` — the `Banish_Skill`.
- `scripts/sync-power.mjs` — the `Sync_Script`, which copies `packages/ward/ward.mjs` (`Ward_Source`) to the `Ward_Copy`.
- `power/doppelganger.test.ts` — the `Power_Test`, a Vitest suite that keeps the package internally consistent.
- A new "Install the power" section in `README.md`.

No file under `src/` changes. `packages/ward/ward.mjs` is read-only input to the sync step and is not modified.

## Architecture

```mermaid
flowchart LR
    subgraph repo["doppelganger repo"]
        WS[packages/ward/ward.mjs<br/>Ward_Source]
        BEST[src/core/bestiary.ts]
        SYNC[scripts/sync-power.mjs<br/>Sync_Script]
        TEST[power/doppelganger.test.ts<br/>Power_Test]
    end

    subgraph power["power/doppelganger/ (Agent Plugins package)"]
        MAN[plugin.json<br/>Manifest]
        OV[dev.kiro/INSTRUCTIONS.md<br/>Overview]
        ST1[dev.kiro/steering/ears-a11y.md]
        ST2[dev.kiro/steering/barrier-fixes.md]
        SK1[skills/ward/SKILL.md]
        WC[skills/ward/scripts/ward.mjs<br/>Ward_Copy]
        SK2[skills/banish/SKILL.md]
    end

    WS -- "npm run power:sync" --> SYNC
    SYNC -- "copy, byte-identical" --> WC
    BEST -. "monster names, read only" .-> TEST
    OV -. "link set" .-> TEST
    MAN -. "schema fields" .-> TEST
    WS -. "byte compare" .-> TEST
    WC -. "byte compare" .-> TEST
    ST1 & ST2 & SK1 & SK2 -. "existence + content" .-> TEST
```

Two runtime surfaces matter:

1. **Build time in this repo**: `npm run power:sync` keeps `Ward_Copy` in lockstep with `Ward_Source`. `npm test` runs `Power_Test` alongside the existing suite (picked up by the existing `include: ['**/*.test.{ts,tsx}']` glob in `vite.config.ts`).
2. **Install time / agent time in a Target_Repo**: Kiro reads `plugin.json`, shows `INSTRUCTIONS.md` on activation, and the agent follows `skills/ward/SKILL.md` and `skills/banish/SKILL.md` as Markdown procedures. None of this is exercised by this repo's test suite — it is validated by the structural/content checks in `Power_Test` instead, since the actual agent-time behavior lives outside this repo's runtime.

## Components and Interfaces

### Manifest (`power/doppelganger/plugin.json`)

A static JSON file conforming to the Agent Plugins schema. Fields: `$schema`, `name`, `version`, `description`, `author` (`{ "name": string }`), `homepage`, `repository`, `license`, `keywords`, `extensions`. No `displayName` or other key — the schema's `additionalProperties: false` is enforced by `Power_Test` (R1.4, R8.4).

`description` begins with the exact `Power_Title`: `"Doppelgänger: banish accessibility barriers"`.

### Overview (`power/doppelganger/dev.kiro/INSTRUCTIONS.md`)

Markdown shown on activation. Contents:
- One paragraph defining the evil twin / Monster framing (R2.1).
- A Bestiary table (Monster, axe rule, WCAG SC) copied from `src/core/bestiary.ts`'s `MONSTER_MAP` plus `The Wraith` (R2.2, R2.8).
- The `EARS_ID` scheme explanation (R2.3).
- One `##`/`###` heading each for Bind, Banish, Ward (R2.4).
- The exact `Honesty_Line` substring (R2.5).
- The ethics line: barrier is the Monster, never the user (R2.6).
- A relative-path link to every `Steering_File` and every skill directory, and no link to anything else (R2.7, R2.9).

### Steering files

- `ears-a11y.md`: how to write/read a `DG-<rule>-<n>` requirement, one EARS_ID per requirement, one example per EARS pattern used for barriers (`WHEN`/`IF`/`THE SYSTEM SHALL`), each example's ID matching `DG-[a-z0-9-]+-[0-9]+`, and the "no detectable barriers ≠ accessible/compliant" rule.
- `barrier-fixes.md`: one heading per barrier (alt text, label, link name, button name, page language, color contrast), each naming its Bestiary Monster, instructing a real fix (accessible name/text alternative/language/contrast while staying visible and in the a11y tree), forbidding `display: none` / `aria-hidden` / removal as fixes, requiring "needs human review" on AI-authored text, and directing the agent to read the axe help text first for any Wraith-classified barrier.

### Ward skill (`power/doppelganger/skills/ward/`)

`SKILL.md` has YAML front matter `name: ward` plus a non-empty `description`, and instructs, in order: run `node <skill>/scripts/ward.mjs install`; ask the user before adding `jsdom`/`axe-core` devDependencies, stopping and reporting if declined; once installed, run `node <skill>/scripts/ward.mjs check`; on a reported violation, quote the `EARS_ID` and fix per `barrier-fixes.md`; state no network/LLM calls are made; state a pass means "no detectable barriers of these kinds", never "accessible"/"compliant".

`scripts/ward.mjs` is the `Ward_Copy`, a byte-identical copy of `Ward_Source` (`packages/ward/ward.mjs`), which already implements `install`, `check [files…]`, and `hook` — unchanged by this feature.

### Banish skill (`power/doppelganger/skills/banish/`)

`SKILL.md` has YAML front matter `name: banish` plus a non-empty `description`, and instructs: find an `A11y_Spec` under `.kiro/specs/*-a11y/`; if none, tell the user to bind first and stop; if more than one, ask which to use; work the tasks in document order, one barrier at a time; after each fix, run the Ward_Skill's check before the next task; on a violation for the barrier just fixed, correct it before moving on; use `barrier-fixes.md` (referenced by relative path) as the fix source; on completion, report using the `Honesty_Line` and list the `EARS_IDs` the ward no longer reports.

### Sync script (`scripts/sync-power.mjs`)

```
sync(sourcePath, destPath):
  if not exists(sourcePath):
    stderr "ward source missing: <sourcePath> — run from repo root with packages/ward/ward.mjs present"
    exit 1
  mkdir(dirname(destPath), recursive: true)
  bytes = readFile(sourcePath)
  writeFile(destPath, bytes)
  exit 0
```

Invoked as `node scripts/sync-power.mjs` and wired to the npm script `power:sync` (R6.4). Pure copy, no transform — this is what makes R6.2/R6.3/R6.5 checkable as byte-equality.

### Power_Test (`power/doppelganger.test.ts`)

A Vitest file, picked up automatically by the existing `include` glob. It:
- Parses and validates `plugin.json` against the allowed-key list and required fields.
- Parses `INSTRUCTIONS.md`, extracts its relative-path links and its Bestiary-table Monster names, and compares them against the real file set under `power/doppelganger/dev.kiro/steering/` + `skills/*/SKILL.md`, and against `MONSTER_MAP` keys (imported from `src/core/bestiary.ts`, read-only).
- Diffs `Ward_Copy` against `Ward_Source` byte for byte.
- Greps steering/skill files for required substrings/headings/front matter and for banned attribution/brand strings.
- Asserts the `Honesty_Line` appears verbatim in the Overview.

## Data Models

No persisted or runtime data model is introduced. The feature's "data" is static text/JSON files plus two small pure functions extracted for testability:

```ts
// power/doppelganger.test.ts (test-local helpers, not shipped)

interface ManifestShape {
  $schema?: string;
  name?: string;
  version?: string;
  description?: string;
  author?: { name?: string };
  homepage?: string;
  repository?: string;
  license?: string;
  keywords?: string[];
  extensions?: unknown;
}

const ALLOWED_MANIFEST_KEYS = [
  '$schema', 'name', 'version', 'description',
  'author', 'homepage', 'repository', 'license', 'keywords', 'extensions',
] as const;

/** True iff every key of obj is in allowedKeys. Pure. */
function hasOnlyAllowedKeys(obj: Record<string, unknown>, allowedKeys: readonly string[]): boolean;

/** Extracts the set of relative-path links (markdown `](path)` targets) from Overview text. Pure. */
function extractLinkedPaths(overviewMarkdown: string): Set<string>;

/** Extracts Monster names from the Overview's Bestiary table rows. Pure. */
function extractOverviewMonsterNames(overviewMarkdown: string): Set<string>;
```

`extractLinkedPaths`'s result is compared against a real `readdirSync`-produced set in the test (set equality: linked set == existing steering/skill file set). This is an I/O boundary, so the comparison itself is example-based even though the two pure extraction helpers above are property-testable in isolation.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

This applies to the two pieces of this feature that are genuine pure functions over a varying input space: the `Sync_Script`'s copy behavior (file bytes as input) and the set/byte comparison logic the `Power_Test` relies on (arbitrary byte buffers and arbitrary file-set pairs as input). Everything else in this feature — manifest fields, Overview prose, steering content, skill instructions, README sections — is fixed, static content with one correct answer, so it is covered by unit/example tests instead (see Testing Strategy).

### Reflection on redundant properties

- R6.2 ("Ward_Copy byte-identical to Ward_Source") and R6.3 ("sync copies source → dest, for any prior dest state") both reduce to one property: *for all prior destination states, running sync makes dest bytes equal source bytes.* R6.2 is the postcondition that R6.3's property already establishes, so they are expressed as a single property, the first one below.
- R6.5 (idempotence: running twice yields the same bytes as running once) is a distinct property from the first one because it quantifies over repeated application, not just prior state, so it is kept as its own, second property.
- R8.8 ("Power_Test fails when Ward_Copy differs from Ward_Source") is the general byte-equality detector that the first two property tests also rely on to assert pass/fail. It is formulated once as a property over arbitrary buffer pairs, the third property below, and reused conceptually rather than restated.
- R8.6 and R8.7 together describe one bijection: the Overview's linked-path set must equal the real steering/skill file set exactly in both directions (nothing linked that doesn't exist, nothing existing that isn't linked). Combined into the fourth property below.

### Property 1: Sync produces a byte-identical copy regardless of prior destination state

*For any* prior state of the destination path (absent, an absent parent directory, present with arbitrary different bytes, or present with the same bytes already), running the Sync_Script with a given source file's bytes results in the destination existing and being byte-identical to the source.

**Validates: Requirements 6.2, 6.3**

### Property 2: Sync is idempotent

*For any* arbitrary initial bytes at the destination path (including a missing file), running the Sync_Script twice in succession leaves the destination with the same bytes after the second run as after the first run, and both runs exit with status 0.

**Validates: Requirements 6.5**

### Property 3: Byte-equality detection is exact

*For all* pairs of byte buffers, the equality check used by Power_Test reports equal if and only if the buffers have the same length and every byte matches; flipping, inserting, or truncating a single byte in one buffer makes the check report unequal.

**Validates: Requirements 6.1, 6.2, 8.8**

### Property 4: Overview link set is a bijection with the real steering/skill file set

*For any* set of steering/skill file paths that exist on disk and any set of relative-path links extracted from the Overview, the consistency check passes if and only if the two sets are exactly equal; adding a file to either set without the other, or removing one, makes the check fail.

**Validates: Requirements 2.7, 2.9, 8.6, 8.7**

## Error Handling

- **Sync_Script, missing source (R6.6)**: print `ward: source not found: <path> — run from the repo root after packages/ward/ward.mjs exists` (path and corrective action) to stderr, exit 1. Never throws an unhandled exception.
- **Sync_Script, missing destination directory**: created with `mkdir(..., { recursive: true })` before the write; not an error condition.
- **Ward_Skill, user declines devDependencies (R5.5)**: the skill instructs the agent to stop and report that the ward check cannot run — this is a documented agent-behavior contract, not code in this repo, and is verified by asserting the instruction text exists in `SKILL.md`.
- **Banish_Skill, no or multiple A11y_Specs (R7.3, R7.4)**: likewise a documented instruction, verified by asserting the instruction text exists.
- **Power_Test**: every failure mode (R8.1–R8.10) must produce a standard Vitest assertion failure with a message naming the offending field/file/path — no silent `try/catch` that swallows a mismatch, consistent with the "errors tell the user what to do next" steering rule.

## Testing Strategy

**Property tests** (fast-check, ≥100 iterations each, tagged with the format below), covering the four properties above. These exercise the `Sync_Script`'s copy function and the comparison helpers against generated byte buffers, generated prior-destination states (via a temp directory per run), and generated file-path sets — not the static prose content.

- Tag format: `Feature: doppelganger-power, Property {n}: {property text}`
- Property 1 and 2 tests run the real `Sync_Script` against a fast-check-generated temp directory tree (`fc.uint8Array()` for file bytes, a generator over `{ missing | existingWithBytes(bytes) | missingParentDir }` for prior destination state) and assert via the same byte-equality helper used in Property 3.
- Property 3 and 4 tests run the extracted pure helpers (`hasOnlyAllowedKeys`-style comparison for bytes/sets) directly against `fc.uint8Array()` pairs and `fc.array(fc.string())`-generated path sets, with no filesystem I/O.

**Unit / example tests** (Vitest), covering the static-content criteria, each asserting a specific fixed fact about one real file:
- Manifest: valid JSON, required fields present with exact values (`name`, `version`, `license`, `repository`, `$schema`), `description` starts with `Power_Title`, `author.name` non-empty, `keywords` is a superset of the required list, no disallowed top-level key.
- Overview: contains the Honesty_Line verbatim; contains one heading each for Bind/Banish/Ward; Bestiary table Monster names ⊆ `MONSTER_MAP` monster names ∪ `"The Wraith"`; contains the ethics line.
- `ears-a11y.md` / `barrier-fixes.md`: required headings, required instructional substrings, each example EARS_ID matches `/^DG-[a-z0-9-]+-[0-9]+$/`.
- `skills/ward/SKILL.md` / `skills/banish/SKILL.md`: YAML front matter parses with the expected `name` and non-empty `description`; each required instruction substring is present, in the order given in the requirements where order matters (e.g., install before check).
- `package.json`: `scripts.power:sync` exists and its command invokes `scripts/sync-power.mjs`.
- README: "Install the power" heading exists; GitHub steps appear in the specified order; local-folder install step described; Node 20+ note present.
- Attribution/brand scan: no AI/assistant attribution strings and no disallowed third-party brand strings anywhere under `power/`.
- `npm test` determinism (R8.11): a small script-level check (or manual CI note) that running the suite twice on an unchanged tree yields the same exit code; not part of the property-test iteration budget since there is no varying input.

These are intentionally kept to one assertion group per criterion rather than expanded into many near-duplicate unit tests, per the steering guidance to let property tests carry input-space coverage and keep unit tests focused on concrete facts and edge cases (e.g., R6.6's missing-source error path, R7.3/R7.4's zero/multiple-spec branches).
