package testrepo

import (
	"fmt"
	"strings"

	"agile-suite/xtm/internal/backend"
)

// The test sheet is the one spreadsheet layout XTM writes a Test with its
// steps in: the container export (#656, #657) and the template from the
// current tests (#658). It is the shape a Jira / Xray test export has, one row
// per step with the Test's own fields on its first row only, and the shape the
// test import reads, so either file can be edited and imported back.
//
// Column names are Jira's where Jira has one (Issue key, Component/s, Fix
// Version/s) and Xray's for the rest. The import dialog maps them by name.
const (
	sheetColKey               = "Issue key"
	sheetColSummary           = "Summary"
	sheetColDescription       = "Description"
	sheetColStatus            = "Status"
	sheetColRunStatus         = "Run Status"
	sheetColPriority          = "Priority"
	sheetColLabels            = "Labels"
	sheetColComponents        = "Component/s"
	sheetColFixVersions       = "Fix Version/s"
	sheetColFolder            = "Test Repository Path"
	sheetColTestType          = "Test Type"
	sheetColPreconditions     = "Pre-Conditions"
	sheetColAction            = "Action"
	sheetColData              = "Data"
	sheetColExpected          = "Expected Result"
	sheetColCucumberScenario  = "Cucumber Scenario"
	sheetColCucumberType      = "Scenario Type"
	sheetColGenericDefinition = "Generic Test Definition"

	// The columns only a Test Execution's export has (#661). The import has no
	// field for any of them and ignores them.
	sheetColExecutedBy     = "Executed By"
	sheetColStarted        = "Started"
	sheetColFinished       = "Finished"
	sheetColRunEnvironment = "Run Environment"
	sheetColDefects        = "Defects"
	sheetColRunComment     = "Run Comment"
	sheetColStepStatus     = "Step Status"
	sheetColStepComment    = "Step Comment"
)

// testsSheetName is the first sheet of every test workbook. The import reads
// the first sheet, so it must stay first.
const testsSheetName = "Tests"

// calledStepPrefix marks a step that calls another Test. The sheet has no
// column for a test call, so the Action cell names the called Test instead.
const calledStepPrefix = "Call test "

// StepSource returns a Test's steps. XTM loads steps lazily, so an export
// passes one that fetches from Xray when the cache has none; tests and callers
// that already loaded the steps pass Repository.ListTestSteps.
type StepSource func(profileID, testKey string) ([]Step, error)

// sheetTest is one Test as the sheet writes it. RunStatus is only written when
// the sheet has a Run Status column.
type sheetTest struct {
	Test          TestCase
	Steps         []Step
	Preconditions []string
	RunStatus     string
	// Run and Results are a Test Execution's: the run of this Test in it, and
	// that run's step results. When there are results they are the rows, as
	// they hold the steps as they were run; otherwise Steps are.
	Run     ExecMemberRun
	Results []backend.RunStepResult
}

// testSheetHeader returns the sheet's columns. withRunStatus adds the Run
// Status column, which only means something inside a container.
func testSheetHeader(withRunStatus bool) []string {
	h := []string{sheetColKey, sheetColSummary, sheetColDescription, sheetColStatus}
	if withRunStatus {
		h = append(h, sheetColRunStatus)
	}
	return append(h,
		sheetColPriority, sheetColLabels, sheetColComponents, sheetColFixVersions,
		sheetColFolder, sheetColTestType, sheetColPreconditions,
		sheetColAction, sheetColData, sheetColExpected,
		sheetColCucumberScenario, sheetColCucumberType, sheetColGenericDefinition,
	)
}

// testSheetRows renders one Test as sheet rows under header: its fields and
// first step on the first row, each further step on a row of its own with the
// Test columns empty. A Test without steps is a single row.
func testSheetRows(header []string, st sheetTest) [][]string {
	t := st.Test
	fields := map[string]string{
		sheetColKey:               t.Key,
		sheetColSummary:           t.Summary,
		sheetColDescription:       t.Description,
		sheetColStatus:            t.Status,
		sheetColRunStatus:         st.RunStatus,
		sheetColPriority:          t.Priority,
		sheetColLabels:            strings.Join(t.Labels, " "),
		sheetColComponents:        strings.Join(t.Components, ", "),
		sheetColFixVersions:       strings.Join(t.FixVersions, ", "),
		sheetColFolder:            t.FolderID,
		sheetColTestType:          t.ExecType,
		sheetColPreconditions:     strings.Join(st.Preconditions, ", "),
		sheetColCucumberScenario:  t.CucumberScenario,
		sheetColCucumberType:      t.CucumberType,
		sheetColGenericDefinition: t.GenericDefinition,
		sheetColExecutedBy:        st.Run.ExecutedBy,
		sheetColStarted:           st.Run.StartedAt,
		sheetColFinished:          st.Run.FinishedAt,
		sheetColRunEnvironment:    st.Run.Environment,
		sheetColDefects:           strings.Join(st.Run.Defects, ", "),
		sheetColRunComment:        st.Run.Comment,
	}
	if len(st.Results) > 0 {
		rows := make([][]string, 0, len(st.Results))
		for i, res := range st.Results {
			cells := map[string]string{}
			if i == 0 {
				cells = fields
			}
			cells[sheetColAction] = res.Action
			cells[sheetColData] = res.Data
			cells[sheetColExpected] = res.Expected
			cells[sheetColStepStatus] = res.Status
			cells[sheetColStepComment] = res.Comment
			rows = append(rows, sheetRow(header, cells))
		}
		return rows
	}
	if len(st.Steps) == 0 {
		return [][]string{sheetRow(header, fields)}
	}
	rows := make([][]string, 0, len(st.Steps))
	for i, s := range st.Steps {
		cells := map[string]string{}
		if i == 0 {
			cells = fields
		}
		action := s.Action
		if s.CalledTestKey != "" {
			action = calledStepPrefix + s.CalledTestKey
		}
		cells[sheetColAction] = action
		cells[sheetColData] = s.Data
		cells[sheetColExpected] = s.Expected
		rows = append(rows, sheetRow(header, cells))
	}
	return rows
}

// sheetRow lays cells out in header order; a column with no value is empty.
func sheetRow(header []string, cells map[string]string) []string {
	row := make([]string, len(header))
	for i, col := range header {
		row[i] = cells[col]
	}
	return row
}

// loadSheetTests reads the steps and precondition keys each Test needs for the
// sheet. Steps come through steps, so a never-opened Test is fetched.
func (r *Repository) loadSheetTests(profileID string, tests []TestCase, steps StepSource) ([]sheetTest, error) {
	out := make([]sheetTest, 0, len(tests))
	for _, t := range tests {
		ss, err := steps(profileID, t.Key)
		if err != nil {
			return nil, fmt.Errorf("steps of %s: %w", t.Key, err)
		}
		pre, err := r.preconditionKeys(profileID, t.Key)
		if err != nil {
			return nil, err
		}
		out = append(out, sheetTest{Test: t, Steps: ss, Preconditions: pre})
	}
	return out, nil
}
