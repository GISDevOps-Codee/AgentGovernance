# Provider JSON replacement QA

Run from `external-skills/caveman` with the Go version in go.mod. Use synthetic JSON only. No live provider or credentials are required.

Run `go test -count=1 ./proxy/providers/{jsonsplice,anthropic,openai} -run TestSpliceCapacityUsesBodyRange -v` in Bash, then `go test ./proxy/providers/...`.

| Scenario | Expected outcome |
| --- | --- |
| Valid range with comparison text longer than the body | Each package completes without a panic. |
| Nil or unchanged replacement | The original bytes are returned unchanged. |
| Empty replacement | The selected JSON value becomes an empty string. |
| Quotes, newline and angle brackets | JSON escapes the quote and newline and preserves literal angle brackets. |
| Replacement longer than the initial buffer | Output grows without truncation. Surrounding bytes and the original input remain intact. |
| After merge | Check each of the three allocation findings on the merged Go scan and record its status and SHA. |

Record the OS, Go version, commit and failing test names. Block release on a panic, invalid JSON or unexpected edits outside the selected value. The initial buffer now reserves the input length even when the output shrinks. This change sets no new request-size limit.
