package anthropic

import (
	"bytes"
	"testing"
)

func TestSpliceCapacityUsesBodyRange(t *testing.T) {
	// Cached original text is comparison metadata, not a byte range in body.
	body := []byte(`[ "x", 42 ]`)
	candidate := spliceCandidate{jsonSpan: jsonSpan{start: 2, end: 5}, original: []byte("longer than this input body")}
	for _, tc := range []struct {
		replacement []byte
		want        string
	}{
		{nil, string(body)},
		{candidate.original, string(body)},
		{[]byte(""), `[ "", 42 ]`},
		{[]byte("a\n\"<b>"), `[ "a\n\"<b>", 42 ]`},
		{bytes.Repeat([]byte("x"), 64), `[ "` + string(bytes.Repeat([]byte("x"), 64)) + `", 42 ]`},
	} {
		got, err := spliceStringReplacements(body, []spliceCandidate{candidate}, [][]byte{tc.replacement})
		if err != nil || string(got) != tc.want {
			t.Fatalf("got %q, %v; want %q", got, err, tc.want)
		}
		if string(body) != `[ "x", 42 ]` {
			t.Fatal("input body mutated")
		}
	}
}
