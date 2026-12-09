package releaseexport

import (
	"bytes"
	"testing"

	"github.com/xuri/excelize/v2"
)

func TestWorkbookPreservesChartRowsAndNestedOutlines(t *testing.T) {
	data, err := Workbook([]Release{
		{Name: "v2.0", State: "Due 2026-12-31", Groups: []Group{{Status: "In Progress", Issues: []Issue{{Key: "DEMO-1", Summary: "=1+1"}}}}},
		{Name: "v1.0", State: "No release date"},
	})
	if err != nil {
		t.Fatal(err)
	}
	f, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	const sheet = "Release contents"
	for cell, want := range map[string]string{"A2": "v2.0", "B2": "Due 2026-12-31", "C2": "1", "A3": "In Progress", "C3": "1", "A4": "DEMO-1", "B4": "=1+1", "A6": "v1.0", "C6": "0"} {
		got, err := f.GetCellValue(sheet, cell)
		if err != nil || got != want {
			t.Errorf("%s = %q, %v, want %q", cell, got, err, want)
		}
	}
	for row, want := range map[int]uint8{2: 0, 3: 1, 4: 2, 6: 0} {
		got, err := f.GetRowOutlineLevel(sheet, row)
		if err != nil || got != want {
			t.Errorf("row %d outline = %d, %v, want %d", row, got, err, want)
		}
	}
	formula, err := f.GetCellFormula(sheet, "B4")
	if err != nil || formula != "" {
		t.Fatalf("issue summary formula = %q, %v", formula, err)
	}
}
