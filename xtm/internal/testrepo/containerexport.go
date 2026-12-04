package testrepo

import (
	"database/sql"
	"errors"
	"fmt"
	"strconv"
)

// containerSheetNames labels the summary sheet of a container export by kind.
var containerSheetNames = map[string]string{
	"testplan": "Test Plan",
	"testset":  "Test Set",
	"testexec": "Test Execution",
}

// containerSummaryHeader is the summary sheet's columns.
var containerSummaryHeader = []string{sheetColKey, sheetColSummary, sheetColStatus, "Tests"}

// ExportContainerTests writes every Test in a container to an XLSX workbook
// (#656, #657). The first sheet, Tests, is the test sheet with a Run Status
// column: one row per step, in the container's member order. Run Status is the
// container board's: the Test's result in an execution, or its consolidated
// result across executions for a plan or set. A member that lives in another
// project has no local Test row, so it gets the key, summary and status the
// external cache holds and no steps. The second sheet names the container.
//
// Steps come through steps, so a member whose steps were never opened is
// fetched rather than exported as step-less.
func (r *Repository) ExportContainerTests(profileID, containerKey string, steps StepSource) ([]byte, error) {
	var kind, summary, status string
	err := r.db.QueryRow(
		`SELECT kind, summary, status FROM test_container WHERE profile_id = ? AND jira_key = ?`,
		profileID, containerKey,
	).Scan(&kind, &summary, &status)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, fmt.Errorf("container %s not found", containerKey)
	}
	if err != nil {
		return nil, fmt.Errorf("read container: %w", err)
	}

	board, err := r.GetContainerBoard(profileID, containerKey)
	if err != nil {
		return nil, err
	}
	local, err := r.ListTestsForExport(profileID, Query{ContainerKey: containerKey})
	if err != nil {
		return nil, err
	}
	byKey := make(map[string]TestCase, len(local))
	for _, t := range local {
		byKey[t.Key] = t
	}

	header := testSheetHeader(true)
	rows := [][]string{}
	for _, m := range board.Rows {
		t, ok := byKey[m.TestKey]
		if !ok {
			ext := TestCase{Key: m.TestKey, Summary: m.Summary, Status: m.Status}
			rows = append(rows, testSheetRows(header, sheetTest{Test: ext, RunStatus: m.RunStatus})...)
			continue
		}
		loaded, err := r.loadSheetTests(profileID, []TestCase{t}, steps)
		if err != nil {
			return nil, err
		}
		loaded[0].RunStatus = m.RunStatus
		rows = append(rows, testSheetRows(header, loaded[0])...)
	}

	sheetName, ok := containerSheetNames[kind]
	if !ok {
		sheetName = "Container"
	}
	return writeXLSXSheets([]namedRows{
		{Name: testsSheetName, Header: header, Rows: rows},
		{Name: sheetName, Header: containerSummaryHeader, Rows: [][]string{
			{containerKey, summary, status, strconv.Itoa(len(board.Rows))},
		}},
	})
}
