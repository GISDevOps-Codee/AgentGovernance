# Shared.Foundation XML comment QA

Run `node --test tests/foundation-docs.test.mjs` from the repository root. The Node tests use temporary files and local Git repositories. No live project or credentials are needed.

| Input | Expected result |
| --- | --- |
| Empty, adjacent and multiline comments around a hidden PackageVersion | Ignore the hidden version and select the visible Version. |
| A valid comment inside a literal version | Preserve the text on both sides. The test reads 4.0.1. |
| Unterminated, nested or malformed comments and a comment splitting a tag name | Reject the project with its filename before updating the guide. |
| Project with only a comment and a malformed Directory.Build.props comment | Report the props filename and leave the previous guide intact. |
| Corrected props file | Select the fallback version and apply the pending guide update. |

Record Node version, commit and the test results. Block on any write after rejection or an unexpected version. After merge check the JavaScript scan and individual finding on main. This covers the Node sync script's comment handling only. The PowerShell reader and DTD restrictions are unchanged.
