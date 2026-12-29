# Security Certification Checklist

This checklist separates automated checks enforced by CI from administrator-only platform settings required before certifying **AgentGovernance** for enterprise production use.

## Automated checks (enforced in CI)

Run locally before opening a PR:

```bash
npm test
AGENT_GOVERNANCE_MODE=enterprise npm test
npm run security:check
npm run inventory > /tmp/dependency-inventory.json
```

All four jobs run automatically via `.github/workflows/ci.yml`:

| Check | Workflow job | Covers |
| --- | --- | --- |
| Node.js 20 & 22 tests (Standard + Enterprise) | `node-governance` | Catalog integrity, operating modes, external review, update flow, security contracts, `npm audit --omit=dev --audit-level=high` |
| Publication guard PR scan | `publication-guard` | Secret patterns, private paths, intermediate commits, commit messages on every PR range |
| PowerShell runtime validation | `powershell-validation` (`ubuntu-latest`, `windows-latest`) | AST parsing, execution-policy contract, live `sync-shared-foundation-docs.ps1` tests |
| Azure pipeline & shell validation | `azure-pipeline-validation` | `bash -n`, YAML schema, `persistCredentials: false`, scoped `System.AccessToken`, `az repos pr` flag contract |

## Local workstation activation

Run once per trusted repository clone (and any target repository using the guard):

```bash
node scripts/publication-guard.mjs install
```

Verify the hook is active without bypassing existing hook managers:

```bash
node scripts/publication-guard.mjs staged
```

## Administrator-only repository controls (manual sign-off required)

These cannot be verified by CI inside the repository and must be configured in GitHub repository **Settings**:

- [ ] **Branch protection / rulesets** on `main` and `dev`:
  - Require pull requests before merging (no direct pushes)
  - Require status checks to pass (`node-governance`, `publication-guard`, `powershell-validation`, `azure-pipeline-validation`)
  - Require up-to-date branches before merging
  - Block force pushes and branch deletions
- [ ] **Secret scanning & push protection** enabled (`Settings → Code security and analysis`)
  - GitHub reference: https://docs.github.com/en/code-security/concepts/secret-security/push-protection
- [ ] **Dependabot alerts & security updates** enabled for `package-lock.json`
- [ ] **Private vulnerability reporting** enabled (or maintainer contact verified in `SECURITY.md`)
- [ ] **Azure DevOps branch policies & scoped build identity** verified per `docs/azure-integration-testing.md`
- [ ] **Enterprise external skill review file** stored outside the writable checkout with independent reviewer approval (`node scripts/review-external.mjs --export`)
- [ ] **Dated dependency inventory & advisory report** retained for the release tag

## Sign-off

| Area | Owner | Date | Evidence |
| --- | --- | --- | --- |
| Automated CI green | Maintainer | YYYY-MM-DD | GitHub Actions run URL |
| GitHub server-side controls | Repo Admin | YYYY-MM-DD | Screenshot / audit log |
| Live Azure DevOps smoke test | DevOps Admin | YYYY-MM-DD | Isolated pipeline run URL |
| Enterprise external review | Security Reviewer | YYYY-MM-DD | Signed approval hash / record |
