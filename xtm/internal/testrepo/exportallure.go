package testrepo

import (
	"fmt"
	"strconv"
	"strings"
)

// AllureExport reports what an export for allure-code holds.
type AllureExport struct {
	Path string `json:"path"` // "" when the user cancelled
	// Tests counts the exported Tests, Pending those of them without a Jira
	// key yet, and Changed those that differ from the file they came from.
	Tests   int `json:"tests"`
	Pending int `json:"pending"`
	Changed int `json:"changed"`
	// Left counts the checked Tests that did not come from allure-code.
	Left int `json:"left"`
}

// allureSheetTest is one Test of the export.
type allureSheetTest struct {
	key, nodeID string
	now         allureSnapshot
	changed     []string
}

// BuildAllureExport writes the Tests that came from an allure-code file back in
// that layout, with their Jira keys and their content in XTM (#787). q is the
// grid's query; keys, when not empty, narrows it to the checked rows. Two
// columns are added at the end: the pytest node ID, which finds the test even
// when its description was edited, and what changed since the import.
func (r *Repository) BuildAllureExport(profileID string, q Query, keys []string, steps StepSource) ([]byte, AllureExport, error) {
	var out AllureExport
	tests, err := r.testsToExport(profileID, q, keys)
	if err != nil {
		return nil, out, err
	}
	sheet := []allureSheetTest{}
	layout, latest := "", ""
	for _, t := range tests {
		rec, ok, err := r.allureRecordOf(profileID, t.Key)
		if err != nil {
			return nil, out, err
		}
		if !ok {
			if len(keys) > 0 {
				out.Left++
			}
			continue
		}
		now, err := r.allureState(profileID, t.Key, steps)
		if err != nil {
			return nil, out, err
		}
		st := allureSheetTest{key: t.Key, nodeID: rec.nodeID, now: now, changed: now.changedSince(rec.snapshot)}
		if strings.HasPrefix(t.Key, tempTestKeyPrefix) {
			st.key = ""
			out.Pending++
		}
		if len(st.changed) > 0 {
			out.Changed++
		}
		if rec.importedAt >= latest { // one file has one layout: that of the last import
			layout, latest = rec.layout, rec.importedAt
		}
		sheet = append(sheet, st)
	}
	if len(sheet) == 0 {
		return nil, out, fmt.Errorf("none of these tests came from an allure-code file")
	}
	out.Tests = len(sheet)
	return allureCSV(allureSheet(sheet, layout == allureCloud)), out, nil
}

// allureSheet lays the Tests out as allure-code does: one row per step, with
// the Test's own fields on its first row. Cloud joins several labels or
// requirements with ";", Server / Data Center repeats their column.
func allureSheet(tests []allureSheetTest, cloud bool) [][]string {
	labels, reqs := 1, 1
	if !cloud {
		for _, t := range tests {
			labels, reqs = max(labels, len(t.now.Labels)), max(reqs, len(t.now.Requirements))
		}
	}
	list := func(values []string, width int) []string {
		if cloud {
			return []string{strings.Join(values, ";")}
		}
		return append(append([]string{}, values...), make([]string, width-len(values))...)
	}
	repeat := func(name string, n int) []string {
		return strings.Split(strings.TrimSuffix(strings.Repeat(name+";", n), ";"), ";")
	}

	header := []string{"Issue Id", "Issue key"}
	if cloud {
		header = append(header, "Test type")
	}
	header = append(header, "Summary", "Priority", "Action", "Data", "Result", "Description")
	header = append(append(header, repeat("Labels", labels)...), "Test Repo")
	header = append(append(header, repeat("Requirement", reqs)...), allureColNodeID, allureColChanged)

	rows := [][]string{header}
	for n, t := range tests {
		steps := t.now.Steps
		if len(steps) == 0 {
			steps = []importStep{{}}
		}
		for i, s := range steps {
			first := t
			if i > 0 {
				first = allureSheetTest{}
			}
			row := []string{strconv.Itoa(n + 1), first.key}
			if cloud {
				row = append(row, t.now.TestType)
			}
			row = append(row, first.now.Summary, first.now.Priority, s.Action, s.Data, s.Expected, first.now.Description)
			row = append(append(row, list(first.now.Labels, labels)...), strings.Trim(first.now.Folder, "/"))
			row = append(append(row, list(first.now.Requirements, reqs)...), first.nodeID, strings.Join(first.changed, ", "))
			rows = append(rows, row)
		}
	}
	return rows
}

// allureCSV writes rows in the format of Xray's importer examples: ";", UTF-8
// with a byte order mark and Windows line ends. encoding/csv would turn the
// line breaks inside a cell into Windows ones too.
func allureCSV(rows [][]string) []byte {
	var b strings.Builder
	b.WriteString("\ufeff")
	for _, row := range rows {
		for i, v := range row {
			if i > 0 {
				b.WriteByte(';')
			}
			v = strings.ReplaceAll(v, "\r\n", "\n")
			if strings.ContainsAny(v, ";\"\r\n") || v != strings.TrimSpace(v) {
				v = `"` + strings.ReplaceAll(v, `"`, `""`) + `"`
			}
			b.WriteString(v)
		}
		b.WriteString("\r\n")
	}
	return []byte(b.String())
}
