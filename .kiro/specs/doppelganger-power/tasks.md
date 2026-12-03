# Implementation Plan: Doppelgänger Power

## Overview

Package Doppelgänger as an Agent Plugins power at `power/doppelganger/`. The design uses TypeScript for tests and Node ESM (`.mjs`) for scripts, so no language choice is needed. Work proceeds from static content (manifest, steering, skills), to the sync script and the synced ward copy, to the Overview that links everything, to the README, and then to the consistency tests. No file under `src/` and no `packages/ward/ward.mjs` changes. Final tasks run the full test, lint and build commands and commit.

Test files are split to keep each task on its own file: `power/sync.test.ts` and `power/sync.props.test.ts` cover the Sync_Script, `power/doppelganger.test.ts` is the Power_Test, and `power/doppelganger.props.test.ts` holds the comparison-helper properties. Shared pure helpers live in `power/doppelganger.helpers.ts`. The Sync_Script accepts optional source and destination arguments (defaulting to the repo paths) so tests can run it against temporary directories.

## Tasks

- [x] 1. Create the plugin manifest
  - Create `power/doppelganger/plugin.json` with `$schema`, `name` "doppelganger", `version` "0.1.0", `description` starting with "Doppelgänger: banish accessibility barriers", `author.name`, `homepage`, `repository` "https://github.com/apexxx01/doppelganger", `license` "MIT", `keywords` (all ten from R1.10) and `extensions`
  - Add no display-name field or any key outside the Manifest_Schema allowed list
  - _Requirements: R1.1, R1.2, R1.3, R1.4, R1.5, R1.6, R1.7, R1.8, R1.9, R1.10_

- [x] 2. Implement the sync script and synced ward copy
  - [x] 2.1 Write `scripts/sync-power.mjs`
    - Copy `packages/ward/ward.mjs` to `power/doppelganger/skills/ward/scripts/ward.mjs` as raw bytes with no transform
    - Accept optional `<source> <dest>` arguments, defaulting to the repo paths
    - Create the destination directory recursively when absent
    - IF the source is missing, THEN print the missing path and the action to take to stderr and exit 1; otherwise exit 0
    - Do not modify `packages/ward/ward.mjs`
    - _Requirements: R6.1, R6.3, R6.5, R6.6_

  - [x] 2.2 Wire the npm script and generate the Ward_Copy
    - Add `"power:sync": "node scripts/sync-power.mjs"` to `package.json`
    - Run `npm run power:sync` and keep the resulting `power/doppelganger/skills/ward/scripts/ward.mjs`
    - _Requirements: R6.2, R6.4_

  - [x] 2.3 Write property test for byte-identical sync
    - File: `power/sync.props.test.ts`, tag `Feature: doppelganger-power, Property 1`
    - **Property 1: Sync produces a byte-identical copy regardless of prior destination state**
    - Generate source bytes with `fc.uint8Array()` and prior destination states (missing file, missing parent directory, different bytes, same bytes) in a temp directory per run; run the real script as a child process; at least 100 runs
    - **Validates: Requirements R6.2, R6.3**

  - [x] 2.4 Write property test for sync idempotence
    - File: `power/sync.props.test.ts`, tag `Feature: doppelganger-power, Property 2`
    - **Property 2: Sync is idempotent**
    - For arbitrary initial destination bytes (including a missing file), run the script twice; assert both exit codes are 0 and the destination bytes are equal after each run
    - **Validates: Requirements R6.5**

  - [x] 2.5 Write unit test for the missing-source error path
    - File: `power/sync.test.ts`
    - Run the script with a nonexistent source; assert exit code is non-zero and stderr contains the missing path and a corrective action
    - _Requirements: R6.6_

