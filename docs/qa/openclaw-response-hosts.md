# OpenClaw Responses hostname checks

CLI users configuring a relay should get the correct Responses defaults even if a URL mentions a native service elsewhere. Previously any occurrence of the OpenAI API domain kept that route direct. Check the parsed hostname, including a single DNS root dot. Existing native OpenAI, ChatGPT and Azure routes stay direct. This checks compatibility only. It does not authorize network destinations or change the proxy.

## Setup and reset

From external-skills/caveman/packages/cli use the built CLI on Node 24 and run `node --test tests/openclaw-response-hosts.runtime.mjs tests/openclaw-provider-compat.runtime.mjs`. Use the synthetic relay model in the first suite. No provider account, network request, migration or persistent config is needed for the hostname tests. Restart the test process to reset state.

## Acceptance criteria

- AC-01 Given a native endpoint, when resolving Responses compatibility, then keep it direct.
- AC-02 Given a non-native relay, when a URL component mentions the API domain, then retain relay defaults for store (true), prompt cache (false) and instructions (false).
- AC-03 Given malformed input, when resolving the endpoint, then decline routing.

| ID | Criterion | Priority | Preconditions and data | Numbered actions | Expected observable results | Status | Evidence or defect |
|---|---|---|---|---|---|---|---|
| QA-01 | AC-01 | P1 | Mixed case and port, root dot, ChatGPT, Azure | 1. Run native test 2. Inspect each result | Each returns ok false | Passed locally | Native test |
| QA-02 | AC-02 | P1 | Longer unrelated hostname | 1. Run relay test 2. Compare defaults | All three relay values match | Passed locally | Failed before fix |
| QA-03 | AC-02 | P1 | Path, query and fragment variants | 1. Run relay test 2. Compare each result | Same three relay values for each | Passed locally | Relay test |
| QA-04 | AC-03 | P1 | Invalid URL | 1. Run native test 2. Inspect invalid case | Returns ok false | Passed locally | Native test |
| QA-05 | AC-01 | P2 | Fully built CLI | 1. Run both suites 2. Check overlay and fixture results | No failures or config changes outside test fixtures | Not run | Record CI or local output |

## Release and evidence

Local checks used Node type stripping and the isolated compatibility fixtures. Confirm the full build before release. Record the commit, Node version and redacted failures. Block release on unexpected routing or changed defaults. Revert the change and rerun both suites if needed.
