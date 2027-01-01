package testrepo

import (
	"fmt"
	"strings"
)

// importRow is one Test read from an import sheet: the sheet row it starts on,
// the existing Test's key when the row names one (#658), and its content.
type importRow struct {
	Row int
	Key string
	// Matched is set when Key was found by matchExisting, not read from the file.
	Matched bool
	// NodeID is the pytest test an allure-code row describes.
	NodeID       string
	Requirements []string
	testCreatePayload
}

// groupImportRows maps spreadsheet rows to Test payloads using a column mapping
// (FR-10.4 / 10.7): a row with a Summary starts a Test; following rows with an
// empty Summary but step content extend the previous Test's steps. Returns the
// grouped Tests plus any per-row errors and the skipped count. Shared by
// ImportTests and gap analysis so both group identically.
func groupImportRows(records [][]string, mapping ImportMapping) (tests []testCreatePayload, errs []ImportError, skipped int, err error) {
	rows, errs, skipped, err := groupImportSheet(records, mapping)
	if err != nil {
		return nil, nil, 0, err
	}
	tests = make([]testCreatePayload, 0, len(rows))
	for _, r := range rows {
		tests = append(tests, r.testCreatePayload)
	}
	return tests, errs, skipped, nil
}

// groupImportSheet is groupImportRows keeping each Test's sheet row and key. A
// row starts a Test when it has a Summary or, with Key mapped, a key; a row
// with neither but step content adds a step to the Test above it.
func groupImportSheet(records [][]string, mapping ImportMapping) (rows []importRow, errs []ImportError, skipped int, err error) {
	if len(records) < 2 {
		return nil, nil, 0, fmt.Errorf("the file has no data rows")
	}
	header := records[0]
	col := func(name string) int { return headerColumn(header, name) }
	summaryIdx := col(mapping.Summary)
	if summaryIdx < 0 {
		return nil, nil, 0, fmt.Errorf("the Summary field must be mapped to a column")
	}
	keyIdx := col(mapping.Key)
	descIdx := col(mapping.Description)
	prioIdx := col(mapping.Priority)
	labelsIdx := col(mapping.Labels)
	componentsIdx := col(mapping.Components)
	folderIdx := col(mapping.Folder)
	actionIdx := col(mapping.Action)
	dataIdx := col(mapping.Data)
	expectedIdx := col(mapping.Expected)
	testTypeIdx := col(mapping.TestType)
	cucumberScenarioIdx := col(mapping.CucumberScenario)
	cucumberTypeIdx := col(mapping.CucumberType)
	genericDefinitionIdx := col(mapping.GenericDefinition)
	requirementsIdx := col(mapping.Requirements)
	nodeIDIdx := col(allureColNodeID)

	get := func(row []string, idx int) string {
		if idx < 0 || idx >= len(row) {
			return ""
		}
		return strings.TrimSpace(row[idx])
	}

	rows = []importRow{}
	errs = []ImportError{}
	curIdx := -1
	for i := 1; i < len(records); i++ {
		rowNum := i + 1
		summary := get(records[i], summaryIdx)
		key := get(records[i], keyIdx)
		step := importStep{
			Action:   get(records[i], actionIdx),
			Data:     get(records[i], dataIdx),
			Expected: get(records[i], expectedIdx),
		}
		hasStep := step.Action != "" || step.Data != "" || step.Expected != ""

		if summary != "" || key != "" {
			rows = append(rows, importRow{Row: rowNum, Key: key, Requirements: splitKeys(get(records[i], requirementsIdx)), testCreatePayload: testCreatePayload{
				Summary:           summary,
				Description:       get(records[i], descIdx),
				Priority:          get(records[i], prioIdx),
				Labels:            get(records[i], labelsIdx),
				Components:        get(records[i], componentsIdx),
				Folder:            get(records[i], folderIdx),
				ExecType:          get(records[i], testTypeIdx),
				CucumberScenario:  get(records[i], cucumberScenarioIdx),
				CucumberType:      get(records[i], cucumberTypeIdx),
				GenericDefinition: get(records[i], genericDefinitionIdx),
			}})
			curIdx = len(rows) - 1
			if rows[curIdx].NodeID = get(records[i], nodeIDIdx); rows[curIdx].NodeID == "" {
				rows[curIdx].NodeID = nodeIDOf(rows[curIdx].Description)
			}
			if hasStep {
				rows[curIdx].Steps = append(rows[curIdx].Steps, step)
			}
			continue
		}
		if hasStep {
			if curIdx < 0 {
				errs = append(errs, ImportError{Row: rowNum, Message: "step row before any test summary"})
				skipped++
				continue
			}
			rows[curIdx].Steps = append(rows[curIdx].Steps, step)
			continue
		}
		errs = append(errs, ImportError{Row: rowNum, Message: "row has neither a summary nor step content"})
		skipped++
	}
	return rows, errs, skipped, nil
}
