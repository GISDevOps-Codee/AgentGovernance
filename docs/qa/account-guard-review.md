# QA for the account test review

The range scanner recognizes four previously reviewed findings in the three Rust source blobs from PR #35. The review applies to those exact paths and contents on every range scan. Local staged scans and pre-push approval remain independent.

| Case | Check | Expected result |
| --- | --- | --- |
| AC1 | Run the base guard over this hotfix and the updated guard over the PR #35 commits. | Both ranges pass. The previous guard blocks the PR #35 range. |
| AC2 | Run `node --test tests/publication.test.mjs`. Change the path, blob ID or rule in the review lookup. | Each change requires a fresh review. Private path warnings remain blocking. |
| AC3 | Add a synthetic flagged value at a reviewed path in a disposable repository and remove it in the next commit. | Scanning both commits blocks publication without printing the value. |
| AC4 | After independent review and merge, update the PR #35 branch from main and check the new workflow run. | The required guard runs with the new base. Review any further findings before merge. |

Remove a review entry when retiring its fixture. Never refresh a blob ID without reviewing the complete file and all findings.
