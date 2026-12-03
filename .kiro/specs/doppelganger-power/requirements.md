# Requirements Document

## Introduction

Doppelgänger is packaged as an installable Kiro power so that any repository can use the ward and the accessibility workflow (bind, banish, ward) without cloning this repository. The power follows the Agent Plugins format (a `plugin.json` manifest, a `dev.kiro/` directory for the overview and steering, and `skills/` for procedures), as described in the Kiro powers documentation at kiro.dev/docs/powers/create. The legacy `POWER.md` format is not used.

The Agent Plugins manifest schema (`https://agent-plugins.org/schemas/1.0.0/plugin.schema.json`) sets `additionalProperties` to false and documents no display-name field. It allows only `$schema`, `name`, `version`, `description`, `author`, `homepage`, `repository`, `license`, `keywords` and `extensions`. The Manifest therefore carries no display-name field. The human-readable title "Doppelgänger: banish accessibility barriers" is the opening text of the `description` field.

All power files live under `power/doppelganger/`. The power ships a copy of the existing `ward` checker. The Ward_Source already supports the subcommands `hook`, `check [files…]` and `install`, so this change does not modify the Ward_Source. A sync script and a consistency test keep the Ward_Copy identical to the Ward_Source. Application code in `src/` is not changed.

The power repeats the product's honesty and ethics rules: the barrier is the monster, never the user, and a clean result means "no detectable barriers of these kinds", never "accessible" or "compliant".

Every acceptance criterion carries a stable ID of the form `R<requirement>.<n>` as a bold prefix.

## Glossary

- **Power**: The installable Agent Plugins package at `power/doppelganger/`.
- **Manifest**: The file `power/doppelganger/plugin.json`.
- **Manifest_Schema**: The JSON schema at `https://agent-plugins.org/schemas/1.0.0/plugin.schema.json`. Its allowed top-level keys are `$schema`, `name`, `version`, `description`, `author`, `homepage`, `repository`, `license`, `keywords` and `extensions`.
- **Power_Title**: The exact text "Doppelgänger: banish accessibility barriers".
- **Overview**: The file `power/doppelganger/dev.kiro/INSTRUCTIONS.md`, shown when the Power activates.
- **Steering_Files**: The Markdown files in `power/doppelganger/dev.kiro/steering/`.
- **Ward_Skill**: The skill at `power/doppelganger/skills/ward/SKILL.md`, with its script `power/doppelganger/skills/ward/scripts/ward.mjs`.
- **Banish_Skill**: The skill at `power/doppelganger/skills/banish/SKILL.md`.
- **Ward_Source**: The file `packages/ward/ward.mjs`, the canonical Node checker. It supports the subcommands `hook`, `check` and `install`.
- **Ward_Copy**: The file `power/doppelganger/skills/ward/scripts/ward.mjs`.
- **Sync_Script**: The file `scripts/sync-power.mjs`.
- **Power_Test**: The Vitest test file `power/doppelganger.test.ts`. The Vitest configuration in `vite.config.ts` includes `**/*.test.{ts,tsx}`, so the file runs under `npm test` at that path.
- **Bestiary**: The mapping in `src/core/bestiary.ts` from axe rules to monster names and WCAG success criteria.
- **Monster**: A named barrier category from the Bestiary (The Fading, The Blind Eye, The Nameless, The Void Link, The Faceless, The Babbler, The Wraith).
- **EARS_ID**: A requirement identifier of the form `DG-<rule>-<n>`, where `<rule>` is an axe rule ID and `<n>` is a number starting at 1 within that rule.
- **A11y_Spec**: A Kiro spec directory matching `.kiro/specs/*-a11y/` that holds requirements, design and tasks exported by Doppelgänger.
- **Honesty_Line**: The exact text of `HONESTY_TEXT` in `src/ui/HonestyNote.tsx`: "Automated checks find only some barriers. A clean mirror is not a certificate."
- **Bind**: The workflow that exports an A11y_Spec from an audited page.
- **Banish**: The workflow that works through the tasks of an A11y_Spec to fix barriers.
- **Ward**: The workflow that blocks changes that reintroduce a banished barrier.
- **Target_Repo**: Any repository in which a user installs the Power.

## Requirements

