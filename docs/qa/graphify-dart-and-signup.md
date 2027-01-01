# Graphify Dart extraction and signup link QA

The Dart extractor now scans quoted text and comments in source order. The CLI signup test now verifies one complete URL. CLI output and the signup destination are unchanged.

## Setup

Use a disposable copy of external-skills/graphify with Python 3.12, pytest and Graphify test dependencies installed. Use synthetic Dart files. Run `python -m pytest -q tests/test_dart*.py tests/test_cloud_cta.py`. The test suite captures terminal output and requires no Graphify account.

| Case | Acceptance criterion | Steps | Expected result | Local status |
| --- | --- | --- | --- | --- |
| QA-01 | AC-01. Preserve literal content | 1. Include URLs, comment markers and escaped delimiters in both triple-quote styles. 2. Add real comments after them. | Strings remain intact and external comments disappear. | Passed |
| QA-02 | AC-02. Preserve line numbers | 1. Place a multiline comment before a class. 2. Extract its location. | The class line matches the source. | Passed |
| QA-03 | AC-03. Handle incomplete input | 1. Run the unterminated literal and block comment cases. 2. Check the raw string ending with a backslash. | Incomplete literals keep their remaining text. Incomplete comments preserve newlines. The raw string closes before the trailing comment. | Passed |
| QA-04 | AC-04. Check the actual signup link | 1. Capture the interactive small-graph notice. 2. Inspect the parsed URL and campaign values. 3. Repeat with piped output and opt-out settings. | One HTTPS signup link points to app.graphify.com with the expected campaign. Suppressed runs stay silent. | Passed |
| QA-05 | AC-04. Reject a wrong destination | 1. Change the printed host in a disposable fixture while retaining the expected domain in a query value. 2. Run the interactive notice test. | The test fails on the authority check. | Passed with simulated output |

After merge, verify the three Python alert records against the new main revision. If extraction changes unexpectedly, compare the affected graph and source lines with the prior build before release.
