package testrepo

import (
	"database/sql"
	"errors"
	"fmt"
	"log"
	"slices"
	"strconv"
	"strings"

	"agile-suite/xtm/internal/backend"
)

// RunResultSource returns a Test's step results in one execution, from the
// cache or the backend. backend.ErrUnsupported means there are none to read.
type RunResultSource func(profileID, execKey, testKey string) ([]backend.RunStepResult, error)

// execSheetHeader is the container export's columns with the run's own after
// them and the step result beside the step.
func execSheetHeader() []string {
	var h []string
	for _, col := range testSheetHeader(true) {
		h = append(h, col)
		switch col {
		case sheetColRunStatus:
			h = append(h, sheetColExecutedBy, sheetColStarted, sheetColFinished,
				sheetColRunEnvironment, sheetColDefects, sheetColRunComment)
		case sheetColExpected:
			h = append(h, sheetColStepStatus, sheetColStepComment)
		}
	}
	return h
}

// ExportExecutionResults writes a Test Execution to an XLSX workbook (#661):
// the plan export's Tests sheet with each Test's run and step results, and a
// summary sheet naming the execution. A Test whose results cannot be read
// keeps its rows without them and is returned in missing, so one failure does
// not lose the rest. progress, when given, is called after each Test.
func (r *Repository) ExportExecutionResults(profileID, execKey string, steps StepSource, results RunResultSource, progress func(done, total int)) (data []byte, missing []string, err error) {
	var kind, summary, status, environments string
	err = r.db.QueryRow(
		`SELECT kind, summary, status, environments FROM test_container WHERE profile_id = ? AND jira_key = ?`,
		profileID, execKey,
	).Scan(&kind, &summary, &status, &environments)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil, fmt.Errorf("container %s not found", execKey)
	}
	if err != nil {
		return nil, nil, fmt.Errorf("read container: %w", err)
	}
	if kind != "testexec" {
		return nil, nil, fmt.Errorf("%s is not a Test Execution", execKey)
	}
	members, err := r.GetExecutionMembersWithRuns(profileID, execKey)
	if err != nil {
		return nil, nil, err
	}
	local, err := r.ListTestsForExport(profileID, Query{ContainerKey: execKey})
	if err != nil {
		return nil, nil, err
	}
	byKey := make(map[string]TestCase, len(local))
	for _, t := range local {
		byKey[t.Key] = t
	}

	header := execSheetHeader()
	rows := [][]string{}
	counts := map[string]int{}
	for i, m := range members {
		t, isLocal := byKey[m.TestKey]
		if !isLocal {
			t = TestCase{Key: m.TestKey, Summary: m.Summary, Status: m.Status}
		}
		st := sheetTest{Test: t, RunStatus: m.RunStatus, Run: m}
		failed := false
		st.Results, err = results(profileID, execKey, m.TestKey)
		if err != nil && !errors.Is(err, backend.ErrUnsupported) {
			log.Printf("xtm: export of %s: step results of %s: %v", execKey, m.TestKey, err)
			failed = true
		}
		if isLocal {
			if st.Preconditions, err = r.preconditionKeys(profileID, m.TestKey); err != nil {
				return nil, nil, err
			}
			if len(st.Results) == 0 {
				if st.Steps, err = steps(profileID, m.TestKey); err != nil {
					log.Printf("xtm: export of %s: steps of %s: %v", execKey, m.TestKey, err)
					failed = true
				}
			}
		}
		if failed {
			missing = append(missing, m.TestKey)
		}
		rows = append(rows, testSheetRows(header, st)...)
		counts[m.RunStatus]++
		if progress != nil {
			progress(i+1, len(members))
		}
	}

	plans, err := r.ExecPlansForExec(profileID, execKey)
	if err != nil {
		return nil, nil, err
	}
	sumHeader := []string{sheetColKey, sheetColSummary, sheetColStatus, "Environments", "Test Plans", "Tests"}
	sumRow := []string{execKey, summary, status, strings.Join(decodeFixVersions(environments), ", "),
		strings.Join(plans, ", "), strconv.Itoa(len(members))}
	statuses := make([]string, 0, len(counts))
	for s := range counts {
		statuses = append(statuses, s)
	}
	slices.Sort(statuses)
	for _, s := range statuses {
		name := s
		if name == "" {
			name = "without a result"
		}
		sumHeader = append(sumHeader, "Tests "+name)
		sumRow = append(sumRow, strconv.Itoa(counts[s]))
	}
	data, err = writeXLSXSheets([]namedRows{
		{Name: testsSheetName, Header: header, Rows: rows},
		{Name: containerSheetNames[kind], Header: sumHeader, Rows: [][]string{sumRow}},
	})
	return data, missing, err
}
