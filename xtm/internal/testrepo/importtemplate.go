package testrepo

// BuildImportTemplate writes the Tests the grid shows to an XLSX workbook in
// the test sheet layout, keys and steps included, for editing and importing
// back as updates (#658). q is the grid's query; keys, when not empty, narrows
// it to the checked rows. There is no Run Status column: outside a container
// it has no meaning, and the import does not read it.
func (r *Repository) BuildImportTemplate(profileID string, q Query, keys []string, steps StepSource) ([]byte, error) {
	tests, err := r.ListTestsForExport(profileID, q)
	if err != nil {
		return nil, err
	}
	if len(keys) > 0 {
		want := make(map[string]bool, len(keys))
		for _, k := range keys {
			want[k] = true
		}
		kept := tests[:0]
		for _, t := range tests {
			if want[t.Key] {
				kept = append(kept, t)
			}
		}
		tests = kept
	}
	loaded, err := r.loadSheetTests(profileID, tests, steps)
	if err != nil {
		return nil, err
	}
	header := testSheetHeader(false)
	rows := [][]string{}
	for _, st := range loaded {
		rows = append(rows, testSheetRows(header, st)...)
	}
	return writeXLSXSheets([]namedRows{{Name: testsSheetName, Header: header, Rows: rows}})
}
