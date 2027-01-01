# Understand Anything dependency regression plan

Compare the parent workspace and standalone plugin against AgentGovernance main at `546b9a5`. The core and MCP packages now require Zod 4.6.7 or later within version 4. Both lockfiles update CSS processing and browser targets. The parent lock also updates YAML parsing and brace expansion. No user data migration or API change is intended.

## Setup

Use Node 24 and pnpm 10.6.2. Start with a disposable checkout of `external-skills/understand-anything` and a separate copy of `understand-anything-plugin` outside the parent workspace. Use a synthetic graph, a copy with a required field removed, a sample YAML file and a temporary settings directory. Keep provider credentials and live repositories out of the test. Record OS, build, exact tool versions and failures.

## Acceptance criteria

- AC-01. Given each clean checkout, when installing frozen dependencies, then the manifests and locks remain consistent.
- AC-02. Given valid and invalid graph fixtures, when validating or searching, then valid graphs remain usable and invalid inputs produce controlled errors.
- AC-03. Given a built dashboard, when rendering an existing graph, then navigation, search and visual styles remain usable.
- AC-04. Given the parent tooling, when processing YAML and file globs, then configuration and file selection behave consistently.

## Manual checks

| ID | Criterion | Priority | Preconditions and data | Numbered actions | Expected observable results | Status | Evidence or defect |
|---|---|---|---|---|---|---|---|
| QA-01 | AC-01 | P1 | Both clean copies | 1. Run `pnpm install --frozen-lockfile --ignore-scripts` in each. 2. Repeat offline. 3. Inspect resolved versions. | Each resolves Zod 4.6.7, PostCSS 8.5.35 and Browserslist 4.30.0 with no changes to tracked files. | Not run | — |
| QA-02 | AC-02 | P1 | Saved valid graph | 1. Build core and skill packages. 2. Load and search the graph twice using the MCP client. 3. Compare the results with the baseline. | The same nodes and edges are returned without duplicate results. | Not run | — |
| QA-03 | AC-02 | P1 | Invalid graph copy | 1. Validate the incomplete graph. 2. Restore the missing field. 3. Repeat validation. | Validation reports the missing field without a crash. The restored input passes. | Not run | — |
| QA-04 | AC-03 | P1 | Desktop and narrow browser windows | 1. Build and preview the dashboard. 2. Load the fixture and search by keyboard. 3. Resize and navigate back. | Search remains reachable, focus stays visible and graph controls remain usable at both widths. | Not run | — |
| QA-05 | AC-04 | P2 | Parent workspace | 1. Parse a sample YAML mapping. 2. Check a glob selecting JS and TS files against matching and nonmatching names. 3. Compare with the previous build. | The mapping and selected filenames agree with the baseline. | Not run | — |

## Release decision

Require P1 checks before sign-off. Verify both lockfiles in Dependabot after merge. Review the separate SVG dependency chain independently. Stop any preview process and delete disposable fixtures. If compatibility fails, hold deployment and revert both locks and both package manifests together.

## Automated evidence

On Linux with Node 24 and pnpm 10.6.2, both frozen installs and offline repeats succeeded. Both builds of core and skill passed. Each installation passed the same 144 schema, configuration and normalization tests. The parent dashboard production build passed with bundle-size and annotation warnings. All 218 dashboard and MCP tests passed with two workers. During an earlier parallel build the 10,000-node filter timing test exceeded 50 ms. It passed in isolation and on rerun without a threshold change. Recheck timing on the release hardware.

Smoke checks covered browser targets, CSS parsing, invalid schema input, YAML parsing and both brace expansion versions. Eleven registry integrity checks passed. The repository suite passed 30 tests with one PowerShell skip. Interactive browser checks remain pending.
