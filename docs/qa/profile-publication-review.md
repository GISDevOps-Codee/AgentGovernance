# QA for the profile checker publication review

The follow-up change to profile_check.py keeps the existing dry-run placeholder. Four flagged lines match the previous version exactly. They contain the placeholder, a signing variable, a sorting callback and a report parameter.

This prerequisite records a single reviewed file version for CI range checks. It leaves detection rules, local staged checks and pre-push review unchanged.

## Test procedure

Run `node --test tests/publication.test.mjs` from the repository root. Use only offline sample data.

| Case | What to check | Expected result |
| --- | --- | --- |
| QA-01 | Compare the follow-up file using `git ls-files -s -- '*profile_check.py'` with the full blob ID below. | The path and ID match the single review entry. |
| QA-02 | Run the publication tests with the reviewed ID, a shortened ID, a changed ID and a copied path. | Only the original path and complete ID qualify. |
| QA-03 | Check the three reviewed categories and an unrelated category. | Only key setting, literal key and provider credential qualify on this exact file version. |
| QA-04 | Run the staged check on the proposed Python revision in a disposable checkout. | It still reports the three categories for local review. |
| QA-05 | After merging this prerequisite, check the follow-up PR against the updated base. | CI accepts the reviewed file. Verify Python alert status separately after the follow-up merges. |

Reviewed Git blob ID is `bba3a939bc9078e815124e61a58182b366b83b56`. The local range check accepted this revision. The local repository suite passed 39 tests with one PowerShell skip. Follow-up GitHub verification remains pending.
