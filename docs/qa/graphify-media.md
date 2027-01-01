# Graphify PDF and audio dependency QA

Test from `external-skills/graphify` in a disposable Python 3.12 environment. Use synthetic files and a local model only. Compare extraction with the expected text and timestamps of the fixtures. Record the build, OS, versions, observed results and any defect links. Remove the test environment and generated files afterward.

## Acceptance checks

| ID | Priority | Steps | Expected result | Manual status |
|---|---|---|---|---|
| QA-01 | P1 | Run `uv lock --check` and inspect `uv tree --locked --extra pdf`, then repeat for video and all. | PDF and all resolve pypdf 7.4.2. Video and all resolve av 18.1.1. The lockfile stays unchanged. | Pending |
| QA-02 | P1 | Install the locked PDF extra. Extract two pages with different text and repeat for a single page. | The output preserves order and includes only the requested pages. Token estimates remain positive for text. | Pending |
| QA-03 | P1 | Install the locked video extra. Transcribe a short spoken WAV with a cached local model and repeat. | The expected words appear, the cached result agrees and the decoder accepts metadata_errors. | Pending |
| QA-04 | P2 | In a clean base install without media extras, process a mixed text and media folder. | Text processing succeeds and skipped media is reported. | Pending |

## Evidence and release decision

Run `python -m pytest tests/test_pdf*.py tests/test_transcribe.py tests/test_*media*.py` with test dependencies and both updated libraries installed. The focused suite passed 74 tests locally. A separate synthetic WAV decode returned all 16,000 samples. End-to-end speech recognition with a real model remains pending.

Block release on any P1 failure. Disable affected optional processing if an upgrade fails and retain the source files for retesting. Confirm the dependency alert status on main after merge.
