# Azure DevOps Live Integration Testing Guide

The pipeline definition in `azure-pipelines/sync-shared-foundation-docs.yml` keeps `TAPS/TAPS.BuildingBlocks` as its foundation repository resource. Forks must replace that reference with their own project before enabling the pipeline.

## Pre-flight local validation

Run these automated checks before connecting live Azure DevOps repositories:

```bash
node --test tests/azure-integration.test.mjs
bash -n scripts/publish-shared-foundation-docs.sh
```

What this verifies:
- `persistCredentials: false` and `clean: true` on both checkout steps
- `System.AccessToken` is only exposed to the final publishing step (`publish-shared-foundation-docs.sh`)
- `az repos pr create` and `az repos pr update` receive valid named flags only (no stray positional arguments)
- Idempotent branch reuse and skipping identical documentation contents

## Isolated live smoke test

1. **Create a sandbox branch** in Azure DevOps (do not target `main` directly during the first run).
2. **Verify Build Service permissions** in `Project Settings → Repositories → AgentGovernance → Security`:
   - `Contribute`: Allow (for `docs/sync-shared-foundation-v*` branch creation)
   - `Create branch`: Allow
   - `Contribute to pull requests`: Allow
   - `Bypass policies when pushing`: **Deny**
   - Direct push to `main` and `dev`: **Blocked by branch policy**
3. **Verify foundation repository read access**:
   - Grant the pipeline build identity **Read** permission only on `TAPS/TAPS.BuildingBlocks` (`Contribute`: Deny).
4. **Run an isolated pipeline execution** pointing at a test commit in `TAPS.BuildingBlocks` that updates `Shared.Foundation/USAGE_GUIDE.md` or `PROJECT_OVERVIEW.md`.
5. **Confirm expected outcomes**:
   - Pipeline log masks `$(System.AccessToken)` and contains no raw bearer tokens.
   - `Synchronize guides from the selected resource commit` logs `docsVersion` and `reviewedVersion` and warns on version mismatch.
   - `Publish documentation changes for review` opens (or updates) an active PR against `dev` with the commit SHA and changed file list inside the PR description.
   - Re-running the same commit reports `Documentation is current; no PR needed.`
6. **Protect pipeline YAML and scripts**:
   - Add an Azure DevOps branch policy requiring independent code review on changes to `azure-pipelines/` and `scripts/publish-shared-foundation-docs.sh`.
