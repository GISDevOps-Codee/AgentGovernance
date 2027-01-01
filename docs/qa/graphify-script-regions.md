# Graphify script extraction QA

Graphify should recover script bodies and source locations from mixed templates for code analysis. This change does not sanitize HTML for browser display.

## Reproduce

Use a disposable checkout with Graphify test dependencies, including tree-sitter JavaScript, TypeScript and PHP. In `external-skills/graphify` run the following command with Python 3.12.

```sh
python -m pytest -q tests/test_script_regions.py tests/test_vue_extraction.py tests/test_svelte_extraction.py tests/test_astro_extraction.py tests/test_astro_import_ids.py tests/test_ejs_extractor.py tests/test_*php*.py
```

| Case | Steps | Expected result | Local status |
| --- | --- | --- | --- |
| QA-01 | Put two scripts after a custom script-widget tag in Vue, Svelte, Astro, EJS and PHP. Include a quoted greater-than sign and CRLF. | Only the script calls survive. Their original byte positions and line breaks match the ASCII fixture. | Passed |
| QA-02 | Try a mixed-case closing tag, a trailing slash and extra closing attributes. | The next template region remains outside the body. | Passed |
| QA-03 | Include a longer closing name inside a script string and leave a final block incomplete. | The longer name does not close the script. The unfinished block is ignored. | Passed |
| QA-04 | Compare quoted module, quoted JavaScript and unquoted application/javascript types. | Each retains executable source. Existing data-block tests still pass. | Passed |
| QA-05 | After merge, check Python CodeQL against the merged SHA and inspect alerts 12, 13, 14, 16 and 17. | Each individual alert shows closed as fixed. | Pending |

Local run on Python 3.12.16 produced 340 passes and 14 warnings. If an extraction regresses, compare the same template with the previous revision and record missing calls and source positions.
