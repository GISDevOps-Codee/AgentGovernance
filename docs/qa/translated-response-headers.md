# Translated response header QA

Run from `external-skills/caveman` with the Go version in go.mod. Tests use an in-memory HTTP recorder and need no provider accounts.

Run `go test -count=1 ./proxy/internal/translate -run TestGateHeadTypesTheAnswer -v` and then `go test -count=1 ./proxy/internal/translate ./proxy/internal/gateway`.

| Scenario | Expected result |
| --- | --- |
| No translator type, an inherited HTML type, or an unexpected translator type | The committed response declares exactly one application/json type. |
| Explicit JSON or event stream with a duplicate HTML value | The committed response retains only application/json or text/event-stream respectively. |
| Existing browser policy | The response retains the existing policy in the test and adds a sandbox denying resource loads, base changes and framing. Content sniffing stays disabled. |
| Buffered and streamed text | The recorder receives identical body bytes before and after commit. Check the full suite for fallback and streaming regressions. |
| After merge | Check the Go scan on the merged revision and record the individual gateway finding separately. |

Record Go version and commit. Fail on duplicate types, unexpected browser policy, missing nosniff or changed body bytes. This check covers translated responses only. Direct provider forwarding and CLI output are outside this change.