### Requirement 1: Valid plugin manifest

**User Story:** As a developer, I want a valid Agent Plugins manifest, so that Kiro can install the Power and activate it on relevant keywords.

#### Acceptance Criteria

1. **R1.1** THE Manifest SHALL parse as valid JSON, so that `JSON.parse` of the file content returns an object without throwing.
2. **R1.2** THE Manifest SHALL set the `name` field to "doppelganger".
3. **R1.3** THE Manifest SHALL set the `description` field to a string that begins with the exact Power_Title.
4. **R1.4** THE Manifest SHALL contain only top-level keys that the Manifest_Schema allows, so that the Manifest contains no display-name field or other undocumented key.
5. **R1.5** THE Manifest SHALL set the `version` field to "0.1.0".
6. **R1.6** THE Manifest SHALL set the `license` field to "MIT".
7. **R1.7** THE Manifest SHALL set the `repository` field to "https://github.com/apexxx01/doppelganger".
8. **R1.8** THE Manifest SHALL set the `author` field to an object whose `name` field is a non-empty string.
9. **R1.9** THE Manifest SHALL set the `$schema` field to "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json".
10. **R1.10** THE Manifest SHALL list the keywords "accessibility", "a11y", "wcag", "alt text", "color contrast", "screen reader", "axe", "doppelganger", "ward" and "banish" in the `keywords` array.

### Requirement 2: Activation overview

**User Story:** As a developer who activates the Power, I want a short overview, so that I know what Doppelgänger does and which workflow to use.

#### Acceptance Criteria

1. **R2.1** THE Overview SHALL describe the evil twin as the view of a page in which each detectable accessibility barrier appears as a Monster.
2. **R2.2** THE Overview SHALL contain a table with one row per Monster, and each row SHALL give the Monster name, the axe rule and the WCAG success criteria exactly as defined in the Bestiary.
3. **R2.3** THE Overview SHALL describe the EARS_ID scheme `DG-<rule>-<n>`.
4. **R2.4** THE Overview SHALL contain one section each for the Bind, Banish and Ward workflows, identified by one heading per workflow.
5. **R2.5** THE Overview SHALL contain the Honesty_Line as an exact substring.
6. **R2.6** THE Overview SHALL state that the barrier is the Monster and that copy never frames disabled people as scary, broken or pitiable.
7. **R2.7** THE Overview SHALL reference every Steering_File and every skill directory in the Power by relative path.
8. **R2.8** THE Overview SHALL reference only Monster names that appear in the Bestiary.
9. **R2.9** THE Overview SHALL link only to files that exist in the Power.

### Requirement 3: EARS accessibility steering

**User Story:** As a developer, I want steering that explains how to write and read DG- requirements, so that the agent keeps the exported specs consistent.

#### Acceptance Criteria

1. **R3.1** THE Power SHALL contain the file `dev.kiro/steering/ears-a11y.md`.
2. **R3.2** THE Steering_File `ears-a11y.md` SHALL explain how to write and read an EARS requirement that carries an EARS_ID.
3. **R3.3** THE Steering_File `ears-a11y.md` SHALL state that each requirement carries exactly one EARS_ID and that the EARS_ID is quoted in task titles and ward messages.
4. **R3.4** THE Steering_File `ears-a11y.md` SHALL include one example requirement for each EARS pattern that applies to accessibility barriers, and each example SHALL contain an EARS_ID that matches the pattern `DG-[a-z0-9-]+-[0-9]+`.
5. **R3.5** THE Steering_File `ears-a11y.md` SHALL state that a passing automated check means no detectable barriers of the checked kinds and does not mean "accessible" or "compliant".

### Requirement 4: Barrier fix patterns

**User Story:** As a developer, I want one correct fix pattern per Monster, so that the agent repairs barriers properly and not cosmetically.

#### Acceptance Criteria

