---
name: ward
description: Install and run the ward, a local checker that blocks changes which bring back an accessibility barrier already fixed. Use when asked to ward a page, check wards, or confirm that banished barriers have not returned.
---

# Ward

The ward compares warded pages against the requirements in `.kiro/specs/*-a11y/wards.json`. Each ward carries an EARS ID of the form `DG-<rule>-<n>`.

In the commands below, `<skill>` is the directory that contains this file.

## Steps

Follow these steps in order.

1. **Install the hooks.** Run:

   ```
   node <skill>/scripts/ward.mjs install
   ```

   This writes `.kiro/hooks/doppelganger-ward.json` and `.kiro/hooks/doppelganger-heal.json`. Both are written disabled. Tell the user to enable them in the Agent Hooks panel.

2. **Ask before adding dependencies.** The script needs `jsdom` and `axe-core`. If the Target_Repo's `package.json` does not list both as devDependencies, ask the user for approval before adding them. Do not edit `package.json` or run an install until the user agrees.
   - If the user approves, add `jsdom` and `axe-core` as devDependencies and install them.
   - If the user declines, stop. Report that the ward check cannot run without `jsdom` and `axe-core`. Do not run step 3.

3. **Run the check.** Run:

   ```
   node <skill>/scripts/ward.mjs check
   ```

   To check specific pages, pass their paths after `check`. The check exits with status 1 while any warded barrier remains. It exits with status 0 when none remain. It also writes `.doppelganger/heal.json`.

   If the output says there are no wards yet, tell the user to export a spec from Doppelgänger into `.kiro/specs/<page>-a11y/` first, then stop.

## When the ward reports a violation

The check prints lines such as `still haunting: DG-image-alt-1`. The hook prints messages that start `WARD DG-<rule>-<n>:`.

1. Quote the EARS ID from the message in your reply, for example `DG-image-alt-1`.
2. Fix the barrier using the patterns in `../../dev.kiro/steering/barrier-fixes.md`.
3. Run `node <skill>/scripts/ward.mjs check` again and confirm the ID is no longer reported.

Never fix a barrier by hiding the element. `barrier-fixes.md` lists the forbidden fixes.

## Limits and honesty

- The ward makes no network calls and no LLM calls. It runs locally with `jsdom` and `axe-core`.
- Colour contrast needs a real browser, so the ward skips it and reports those IDs as needing a browser.
- A passing ward means no detectable barriers of the checked kinds. It does not mean the page is "accessible" or "compliant". Automated checks find only some barriers.
- The barrier is the monster. Never describe disabled people as scary, broken or pitiable.
