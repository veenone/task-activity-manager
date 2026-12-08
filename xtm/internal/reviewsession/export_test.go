package reviewsession_test

import (
	"bytes"
	"testing"

	"github.com/xuri/excelize/v2"

	"agile-suite/xtm/internal/reviewsession"
)

func TestExportWritesASummaryAndASheetPerSession(t *testing.T) {
	svc, _ := newService(t)
	s := newSession(t, svc)
	_, _ = svc.AddTests("p1", s.ID, []string{"QA-1", "QA-2"})
	_ = svc.Start("p1", s.ID)
	_, _ = svc.Decide("p1", s.ID, "QA-1", reviewsession.Decision{Decision: "approve", Remarks: "clear steps"})
	if _, err := svc.Close("p1", s.ID, allowAll); err != nil {
		t.Fatalf("close: %v", err)
	}
	// A title longer than Excel's 31-character sheet name, with characters a
	// sheet name may not hold.
	other, _ := svc.Create("p1", reviewsession.Session{Title: "Release 2: payments / refunds [part one]"})

	data, err := svc.Export("p1", []string{s.ID, other.ID})
	if err != nil {
		t.Fatalf("export: %v", err)
	}
	f, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		t.Fatalf("open workbook: %v", err)
	}
	sheets := f.GetSheetList()
	if len(sheets) != 3 || sheets[0] != "Sessions" {
		t.Fatalf("sheets = %q", sheets)
	}
	for _, name := range sheets {
		if len([]rune(name)) > 31 {
			t.Errorf("sheet name %q is longer than Excel allows", name)
		}
	}
	cell := func(sheet, ref string) string {
		v, err := f.GetCellValue(sheet, ref)
		if err != nil {
			t.Fatalf("%s!%s: %v", sheet, ref, err)
		}
		return v
	}
	if cell("Sessions", "A2") != "Sprint 12 review" || cell("Sessions", "B2") != "closed" ||
		cell("Sessions", "H2") != "2" || cell("Sessions", "I2") != "1" || cell("Sessions", "L2") != "1" {
		t.Errorf("summary row = %v", mustRow(t, f, "Sessions", 2))
	}
	if cell(sheets[1], "A2") != "QA-1" || cell(sheets[1], "D2") != "approve" || cell(sheets[1], "E2") != "Ready" ||
		cell(sheets[1], "H2") != "clear steps" || cell(sheets[1], "J2") == "" {
		t.Errorf("session row = %v", mustRow(t, f, sheets[1], 2))
	}
	if cell(sheets[1], "A3") != "QA-2" || cell(sheets[1], "D3") != "" {
		t.Errorf("undecided row = %v", mustRow(t, f, sheets[1], 3))
	}
}

func mustRow(t *testing.T, f *excelize.File, sheet string, n int) []string {
	t.Helper()
	rows, err := f.GetRows(sheet)
	if err != nil || len(rows) < n {
		t.Fatalf("rows of %s: %v (%d rows)", sheet, err, len(rows))
	}
	return rows[n-1]
}