1. **R4.1** THE Power SHALL contain the file `dev.kiro/steering/barrier-fixes.md`.
2. **R4.2** THE Steering_File `barrier-fixes.md` SHALL contain one fix pattern, under one heading each, for image alt text, form input label, link name, button name, page language, and color contrast.
3. **R4.3** THE Steering_File `barrier-fixes.md` SHALL name, in each fix pattern, the Bestiary Monster for that barrier (The Blind Eye, The Nameless, The Void Link, The Faceless, The Babbler, The Fading).
4. **R4.4** THE Steering_File `barrier-fixes.md` SHALL instruct the agent to fix a barrier by giving the element a correct accessible name, text alternative, language or contrast, and to keep the element visible and available to assistive technology.
5. **R4.5** THE Steering_File `barrier-fixes.md` SHALL instruct the agent not to fix a barrier by hiding the element, and SHALL list `display: none`, `aria-hidden` and removing the element as examples of forbidden fixes.
6. **R4.6** THE Steering_File `barrier-fixes.md` SHALL instruct the agent to mark any AI-written alt text or label with the text "needs human review".
7. **R4.7** WHEN a barrier belongs to The Wraith, THE Steering_File `barrier-fixes.md` SHALL direct the agent to read the axe rule help text for that rule before choosing a fix.

### Requirement 5: Ward skill

**User Story:** As a developer in any repository, I want a skill that installs and runs the ward, so that regressions of banished barriers are blocked without cloning Doppelgänger.

#### Acceptance Criteria

1. **R5.1** THE Ward_Skill `SKILL.md` SHALL have YAML front matter that contains `name` with the value "ward" and a non-empty `description`.
2. **R5.2** THE Ward_Skill SHALL instruct the agent to run `node <skill>/scripts/ward.mjs install` first, where `<skill>` is the directory of the Ward_Skill.
3. **R5.3** WHEN the install step has completed, THE Ward_Skill SHALL instruct the agent to run `node <skill>/scripts/ward.mjs check`.
4. **R5.4** THE Ward_Skill SHALL instruct the agent to ask the user for approval before adding the `jsdom` and `axe-core` devDependencies to the `package.json` of the Target_Repo.
5. **R5.5** IF the user declines the devDependencies, THEN THE Ward_Skill SHALL instruct the agent to stop and to report that the ward check cannot run.
6. **R5.6** WHEN the ward check reports a violation, THE Ward_Skill SHALL instruct the agent to quote the EARS_ID from the message and to fix the barrier using the Steering_File `barrier-fixes.md`.
7. **R5.7** THE Ward_Skill SHALL state that the ward makes no network calls and no LLM calls.
8. **R5.8** THE Ward_Skill SHALL state that a passing ward means no detectable barriers of the checked kinds and does not mean "accessible" or "compliant".

### Requirement 6: Synced ward script

**User Story:** As a developer, I want the ward script in the Power to be the same as the one in this repository, so that the Power never ships a stale or divergent checker.

#### Acceptance Criteria

1. **R6.1** THE change SHALL leave the Ward_Source byte-identical to its content before the change, so that `git diff` reports no change for `packages/ward/ward.mjs`.
2. **R6.2** THE Ward_Copy SHALL be byte-identical to the Ward_Source, so that a byte comparison of the two files reports equality.
3. **R6.3** WHEN the Sync_Script runs, THE Sync_Script SHALL copy the Ward_Source to the Ward_Copy and SHALL create the destination directory when the directory is absent.
4. **R6.4** THE `package.json` SHALL define an npm script named `power:sync` whose command runs the Sync_Script.
5. **R6.5** WHEN the Sync_Script runs twice in succession, THE Ward_Copy SHALL have the same bytes after the second run as after the first run (idempotence property), and both runs SHALL exit with status 0.
6. **R6.6** IF the Ward_Source is missing, THEN THE Sync_Script SHALL exit with a non-zero status and SHALL print the missing path and the action to take on standard error.

### Requirement 7: Banish skill

**User Story:** As a developer, I want a skill that works through an exported spec one barrier at a time, so that each fix is verified before the next begins.

#### Acceptance Criteria

