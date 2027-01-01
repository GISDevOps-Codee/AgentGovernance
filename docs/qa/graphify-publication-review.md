# QA for the Graphify publication review

CI scans incoming commits using the guard on the base branch. Merge this review first. The parser changes will follow separately.

## Scope

The two reviewed files contain 18 unchanged matches for lookup keys, sort callbacks and parser variables. Compare the follow-up Git blob IDs with the entries in `scripts/publication-guard.mjs` using `git ls-files -s` on the follow-up branch. Only the exact versions at those two paths qualify for the two reviewed categories in range scans.

## Verification

Run `node --test tests/publication.test.mjs` from the repository root. Use a disposable checkout and synthetic fixtures only.

| Case | Action | Expected outcome | Local result |
| --- | --- | --- | --- |
| QA-01 | Check the reviewed paths, full blob IDs and both warning categories. | Each exact combination is recognized. | Passed |
| QA-02 | Change the path, shorten or change the ID, or supply another category. | Each variant requires review. | Passed |
| QA-03 | Run the proposed range scan on the prepared parser changes, then append a comment to extract.py and scan the new commit. | The reviewed range passes. The edited file is blocked. | Passed |
| QA-04 | Stage the two parser files and run the staged scan. | Existing matches still require local review. | Passed |
| QA-05 | After merge, inspect the follow-up PR and verify its blob IDs and publication check. | Only the reviewed versions pass for these categories. | Pending |

If any unexpected version is accepted, stop the follow-up merge and revert the two review entries. No CodeQL finding is resolved by this guard change alone.
