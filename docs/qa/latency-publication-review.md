# QA for the latency probe publication review

The planned preview change touches a file containing eight pre-existing matches. They are a proxy syntax example, explanatory text and runtime references. The reviewed version keeps those lines unchanged.

Run `node --test tests/publication.test.mjs` from the repository root. Use a disposable checkout for the follow-up comparison. No live API calls or credentials are needed.

| Case | Test | Expected result | Local status |
| --- | --- | --- | --- |
| QA-01 | Compare the exact latency_probe.py path and blob ID with the two reviewed categories. | Only embedded credentials and sensitive assignment match the review. | Passed |
| QA-02 | Try a copied path, a shortened ID, a modified ID or a different category. | Each variant requires review. | Passed |
| QA-03 | Scan the proposed follow-up range, then add a comment to the Python file and scan again. | The original range passes and the changed version is blocked. | Passed |
| QA-04 | After merge, compare the follow-up PR with the full ID below and check CI. | The file matches and the publication guard passes. | Pending |

Reviewed Git blob ID is `55301282307891415795342eec4135c71f2e48a5`. Local staged and pre-push checks remain unchanged. This prerequisite alone does not change preview output or close an alert.