- [x] 3. Write the steering files
  - [x] 3.1 Create `power/doppelganger/dev.kiro/steering/ears-a11y.md`
    - Explain how to write and read an EARS requirement with a `DG-<rule>-<n>` ID
    - State that each requirement carries exactly one EARS_ID, quoted in task titles and ward messages
    - Include one example per applicable EARS pattern, each with an ID matching `DG-[a-z0-9-]+-[0-9]+`
    - State that a pass means no detectable barriers of the checked kinds, never "accessible" or "compliant"
    - _Requirements: R3.1, R3.2, R3.3, R3.4, R3.5_

  - [x] 3.2 Create `power/doppelganger/dev.kiro/steering/barrier-fixes.md`
    - One heading each for image alt text, form input label, link name, button name, page language, color contrast, each naming its Monster (The Blind Eye, The Nameless, The Void Link, The Faceless, The Babbler, The Fading)
    - Require a real fix that keeps the element visible and in the accessibility tree
    - Forbid `display: none`, `aria-hidden` and removing the element as fixes
    - Require "needs human review" on any AI-written alt text or label
    - For The Wraith, direct the agent to read the axe rule help text before choosing a fix
    - _Requirements: R4.1, R4.2, R4.3, R4.4, R4.5, R4.6, R4.7_

- [x] 4. Write the skills
  - [x] 4.1 Create `power/doppelganger/skills/ward/SKILL.md`
    - YAML front matter with `name: ward` and a non-empty `description`
    - Instruct, in order: run `node <skill>/scripts/ward.mjs install`, ask the user before adding `jsdom` and `axe-core` devDependencies, then run `node <skill>/scripts/ward.mjs check`
    - If the user declines, stop and report that the ward check cannot run
    - On a violation, quote the EARS_ID and fix using `barrier-fixes.md`
    - State no network calls and no LLM calls, and that a pass is not "accessible" or "compliant"
    - _Requirements: R5.1, R5.2, R5.3, R5.4, R5.5, R5.6, R5.7, R5.8_

  - [x] 4.2 Create `power/doppelganger/skills/banish/SKILL.md`
    - YAML front matter with `name: banish` and a non-empty `description`
    - Locate an A11y_Spec under `.kiro/specs/` ending in `-a11y`; if none, tell the user to bind a page first and stop; if several, ask which to use
    - Work tasks one barrier at a time in document order; run the ward check after each fix; correct the fix if the ward reports the barrier just fixed
    - Reference `barrier-fixes.md` by relative path
    - On completion, report with the Honesty_Line and list the EARS_IDs the ward no longer reports
    - _Requirements: R7.1, R7.2, R7.3, R7.4, R7.5, R7.6, R7.7, R7.8, R7.9_

- [x] 5. Create the activation overview
  - Create `power/doppelganger/dev.kiro/INSTRUCTIONS.md`
  - Describe the evil twin, with a Bestiary table whose names, axe rules and WCAG criteria match `src/core/bestiary.ts` (plus The Wraith)
  - Describe the `DG-<rule>-<n>` scheme and give one heading each for Bind, Banish and Ward
  - Include the Honesty_Line exactly and the statement that the barrier is the monster and copy never frames disabled people as scary, broken or pitiable
  - Link by relative path to both steering files and both skill directories, and to nothing that does not exist
  - Keep the files free of AI or assistant attribution and of third-party brand names other than Kiro and Agent Plugins
  - _Requirements: R2.1, R2.2, R2.3, R2.4, R2.5, R2.6, R2.7, R2.8, R2.9, R10.5, R10.6_

- [x] 6. Add install instructions to the README
  - Add a heading "Install the power" to `README.md`
  - List the GitHub steps in order: open Kiro, open the Powers panel, add from the GitHub URL, select `power/doppelganger`, click Install
  - Describe the local install via "Import power from a folder" with `power/doppelganger`
  - State that Node 20 or later is needed to run the ward
  - _Requirements: R9.1, R9.2, R9.3, R9.4_

