# Graphify HTML ingestion QA

When Graphify imports a web page, its Markdown and plain-text output should include visible text and exclude script and style bodies. This change covers conversion only. It does not change network access, URL validation or browser rendering.

## Setup

Use synthetic HTML in a disposable Graphify checkout. Install the Graphify test dependencies, pytest and the optional markdownify package. From external-skills/graphify run `python -m pytest -q tests/test_ingest*.py`. The tests also simulate an installation without markdownify. No live website, credentials or tracker access is needed.

| Case | Criterion | Steps | Expected result | Status |
| --- | --- | --- | --- | --- |
| QA-01 | AC-01. Skip hidden bodies | 1. Put a mixed-case script or style between visible paragraphs. 2. Try plain, whitespace, slash and extra end-tag syntax. | Both paragraphs survive. Hidden text stays absent. | Passed |
| QA-02 | AC-02. Handle incomplete input | 1. Leave the hidden element open. 2. Try a longer, unrelated end-tag name before the correct one. | No hidden body appears. An unrelated name does not resume output. | Passed |
| QA-03 | AC-03. Preserve visible formatting | 1. Convert a heading and link to Markdown. 2. Convert escaped text and a long paragraph without markdownify. | Heading and link are preserved. Visible entities decode and plain text stays within 8,000 characters. | Passed |
| QA-04 | AC-04. Verify existing routes | 1. Run ingestion tests on both supported test interpreters. 2. Review URL type, capture and save behavior. | Existing ingestion tests pass alongside the new cases. | Passed |

Local results on Python 3.12.16 and 3.13.5 were 85 passed per interpreter with markdownify 1.2.4 installed. Check the Python alert record after the main-branch scan. For unexpected changes compare the converted text to the previous build using the same synthetic input.
