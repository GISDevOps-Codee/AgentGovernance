# SVG optimizer compatibility checks

Use a disposable copy of `external-skills/understand-anything` with Node 24 and pnpm 10.6.2. Compare with commit `796e579`. The workspace overrides only the css-select dependency of SVGO 4.1.0. This deliberately exceeds SVGO's declared selector major version so the selector can use domutils 4.1.2. Recheck the override when updating SVGO. The standalone plugin lock is unchanged.

## Acceptance criteria

- AC-01. Given the parent workspace, when installed from its lock, then the homepage uses the updated selector and DOM utilities.
- AC-02. Given a selector and a small SVG, when optimization runs, then only matching elements change and real icons keep their geometry.
- AC-03. Given a production build, when the four static pages load, then links, branding and layout remain consistent with the baseline.

## Manual checks

| ID | Criterion | Priority | Preconditions and data | Numbered actions | Expected observable results | Status | Evidence or defect |
|---|---|---|---|---|---|---|---|
| QA-01 | AC-01 | P1 | Clean checkout | 1. Run `pnpm install --frozen-lockfile --ignore-scripts`. 2. Run `pnpm --filter homepage why domutils`. | The Astro dependency path contains SVGO 4.1.0, css-select 7.0.0 and domutils 4.1.2. No lockfile is rewritten. | Not run | — |
| QA-02 | AC-02 | P1 | Installed workspace | 1. Run `node --test homepage/svg-compat.test.mjs`. 2. Check the selector and icon cases. | All eight pass. A missing selector leaves input unchanged. Other selectors leave unrelated fills intact. | Not run | — |
| QA-03 | AC-03 | P1 | Previous and candidate builds | 1. Run `pnpm --filter homepage build` in each. 2. Preview each with `pnpm --filter homepage preview`. 3. Open home, pricing, privacy and terms at desktop and mobile widths. | All routes render. The logo and favicon are intact. Links remain accessible by keyboard and no new missing assets appear. | Not run | — |

Record OS, browser, commit, versions and defect links. Stop previews and remove the temporary copies. Hold release on P1 failure. If a regression appears, revert the manifest and lock together and suspend affected SVG processing until a compatible patch is available. Verify Dependabot separately on main.

## Local evidence

On Linux with Node 24 and pnpm 10.6.2, the frozen install and offline repeat passed. The dependency trace matched QA-01. All eight automated cases passed both before and after the change. Multipass optimization returned identical output for the two icons and a styled SVG fixture. All 25 static build files, including the four HTML routes, were byte-identical to the baseline. All nine new registry integrity values matched npm. The repository suite passed 30 tests and skipped one PowerShell test. Interactive browser checks remain pending.
