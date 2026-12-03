---
name: banish
description: Work through an exported Doppelgänger accessibility spec (a .kiro/specs/*-a11y/ directory) one barrier at a time, running the ward check after each fix and reporting the EARS IDs the ward no longer reports.
---

# Banish

Banish works through the tasks of an A11y_Spec exported by Doppelgänger. Each task fixes one barrier. The barrier is the monster, never the user.

Fix patterns live in [barrier-fixes.md](../../dev.kiro/steering/barrier-fixes.md). Use that file as the source for every fix. The ward check comes from the [ward skill](../ward/SKILL.md).

## 1. Locate the spec

1. List the directories under `.kiro/specs/` and keep those whose name ends in `-a11y`.
2. If none exist, tell the user to bind a page first (export the spec from Doppelgänger), and stop. Do not guess or create a spec.
3. If more than one exists, ask the user which one to work through, and wait for the answer.
4. If exactly one exists, use it.

Read its `requirements.md`, `design.md` and `tasks.md`. Each requirement carries one EARS ID of the form `DG-<axe-rule>-<n>`.

## 2. Work one barrier at a time

Take the tasks in the order they appear in `tasks.md`. For each task:

1. Note the EARS ID quoted in the task title and read the matching requirement.
2. Apply the fix pattern from [barrier-fixes.md](../../dev.kiro/steering/barrier-fixes.md). Give the element a real accessible name, text alternative, language or contrast. Keep it visible and available to assistive technology. Never hide or remove the element to make the check pass.
3. Mark any AI-written alt text or label "needs human review".
4. Run the ward check from the ward skill: `node <ward-skill>/scripts/ward.mjs check`, where `<ward-skill>` is the directory `skills/ward/`.
5. If the ward reports a violation for the barrier you just fixed, correct the fix first. Quote the EARS ID from the message. Run the check again. Do not start the next task until the ward no longer reports that barrier.
6. Mark the task complete, then move to the next task.

Never batch several barriers into one change. Do not start a task before the previous task passes the ward.

## 3. Report

When every task is complete, report the result in this form:

- State the Honesty_Line exactly: "Automated checks find only some barriers. A clean mirror is not a certificate."
- List the EARS IDs the ward check no longer reports.
- List any fixes that carry "needs human review".

A clean ward result means no detectable barriers of the checked kinds. It does not mean the page is "accessible" or "compliant".
