# ECC documentation link QA

Release reviewers need separate repository and release notes URLs in launch copy and the exact Marketplace code span in the billing playbook. A longer URL previously satisfied each substring assertion. Only documentation tests change. No network access, account or runtime changes are required.

## Setup and acceptance

Use a disposable copy of external-skills/ecc with Node 24. Run both commands from that directory.

- `node tests/docs/ecc2-release-surface.test.js`
- `node tests/docs/evaluator-rag-prototype.test.js`

AC-01 Given the unchanged documents, when both suites run, then all checks pass.
AC-02 Given a longer replacement for any required URL, when the relevant suite runs, then the matching assertion fails.

| ID | Criterion | Priority | Preconditions and data | Numbered actions | Expected observable results | Status | Evidence or defect |
|---|---|---|---|---|---|---|---|
| QA-01 | AC-01 | P1 | Original files | 1. Run both commands 2. Check totals | Both exit zero | Passed | 28 and 27 passed |
| QA-02 | AC-02 | P1 | docs/business/social-launch-copy.md | 1. Append -other to both standalone repository URLs only 2. Run release suite | Repository assertion fails despite intact notes links | Passed | One failure |
| QA-03 | AC-02 | P1 | Same launch file, reset | 1. Append -other to both release notes URLs 2. Run release suite | Notes assertion fails | Passed | One failure |
| QA-04 | AC-02 | P1 | examples/evaluator-rag-prototype/billing-marketplace-readiness/candidate-playbook.md | 1. Append -other inside both Marketplace code spans 2. Run evaluator suite | Marketplace assertion fails | Passed | One failure |

Restore original files after each case. All three altered cases passed incorrectly before the change. Record the revision and failing assertion on any mismatch. Recheck formatting if launch copy moves away from bare links or the playbook changes its code spans. These tests do not check live URL availability.
