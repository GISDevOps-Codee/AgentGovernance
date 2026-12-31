# QA plan for seed ledgers and browser credentials

## Scope and setup

Use a disposable Impeccable project, a temporary home directory and synthetic data. Use a local HTTP test server with two distinct origins. Keep test credentials out of console logs and screenshots. Compare the branch to the same project and inputs at 7414eb2. The browser crate now exposes an optional password through a method. Both internal call sites have been migrated.

## Acceptance criteria

- AC-01. Given a repeatable input, when a selection or reroll runs, the order matches the previous version.
- AC-02. Given an existing salted ledger, when it is opened, its reference and filename remain usable.
- AC-03. Given missing or invalid salt material, when a ledger is saved or reopened, it stays local and its public filename cannot be used as a reference.
- AC-04. Given a scan with URL credentials, when the browser opens the target, only the intended origin receives authentication and no credentials appear in debug output or reported targets.

## Manual cases

| ID | Criterion | Priority | Actions | Expected result | Status |
|---|---|---|---|---|---|
| QA-01 | AC-01 | P1 | 1. Use the same surface seed and candidate count on both builds. 2. Compare the initial deal and reroll 2. | Build index and ordered selections match. | Not run |
| QA-02 | AC-02 | P1 | 1. Create a salted ledger on the baseline. 2. Open it on the branch and resolve the original reference. | Same record and name, no duplicate ledger. | Not run |
| QA-03 | AC-03 | P1 | 1. Use a corrupt salt file in an isolated home. 2. Record and reopen a round. 3. Try its filename as a reference. | Local round is readable, no reference issued or resolved. Salt file remains untouched. | Not run |
| QA-04 | AC-03 | P1 | 1. Load historical local ledgers with and without the unsalted marker. 2. Repeat with a valid primary salt. | Neither the old namespace nor an empty-salt filename becomes a reference. | Not run |
| QA-05 | AC-04 | P1 | 1. Run browser scan and element measurement with username only, encoded user information and no user information. 2. Inspect targets and redacted diagnostics. | Credentials are removed from targets. Username-only authentication retains its empty HTTP password field. No authentication is attached for an anonymous URL. Debug output contains neither credential. | Not run |
| QA-06 | AC-04 | P1 | 1. Load a page referencing the second local origin. 2. Record only whether authentication is present at each origin. | Authentication stays on the original origin. | Not run |

Record the tested build, pass or fail, evidence and defect ID per case. Run the common, context and browser Rust library suites and the repository tests. Verify the next main CodeQL results separately. Require all P1 cases before production sign-off. Delete temporary fixtures and stop test servers after testing. Revert the code change if compatibility fails. No ledger migration is required.

## AC-03 follow-up for the shared salt check

Run `cargo test --locked -p impeccable-common --features seed --lib` from `external-skills/impeccable`. Confirm that the eligibility test rejects the empty string and the reserved local namespace, accepts a generated salt and that both locators agree when no salt is available.

QA-07 (P1, manual, not run). In a disposable project with no ledger, compare both locators using an absent primary, an empty primary and the reserved local namespace. Include invalid entries in the list of previously kept salts. All three cases must yield the same local path with no reference. Repeat with a newly generated salt and verify a reference is returned. Remove the project after testing.

The common library suite passed locally. A separate temporary integration test passed the locator checks above. Verify the Rust scan on the merged commit and inspect the alert status before recording closure.
