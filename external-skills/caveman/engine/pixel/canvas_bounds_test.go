package pixel

import (
	"bytes"
	"image"
	"image/png"
	"math"
	"testing"
)

func TestMultiColumnCanvasBounds(t *testing.T) {
	const rows = (MaxHeightPx - 2*PadY) / CellH
	const cols = ((MaxWidthPx-2*PadX)/CellW - GutterCells) / 2
	lines := make([]string, rows*2)
	lines[len(lines)-1] = "X"
	img, err := renderMultiColChunkFromLines(lines, cols, 2, 0, rows)
	if err != nil || img.Width != MaxWidthPx || img.Height != MaxHeightPx {
		t.Fatalf("boundary canvas %dx%d: %v", img.Width, img.Height, err)
	}
	decoded, err := png.Decode(bytes.NewReader(img.PNG))
	if err != nil {
		t.Fatal(err)
	}
	gray, ok := decoded.(*image.Gray)
	if !ok || gray.Bounds() != image.Rect(0, 0, MaxWidthPx, MaxHeightPx) {
		t.Fatalf("unexpected PNG %T with bounds %v", decoded, decoded.Bounds())
	}
	// Verify the final row of the second column survives encoding.
	x := PadX + (cols+GutterCells)*CellW
	y := PadY + (rows-1)*CellH
	ink := false
	for dy := 0; dy < CellH; dy++ {
		for dx := 0; dx < CellW; dx++ {
			if gray.GrayAt(x+dx, y+dy).Y < 255 {
				ink = true
			}
		}
	}
	if !ink {
		t.Fatal("missing glyph in final row of second column")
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
