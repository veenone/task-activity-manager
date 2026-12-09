// Tests for fitting a section's table onto slides by the height its wrapped
// rows take, rather than by a fixed count of one-line rows.
package reportout

import (
	"regexp"
	"strings"
	"testing"
)

var rowHeights = regexp.MustCompile(`<a:tr h="(\d+)">`)

// sectionTables is the summed row height of the table on every slide that
// carries the first section's heading and a table.
func sectionTables(t *testing.T, parts map[string]string, heading string) []int {
	t.Helper()
	var out []int
	for name, body := range parts {
		if !strings.HasPrefix(name, "ppt/slides/slide") || !strings.Contains(body, heading) || !strings.Contains(body, "<a:tbl>") {
			continue
		}
		sum := 0
		for _, m := range rowHeights.FindAllStringSubmatch(body, -1) {
			sum += atoi(t, m[1])
		}
		out = append(out, sum)
	}
	return out
}

func TestPPTXMeasuresWrappedRowsBeforeSplittingATable(t *testing.T) {
	d := sample()
	long := strings.Repeat("a cell that wraps over several lines ", 12)
	rows := [][]string{}
	for i := 0; i < 8; i++ {
		rows = append(rows, []string{"2 Mar", long})
	}
	d.Sections[0].Table.Rows = rows
	parts := deck(t, d)

	// Eight rows would fit on one slide if each were one line high.
	tables := sectionTables(t, parts, d.Sections[0].Heading)
	if len(tables) < 2 {
		t.Fatalf("8 wrapping rows went on %d slide(s); their text runs past the bottom", len(tables))
	}
	for i, sum := range tables {
		if sum > tableBottom-tableTop {
			t.Errorf("slide %d's table is %d EMU tall, past the %d EMU the layout leaves", i, sum, tableBottom-tableTop)
		}
	}
	// A wrapped row is drawn as tall as its text, or PowerPoint grows it
	// anyway and the table overruns the caveats.
	for _, body := range parts {
		if !strings.Contains(body, "a cell that wraps") {
			continue
		}
		for _, m := range rowHeights.FindAllStringSubmatch(body, -1)[1:] {
			if h := atoi(t, m[1]); h <= 274320 {
				t.Errorf("a wrapping row is drawn %d EMU tall, the height of one line", h)
			}
		}
	}
}

func TestPPTXCutsARowTallerThanASlideWithAnEllipsis(t *testing.T) {
	d := sample()
	giant := strings.Repeat("word ", 4000)
	d.Sections[0].Table.Rows = [][]string{{"2 Mar", "34 points"}, {"3 Mar", giant}, {"4 Mar", "35 points"}}
	parts := deck(t, d)

	tables := sectionTables(t, parts, d.Sections[0].Heading)
	if len(tables) != 3 {
		t.Errorf("the giant row's table went on %d slides, want it on one of its own between the other two rows", len(tables))
	}
	for i, sum := range tables {
		if sum > tableBottom-tableTop {
			t.Errorf("slide %d's table is %d EMU tall, past the %d EMU the layout leaves", i, sum, tableBottom-tableTop)
		}
	}
	found := false
	for _, body := range parts {
		if !strings.Contains(body, "3 Mar") {
			continue
		}
		found = true
		if strings.Contains(body, giant) {
			t.Error("the giant row reached the slide whole; it spills off the bottom")
		}
		if !strings.Contains(body, "…</a:t>") {
			t.Error("the giant row was cut without an ellipsis, so it reads as complete")
		}
		if strings.Contains(body, "2 Mar") || strings.Contains(body, "4 Mar") {
			t.Error("the giant row shares its slide with another row")
		}
	}
	if !found {
		t.Fatal("the giant row is on no slide")
	}
}
