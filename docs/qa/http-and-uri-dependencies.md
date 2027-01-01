# HTTP parsing and URI resolution QA

Compare the candidate with main at `5347cdc`. Only the Caveman, Understand Anything and standalone plugin pnpm locks change. Each resolves fast-uri 3.1.9, body-parser 2.4.0 and qs 6.17.2. Caveman also moves its 7.x Undici dependency to 7.30.5 and its 2.x content-type dependency to 2.1.0. Existing Undici 8.x clients remain unchanged.

## Setup and acceptance

Use temporary copies on Node 24 with pnpm 10.14.0 for Caveman and 10.6.2 for both Understand Anything layouts. Copy the standalone plugin outside the parent workspace. Use synthetic data, a loopback-only Express echo server with JSON limited to 1 KiB and extended form parsing, and an in-memory Ajv schema registry. Keep provider credentials out of fixtures and logs.

- AC-01. Given a prepared checkout, when installing offline after the initial frozen install, then dependency resolution is reproducible.
- AC-02. Given an existing schema with a relative reference, when validating data, then the correct schema applies without network access.
- AC-03. Given the local server, when parsing valid and invalid requests, then valid data survives and invalid input is rejected without affecting the next request.

## Manual regression cases

| ID | Criterion | Priority | Preconditions and data | Numbered actions | Expected observable results | Status | Evidence or defect |
|---|---|---|---|---|---|---|---|
| QA-01 | AC-01 | P1 | All three copies | 1. Run `pnpm install --frozen-lockfile --ignore-scripts`. 2. Repeat with `--offline`. 3. Inspect the versions above. | Both installs succeed without lock edits. | Not run | — |
| QA-02 | AC-02 | P1 | Register an integer schema at https://example.test/part | 1. Compile a schema at https://example.test/root referencing ./part. 2. Validate the number 42 and the string 42. | Only the number passes. | Not run | — |
| QA-03 | AC-03 | P1 | Echo server and local HTTP client | 1. Post a JSON object with a true boolean field. 2. Post a form with user[name] set to QA. | Both return 200. The boolean stays typed and the nested user name is QA. | Not run | — |
| QA-04 | AC-03 | P1 | Same server with 1 KiB limit | 1. Send incomplete JSON. 2. Send JSON larger than 1 KiB. 3. Repeat the valid form. | Responses are 400, 413 and 200 in order. | Not run | — |

## Local execution and sign-off

Frozen and offline installs passed in all three layouts on Linux. Local schema and HTTP checks passed using the resolved Ajv and Express dependencies and Caveman's updated Undici client. The middleware suite passed 140 tests, the MCP suite passed 19 and the standalone schema suites passed 108. Repository tests passed 30 with one PowerShell skip. Five package integrity values matched npm.

Record the tested commit, OS, tool versions and defect links. Stop the loopback server and remove temporary copies. Hold release for P1 failures. Revert the three locks together if a compatibility issue requires rollback. Check the Dependabot status of each lock on main separately after merge.
