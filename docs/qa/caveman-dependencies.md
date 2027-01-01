# Caveman dependency update QA

Compare the vendored Caveman developer workspace and standalone Pi extension with main at `c0680b6`. The update changes package resolution for matching, WebSockets, YAML, schema validation and the MCP server. No user settings or data migration are required.

Use two disposable checkouts, Node 24, pnpm 10.14.0 and npm. Start in `external-skills/caveman`. Use synthetic prompts, temporary directories and local test providers. Do not supply account credentials or invoke live services.

## Acceptance criteria

- AC-01. Given a clean workspace, when dependencies are installed from the frozen lockfile, then every workspace resolves without rewriting the lockfile.
- AC-02. Given the standalone extension, when installed with npm, then the build and extension tests pass using the patched matching and WebSocket packages.
- AC-03. Given the middleware fixtures, when valid and invalid inputs are processed, then the adapters preserve supported responses and handle invalid data as specified by the tests.

## Manual regression checks

| ID | Criterion | Priority | Preconditions and data | Numbered actions | Expected observable results | Status | Evidence or defect |
|---|---|---|---|---|---|---|---|
| QA-01 | AC-01 | P1 | Fresh workspace | 1. Run `pnpm install --frozen-lockfile --ignore-scripts`. 2. Review `pnpm -r list --depth Infinity minimatch ws js-yaml zod @modelcontextprotocol/server`. 3. Repeat offline. | The selected versions are 11.0.33, 8.23.4, 3.15.3, 4.6.7 and 2.3.1 respectively. Neither install changes tracked files. | Not run | — |
| QA-02 | AC-02 | P1 | Second checkout, packages/pi-extension | 1. Run `npm ci --ignore-scripts`. 2. Run `npm ls minimatch ws` and `npm test`. 3. Compare protocol and recovery results with the baseline. | npm reports minimatch 11.0.33 and ws 8.23.4. The build and runtime tests pass. Existing output can still be retrieved. | Not run | — |
| QA-03 | AC-03 | P1 | Workspace from QA-01 | 1. Build packages/sdk/typescript. 2. Run `pnpm test` in packages/middleware/typescript. 3. Inspect the MCP, recovery and error cases. | Valid results retain their structure and error cases produce the expected controlled outcomes. | Not run | — |
| QA-04 | AC-01 | P2 | Disposable copy with a deliberately stale manifest | 1. Change a direct dependency specifier without updating the lock. 2. Repeat the frozen install. 3. Restore the file and retry. | The mismatch blocks installation. The restored copy succeeds. | Not run | — |

## Release decision

Record the commit, OS, package manager versions, test logs and any defect links. Require all P1 cases to pass before sign-off. Verify Dependabot separately for both manifests on main. Remove disposable checkouts after testing. If compatibility breaks, hold deployment and revert the manifests and locks together while keeping affected workflows disabled.

## Automated evidence

On Linux with Node 24, the frozen workspace install and offline repeat passed. The SDK built, all 140 middleware tests passed, and a separate npm clean install passed all 153 Pi tests. The repository suite passed 30 tests and skipped one PowerShell test. All eight new package integrity values matched the npm registry. The resolver still reports peer range warnings for the Strands SDK with OpenAI, AI SDK provider and Anthropic SDK. Those package versions are unchanged. Manual cross-platform and stale-manifest checks remain outstanding.