1. **R7.1** THE Banish_Skill `SKILL.md` SHALL have YAML front matter that contains `name` with the value "banish" and a non-empty `description`.
2. **R7.2** THE Banish_Skill SHALL instruct the agent to locate an A11y_Spec under `.kiro/specs/` whose directory name ends in `-a11y`.
3. **R7.3** IF no A11y_Spec exists in the Target_Repo, THEN THE Banish_Skill SHALL instruct the agent to tell the user to bind a page first and to stop.
4. **R7.4** WHEN more than one A11y_Spec exists, THE Banish_Skill SHALL instruct the agent to ask the user which A11y_Spec to work through.
5. **R7.5** THE Banish_Skill SHALL instruct the agent to work through the tasks of the A11y_Spec one barrier at a time, in the order the tasks appear.
6. **R7.6** WHEN the agent finishes the fix for one barrier, THE Banish_Skill SHALL instruct the agent to run the ward check from the Ward_Skill before starting the next task.
7. **R7.7** IF the ward check reports a violation for the barrier just fixed, THEN THE Banish_Skill SHALL instruct the agent to correct the fix before starting the next task.
8. **R7.8** THE Banish_Skill SHALL reference the Steering_File `barrier-fixes.md` by relative path as the source of fix patterns.
9. **R7.9** WHEN every task is complete, THE Banish_Skill SHALL instruct the agent to report the result using the Honesty_Line and to list the EARS_IDs that the ward check no longer reports.

### Requirement 8: Power consistency test

**User Story:** As a maintainer, I want an automated consistency test for the Power, so that a broken or drifting package fails the build.

#### Acceptance Criteria

1. **R8.1** THE Power_Test SHALL fail WHEN the Manifest does not parse as JSON.
2. **R8.2** THE Power_Test SHALL fail WHEN the Manifest lacks `name`, `version`, `description`, `author.name`, `keywords`, `license` or `repository`.
3. **R8.3** THE Power_Test SHALL fail WHEN the Manifest `description` does not start with the Power_Title.
4. **R8.4** THE Power_Test SHALL fail WHEN the Manifest contains a top-level key outside the Manifest_Schema allowed keys.
5. **R8.5** THE Power_Test SHALL fail WHEN the Manifest `keywords` omit any keyword listed in R1.10.
6. **R8.6** THE Power_Test SHALL fail WHEN a Steering_File or skill file linked from the Overview does not exist.
7. **R8.7** THE Power_Test SHALL fail WHEN a Steering_File or `SKILL.md` file in the Power is not referenced by the Overview.
8. **R8.8** THE Power_Test SHALL fail WHEN the Ward_Copy differs in bytes from the Ward_Source.
9. **R8.9** THE Power_Test SHALL fail WHEN a Monster name in the Overview table is absent from `src/core/bestiary.ts`.
10. **R8.10** THE Power_Test SHALL fail WHEN the Overview does not contain the Honesty_Line as an exact substring.
11. **R8.11** THE Power_Test SHALL run under `npm test` using the existing Vitest configuration, and two consecutive runs on an unchanged tree SHALL give the same pass or fail result (determinism property).

### Requirement 9: Install instructions

**User Story:** As a developer, I want clear install instructions, so that I can add the Power to Kiro from GitHub or from a local folder.

#### Acceptance Criteria

1. **R9.1** THE README SHALL contain a heading titled "Install the power".
2. **R9.2** THE README section "Install the power" SHALL list these GitHub steps in this order: open Kiro, open the Powers panel, add the power from the GitHub URL, select `power/doppelganger`, and click Install.
3. **R9.3** THE README section "Install the power" SHALL describe a local install that imports the Power from a folder, by choosing "Import power from a folder" and selecting `power/doppelganger`.
4. **R9.4** THE README section "Install the power" SHALL state that the Power needs Node 20 or later to run the ward.

### Requirement 10: No impact on app and build

**User Story:** As a maintainer, I want the change to leave the application and the build untouched, so that packaging the Power carries no risk to the app.

#### Acceptance Criteria

1. **R10.1** THE change SHALL leave every file under `src/` unchanged, so that `git diff` reports no change under `src/`.
2. **R10.2** WHEN `npm test` runs after the change, THE test suite SHALL exit with status 0.
3. **R10.3** WHEN `npm run lint` runs after the change, THE linter SHALL report zero errors.
4. **R10.4** WHEN `npm run build` runs after the change, THE build SHALL exit with status 0.
5. **R10.5** THE Power files SHALL contain no AI or assistant attribution.
6. **R10.6** THE Power files SHALL contain no third-party brand names, logos or sites other than the Kiro and Agent Plugins references required by the install instructions.
