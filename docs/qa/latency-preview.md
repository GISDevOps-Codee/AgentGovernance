# Latency preview QA

The preview reports the number of beta entries and omits their values. Request construction stays unchanged. Scripts reading the previous betas field should use beta_count for the number of entries.

## Offline reproduction

From the repository root run `python -I tests/test_latency_preview.py`. The test replaces the connection and SDK login with local stand-ins. Do not run a live probe for this check.

| Case | Input | Expected outcome | Result |
| --- | --- | --- | --- |
| QA-01 | Two captured entries and one command-line entry | The plan shows beta_count=3, the model and the token limit. The three sample values stay absent. | Passed |
| QA-02 | No entries | The plan shows beta_count=0. | Passed |
| QA-03 | The same entry in the capture and command line | The plan shows beta_count=1. | Passed |
| QA-04 | Simulated SDK login with the network check stubbed | The feature marker is absent. The count is one and the simulated connection stops before sending. | Passed |
| QA-05 | Inspect the merged Python scan and the individual alert on main | Confirm the finding is closed as fixed and record any new reports separately. | Pending |

These tests cover beta values in the plan only. The probe continues to display other diagnostics, including the capture path, model and API version.
