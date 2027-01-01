# QA plan for YAML and WebSocket dependency updates

Use clean copies of the three projects under `external-skills` with Node 24. Disable install scripts. Use loopback only for socket tests.

| Acceptance criterion | Test and expected result | Local result |
| --- | --- | --- |
| AC1. Both YAML consumers keep their major versions | In mattpocock-skills run `npm ci --ignore-scripts` and `npm ls js-yaml`. Expect 4.3.3 under Changesets and 3.15.3 under read-yaml-file. With v4 load and v3 safeLoad, parse a features list and verify an unclosed list raises an error. | Passed |
| AC2. The brainstorm server preserves normal behavior | In superpowers/tests/brainstorm-server run `npm ci --ignore-scripts` and `npm test`. Check protocol, authentication, launcher, lifecycle and shutdown tests with ws 8.23.4. | 156 passed |
| AC3. ECC resolves the same socket implementation in both installs | In separate ECC copies run `npm ci --ignore-scripts` and Yarn 4.9.2 `yarn install --immutable --mode=skip-build`. Confirm viem loads, ws resolves to 8.23.4 and a local client receives its echoed message before closing. | Passed with both managers |

## Follow-up

- Manually launch the brainstorm preview, connect two browser tabs, refresh one and verify the other remains connected. Stop the server and verify the preview closes its connection. Pending.
- After merge, check the affected manifests in Dependabot for fixed status. Record any remaining alerts by package and path. Pending.
- If a regression occurs, record the failing package manager and test, then review a revert of the affected manifest and matching locks together.
