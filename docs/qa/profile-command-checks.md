# Profile checker command validation QA

The profile checker now reads install and Python options in steps. It should continue to recognize supported install commands and reject commands that disable host monitoring. The existing dry-run placeholder stays unchanged.

## Offline verification

From the repository root run `python -I tests/test_profile_commands.py`. The tests inspect strings only. No package installation, credentials, provider requests or live send are needed.

| Case | What to test | Expected result | Local result |
| --- | --- | --- | --- |
| QA-01 | Test plain and quoted package names, tool options and interpreter prefixes. | Supported installs are accepted. | Passed |
| QA-02 | Check unrelated actions, incomplete quotes and chained commands. | The install check rejects each case. | Passed |
| QA-03 | Compare ordinary Python options and environment extensions with options that disable monitoring. | Ordinary commands remain allowed. Disabling options are flagged even after other options. | Passed |
| QA-04 | Run the long option list test with 10,000 options. | Checks finish and classify all four cases correctly. | Passed |
| QA-05 | After merge, confirm Python CodeQL ran on the merged SHA and inspect alerts 23 and 24. | Each alert is marked closed as fixed. | Pending |

The five offline tests passed. A separate local comparison with the previous checker found matching decisions for 18,080 Python and 4,920 install examples. These comparisons cover the sampled inputs only. Record the exact synthetic input and interpreter version for any unexpected difference.
