# Doppelgänger

**Live app: [doppelganger-mirror.vercel.app](https://doppelganger-mirror.vercel.app)**

Every website has an evil twin. Doppelgänger uses axe-core to reveal detectable accessibility barriers as monsters behind a cracked mirror. Bind with Kiro exports repair tasks and a Ward manifest. The Ward checks supported Kiro edits for regressions before they land.

The barrier is the monster, never the user.

Automated checks find only some barriers. A clean mirror is not a certificate.

![A candle illuminating the procedural antique mirror on the Doppelgänger welcome screen](docs/portal.png)

[See the audit workspace with the mirror, Bestiary, Possession, and Kiro export](docs/mirror.png)

## Try the mirror

1. Open the live app, pick a demo or paste HTML, and select **Reveal the twin**. [Live app](https://doppelganger-mirror.vercel.app)
2. Move **Mirror reveal** by pointer or keyboard. Select a monster to inspect its rule, affected elements, and WCAG reference.
3. Play **Hear it** in Possession for a spoken approximation of the accessibility tree. **Hear it healed** previews fallback names where available.
4. Use **Bind with Kiro** to download `requirements.md`, `design.md`, `tasks.md`, and `wards.json` under `.kiro/specs/<page>-a11y/`. Unzip the bundle at the target repository root.

## Run locally

Use Node.js 22.22.2 or newer in the 22 series, Node.js 24.15 or newer in the 24 series, or Node.js 26 or later.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Run the project checks with:

```sh
npm run lint
npm test -- --run
npm run build
npx playwright install chromium
npm run test:e2e
```

## Rehearse the Ward with Hollow Lane Apothecary

1. Install dependencies at the repository root with `npm ci`. Open `haunted-shop/` as its own workspace in Kiro.
2. In Agent Hooks, enable **Doppelgänger ward** and **Doppelgänger heal**. Both are shipped disabled.
3. In the bundled Hollow Lane specification, run the task for `DG-button-name-1`. Check that `.cart` now has the accessible name `Shopping cart` or an equivalent name.
4. Ask Kiro to remove that name using its editor. Look for `WARD DG-button-name-1` and check that the label remains in the file. [Demo specification](haunted-shop/.kiro/specs/hollow-lane-apothecary-a11y/requirements.md)

The Ward checks supported HTML edits for pages in `wards.json`. Colour contrast is checked in the browser audit because it depends on layout.

## How we used Kiro

- **Specs and steering** structured the mirror, Possession, and installable power. The exported EARS requirements tie each fix to a `DG-<rule>-<n>` ID and an affected element. [Project specs](.kiro/specs) · [Steering](.kiro/steering)
- **Bug Fix spec** addressed keyboard focus in the mirror viewport. [Viewport keyboard focus spec](.kiro/specs/mirror-viewport-keyboard-focus-fix)
- **Mirror redesign** used Kiro's requirements, design, and task runner to deliver independently testable increments, including the full-bleed layout and Candlelight. [Mirror redesign spec](.kiro/specs/mirror-redesign)
- **Cinematic mirror** used Kiro to write the spec and implement the dark palette, brass mirror frame, impact labels, and controls. The initial artwork, the responsive Bestiary layout, and the paste editor fix were completed outside Kiro. The motion pass added the audit sweep, animated results and export outside Kiro. [Cinematic mirror spec](.kiro/specs/cinematic-mirror)
- **Cursed mirror** replaces the arrival with a procedural Three.js scene. This follow-up was developed outside Kiro. [Cursed mirror spec](.kiro/specs/cursed-mirror)
- **Agent hooks** use `PreToolUse` to compare the current and proposed HTML. A detected regression exits with code `2` and names the matching requirement. The `PostFileSave` hook rechecks which wards remain. [Ward implementation](packages/ward/ward.mjs) · [Demo hooks](haunted-shop/.kiro/hooks)
- **Kiro power** packages steering, banish instructions, and the Ward for other repositories. [Doppelgänger power](power/doppelganger)

Kiro implemented mirror-core tasks 1–17, Possession, and the power. We completed mirror-core tasks 18–27 outside Kiro while credits were unavailable. Work outside Kiro also included lazy-loading axe-core, improving healed-mode image names, strengthening the healed-mode property test, fixing the slider end-to-end test race, and adding lint and type-check coverage for `power/`.

## Testing Doppelgänger on itself

The app's own axe check in Chromium caught a mirror that keyboard users couldn't Tab into to scroll. After the Kiro Bug Fix, the same app UI check dropped from one violation (`scrollable-region-focusable`) to zero. [Measured before and after](receipts.json)

## Install the power

The power lives at `power/doppelganger`. It lets any repository use the bind, banish and ward workflow without cloning this one.

### From GitHub

1. Open Kiro.
2. Open the Powers panel from Kiro Settings and choose **Add Custom Power**.
3. Choose **Import power from a repository URL** and use the GitHub URL `https://github.com/apexxx01/doppelganger`.
4. Select `power/doppelganger`.
5. Click Install.

### From a local folder

1. Clone this repository.
2. In **Powers**, choose **Add Custom Power**, then **Import power from a folder**.
3. Select `power/doppelganger`.

### Requirements

The power targets Node 20 or later. The Ward also needs `axe-core` and `jsdom` in the target repository. The installed `jsdom` may require a newer Node.js version, as it does in this checkout.

## License

[MIT](LICENSE)
