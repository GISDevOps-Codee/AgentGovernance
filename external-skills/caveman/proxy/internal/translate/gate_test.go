package translate

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

// A gated answer always names its type and says nosniff, so no browser
// renders an upstream's bytes as a page; only the two translated wire types are allowed.
func TestGateHeadTypesTheAnswer(t *testing.T) {
	for _, tc := range []struct{ set, want string }{
		{"", "application/json"},
		{"text/html", "application/json"},
		{"application/json", "application/json"},
		{"text/event-stream", "text/event-stream"},
	} {
		rec := httptest.NewRecorder()
		rec.Header().Set("Content-Type", "text/html")
		rec.Header().Set("Content-Security-Policy", "default-src 'self'")
		g := &gate{w: rec, header: http.Header{}}
		if tc.set != "" {
			g.Header().Set("Content-Type", tc.set)
			g.Header().Add("Content-Type", "text/html")
		}
		_, _ = g.Write([]byte("<html><script>"))
		g.commit()
		_, _ = g.Write([]byte("</script>"))
		res := rec.Result()
		if len(res.Header.Values("Content-Type")) != 1 {
			t.Fatal("duplicate content types")
		}
		if got := res.Header.Get("Content-Type"); got != tc.want {
			t.Errorf("set %q: Content-Type = %q, want %q", tc.set, got, tc.want)
		}
		if got := res.Header.Get("X-Content-Type-Options"); got != "nosniff" {
			t.Errorf("set %q: X-Content-Type-Options = %q, want nosniff", tc.set, got)
		}
		policies := res.Header.Values("Content-Security-Policy")
		if len(policies) != 2 || policies[0] != "default-src 'self'" || policies[1] != "sandbox; default-src 'none'; base-uri 'none'; frame-ancestors 'none'" {
			t.Fatalf("unexpected response policies %v", policies)
		}
		if got := rec.Body.String(); got != "<html><script></script>" {
			t.Errorf("set %q: body = %q", tc.set, got)
		}
	}
}
