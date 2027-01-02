package pixel

import (
	"bytes"
	"math"
	"testing"
)

func TestMultiColumnCanvasBounds(t *testing.T) {
	const rows = (MaxHeightPx - 2*PadY) / CellH
	const cols = ((MaxWidthPx-2*PadX)/CellW - GutterCells) / 2
	lines := make([]string, rows+1)
	img, err := renderMultiColChunkFromLines(lines, cols, 2, 0, rows)
	if err != nil || img.Width != MaxWidthPx || img.Height != MaxHeightPx {
		t.Fatalf("boundary canvas %dx%d: %v", img.Width, img.Height, err)
	}
	for _, tc := range [][3]int{{cols + 1, 2, rows}, {cols, 2, rows + 1}, {0, 2, 1}, {1, 0, 1}, {math.MaxInt, 2, 1}} {
		if _, err := renderMultiColChunkFromLines(lines, tc[0], tc[1], 0, tc[2]); err == nil {
			t.Errorf("accepted invalid dimensions %v", tc)
		}
	}
}

func TestMultiColumnCountClamp(t *testing.T) {
	for _, cols := range []int{-1, DefaultCols + 1, math.MaxInt} {
		if _, err := RenderTextToPNGsMultiCol("sample", cols, 2); err == nil {
			t.Errorf("accepted invalid cell count %d", cols)
		}
	}
	for cols := 1; cols <= DefaultCols; cols++ {
		n := MaxFittingCols(cols)
		if n < 1 || MultiColWidth(cols, n) > MaxWidthPx || MultiColWidth(cols, n+1) <= MaxWidthPx {
			t.Fatalf("incorrect limit %d for %d cells", n, cols)
		}
	}
	want, err := RenderTextToPNGsMultiCol("sample", 100, 3)
	if err != nil || len(want) != 1 {
		t.Fatalf("reference render: %v", err)
	}
	got, err := RenderTextToPNGsMultiCol("sample", 100, math.MaxInt)
	if err != nil || len(got) != 1 || !bytes.Equal(got[0].PNG, want[0].PNG) {
		t.Fatalf("count did not clamp to three columns: %v", err)
	}
}
