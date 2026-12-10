package main

import (
	"archive/zip"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"agile-suite/tam/internal/reportout"
)

// The generic entry point (#702): any view's document leaves through the same
// three bindings, and the kind only names the save dialog and the file.
func TestExportReportNamesTheFileForItsKind(t *testing.T) {
	for _, tc := range []struct {
		kind, title, prefix string
	}{
		{"sprint-report", "Save the sprint report", "tam-report-"},
		{"releases", "Save the releases", "tam-releases-"},
		{"sprints", "Save the sprints", "tam-sprints-"},
		{"release-timeline", "Save the release timeline", "tam-release-timeline-"},
	} {
		t.Run(tc.kind, func(t *testing.T) {
			a := appWithDatabaseDir(t)
			chosen := filepath.Join(t.TempDir(), "out.xlsx")
			asked := askedFor(a, chosen)
			path, err := a.ExportReportXLSX(tc.kind, exportDoc())
			if err != nil || path != chosen {
				t.Fatalf("export = %q, %v", path, err)
			}
			if asked.Title != tc.title || !strings.HasPrefix(asked.DefaultFilename, tc.prefix) {
				t.Errorf("dialog %q prefilled %q, want %q and a name starting %q", asked.Title, asked.DefaultFilename, tc.title, tc.prefix)
			}
		})
	}
}

func TestExportReportRefusesAKindItDoesNotKnow(t *testing.T) {
	a := appWithDatabaseDir(t)
	asked := askedFor(a, filepath.Join(t.TempDir(), "x.xlsx"))
	if _, err := a.ExportReportXLSX("backlog; rm -rf", exportDoc()); err == nil {
		t.Error("an unknown kind should be refused")
	}
	if _, err := a.ExportReportPPTX("", exportDoc()); err == nil {
		t.Error("an empty kind should be refused")
	}
	if asked.Title != "" {
		t.Errorf("the dialog opened for a kind that was refused: %q", asked.Title)
	}
}

func TestExportReportSplitsALongTableAcrossSlides(t *testing.T) {
	a := appWithDatabaseDir(t)
	rows := make([][]string, 90)
	for i := range rows {
		rows[i] = []string{"PLAT-" + strings.Repeat("1", 1+i%3), "An issue summary long enough to be a row of its own"}
	}
	doc := reportout.Document{Title: "Releases", Sections: []reportout.Section{{
		Heading: "v1.2", Table: reportout.Table{Columns: []string{"Key", "Summary"}, Rows: rows},
	}}}
	chosen := filepath.Join(t.TempDir(), "deck.pptx")
	askedFor(a, chosen)
	if _, err := a.ExportReportPPTX("releases", doc); err != nil {
		t.Fatal(err)
	}
	data, _ := os.ReadFile(chosen)
	zr, err := zip.NewReader(strings.NewReader(string(data)), int64(len(data)))
	if err != nil {
		t.Fatal(err)
	}
	slides := 0
	for _, f := range zr.File {
		if strings.HasPrefix(f.Name, "ppt/slides/slide") && strings.HasSuffix(f.Name, ".xml") {
			slides++
		}
	}
	if slides < 4 {
		t.Errorf("90 rows produced %d slides, want the table split over several", slides)
	}
}

func TestPublishReportDocumentHangsUnderTheReportsRoot(t *testing.T) {
	a, p := newRitualSyncApp(t)
	root, err := a.CreateReportRoot(p.ID, "", "PLAT Reports", false)
	if err != nil {
		t.Fatal(err)
	}
	stored, _ := a.profiles.ConfluenceConfig(p.ID)
	stored.ReportsRootPageID = root.PageID
	if err := a.profiles.SetConfluenceConfig(p.ID, stored); err != nil {
		t.Fatal(err)
	}
	published, err := a.PublishReportDocument(p.ID, exportDoc())
	if err != nil {
		t.Fatalf("publish: %v", err)
	}
	page, ok := a.demoConfluence[p.ID].Page(published.PageID)
	if !ok || len(page.AncestorIDs) == 0 || page.AncestorIDs[len(page.AncestorIDs)-1] != root.PageID {
		t.Errorf("the page sits under %v (found %v), want the reports root %s", page.AncestorIDs, ok, root.PageID)
	}
	if _, err := a.PublishReportDocument(p.ID, reportout.Document{}); err == nil {
		t.Error("an empty document should be refused")
	}
}