- [x] 7. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Implement the power consistency tests
  - [x] 8.1 Create helpers and the Power_Test core
    - Create `power/doppelganger.helpers.ts` exporting `ALLOWED_MANIFEST_KEYS`, `hasOnlyAllowedKeys`, `extractLinkedPaths`, `extractOverviewMonsterNames`, `bytesEqual` and `setsEqual` as pure functions
    - Create `power/doppelganger.test.ts` covering manifest validity, required fields, description prefix, allowed keys and keywords (R8.1 to R8.5); Ward_Copy equals Ward_Source byte for byte (R8.8); Overview Monster names are in `MONSTER_MAP` plus The Wraith (R8.9); Overview contains the Honesty_Line (R8.10)
    - Compare the Overview's linked paths with the real steering and `SKILL.md` file set in both directions (R8.6, R8.7)
    - Failure messages name the offending field, file or path
    - _Requirements: R1.4, R2.5, R2.7, R2.8, R2.9, R6.2, R8.1, R8.2, R8.3, R8.4, R8.5, R8.6, R8.7, R8.8, R8.9, R8.10, R8.11_

  - [x] 8.2 Write property test for exact byte equality
    - File: `power/doppelganger.props.test.ts`, tag `Feature: doppelganger-power, Property 3`
    - **Property 3: Byte-equality detection is exact**
    - Use `fc.uint8Array()` pairs; assert equal iff same length and bytes; assert a flipped, inserted or truncated byte reports unequal; at least 100 runs
    - **Validates: Requirements R6.1, R6.2, R8.8**

  - [x] 8.3 Write property test for the link-set bijection
    - File: `power/doppelganger.props.test.ts`, tag `Feature: doppelganger-power, Property 4`
    - **Property 4: Overview link set is a bijection with the real steering/skill file set**
    - Use `fc.array(fc.string())`-derived path sets; assert `setsEqual` passes iff sets are identical, and fails after adding or removing one path on either side
    - **Validates: Requirements R2.7, R2.9, R8.6, R8.7**

  - [x] 8.4 Write content unit tests
    - Append to `power/doppelganger.test.ts`
    - Steering files: required headings, Monster names, forbidden-fix examples, "needs human review", example IDs match `^DG-[a-z0-9-]+-[0-9]+$`
    - Skills: front matter `name` and non-empty `description`; install appears before check in the ward skill; the no-spec and multi-spec instructions in the banish skill
    - `package.json` has `scripts["power:sync"]` invoking `scripts/sync-power.mjs`
    - README "Install the power" heading, step order, local install and Node 20 note
    - No AI or assistant attribution and no disallowed brand strings under `power/`
    - _Requirements: R3.2, R3.3, R3.4, R3.5, R4.2, R4.3, R4.5, R4.6, R4.7, R5.1, R5.2, R5.3, R5.4, R5.5, R5.6, R5.7, R5.8, R6.4, R7.1, R7.2, R7.3, R7.4, R7.8, R7.9, R9.1, R9.2, R9.3, R9.4, R10.5, R10.6_

- [x] 9. Run the full verification
  - Run `npm test` and confirm exit status 0, including `power/` tests
  - Run `npm run lint` and confirm zero errors
  - Run `npm run build` and confirm it exits 0
  - Confirm `git diff` shows no change under `src/` and none to `packages/ward/ward.mjs`
  - Fix any failure before continuing
  - _Requirements: R6.1, R8.11, R10.1, R10.2, R10.3, R10.4_

- [-] 10. Commit the change
  - Stage the files by name: `power/`, `scripts/sync-power.mjs`, `package.json`, `package-lock.json` if changed, `README.md`, and `.kiro/specs/doppelganger-power/`
  - Commit with a real message such as "Package Doppelgänger as an installable Kiro power"
  - Include no AI or assistant attribution in the message or trailers
  - _Requirements: R10.5_

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests map to Properties 1 to 4 in the design; Properties 1 and 2 run the real Sync_Script against temporary directories
- Static content (manifest, prose, skills) is covered by unit tests, not property tests, as the design states

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2.1", "3.1", "3.2"] },
    { "id": 1, "tasks": ["2.2", "4.1", "4.2"] },
    { "id": 2, "tasks": ["2.3", "2.5", "5", "6"] },
    { "id": 3, "tasks": ["2.4"] },
    { "id": 4, "tasks": ["7"] },
    { "id": 5, "tasks": ["8.1"] },
    { "id": 6, "tasks": ["8.2", "8.4"] },
    { "id": 7, "tasks": ["8.3"] },
    { "id": 8, "tasks": ["9"] },
    { "id": 9, "tasks": ["10"] }
  ]
}
```
