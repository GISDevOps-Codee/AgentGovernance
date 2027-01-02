# Multi-column pixel rendering QA

Run from `external-skills/caveman` with the Go version in go.mod. Use synthetic text only. No live provider or credentials are required.

| Check | Expected result |
| --- | --- |
| Run `go test -count=1 ./engine/pixel` and `go vet ./engine/pixel` | Package tests including PNG fixtures pass and vet exits cleanly. |
| On Linux with 32-bit support run `GOARCH=386 go test ./engine/pixel -run TestMultiColumn` | Boundary, fallback and gutter tests pass on a narrower integer width. |
| Render two columns of 154 cells and 90 used rows with the internal helper | The canvas is exactly 1568 × 728 pixels. One extra cell per column or one extra used row returns an error. |
| Request 100 cells and an excessive column count | The renderer clamps to three columns. Compare PNG bytes with the explicit three-column render. |
| Request multiple columns with negative or over-312 cell widths | Expect an error before wrapping. Zero still selects the default width. Check callers that previously relied on oversized single-column fallback. |
| Put an X in the last row of the second column on a maximum canvas and decode the PNG | The PNG is grayscale and the final glyph is visible. Run TestMultiColumnCanvasBounds to verify the decoded pixels. |
| Compare identical multi-column fixtures before and after changing the frame buffer | PNG bytes match for the same Go version. Check a single row, several columns, the maximum canvas and the widest supported column count. |
| Review the Go scan after merge | Record the merged SHA and individual status of both allocation findings. A passing workflow alone does not establish closure. |

Record OS, architecture, Go version, commit and failing test names. Block release on panic, unexpected PNG changes or a failed boundary test.
