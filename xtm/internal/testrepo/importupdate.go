package testrepo

import (
	"errors"
	"fmt"
	"sort"
	"strings"
)

// Import rows that name an existing Test update it (#658). An update is made of
// the same local edits the test detail panel makes (EditTestField,
// SetTestComponents, MoveTestToFolder, ChangeTestType and the step add / edit /
// delete calls), so it lands in the pending journal and reaches Jira on commit
// like a hand edit. Nothing here talks to Jira.

// What an import row does, as ImportRowPlan.Action reports it.
const (
	importActionCreate    = "create"
	importActionUpdate    = "update"
	importActionUnchanged = "unchanged"
	importActionSkip      = "skip"
)

// tempTestKeyPrefix starts the key of a Test created locally and not yet
// committed (see nextTempTestKey).
const tempTestKeyPrefix = "NEW-"

// ImportRowPlan is what one imported Test does (#658): its sheet row, the key
// it updates (empty for a create), the action, the labels of the fields that
// change, and how many steps are added, changed and removed.
type ImportRowPlan struct {
	Row          int      `json:"row"`
	Key          string   `json:"key"`
	Summary      string   `json:"summary"`
	Action       string   `json:"action"`
	Fields       []string `json:"fields"`
	StepsAdded   int      `json:"stepsAdded"`
	StepsChanged int      `json:"stepsChanged"`
	StepsRemoved int      `json:"stepsRemoved"`
}

// fieldChange is one Test field an update sets. field is the editableFields
// name, or "components", "folder" or "testType", which have edits of their own.
type fieldChange struct {
	field, label, value string
}

// importUpdate is a planned update: the row, the Test's steps as they are now,
// and the changes found against them.
type importUpdate struct {
	importRow
	current []Step
	fields  []fieldChange
	plan    ImportRowPlan
}

// planImportUpdates checks each keyed row and works out what it changes. A
// key listed twice, an uncommitted NEW key, a key with no synced Test and a
// Test whose steps call another Test are reported as row errors and left out.
// Steps are read through steps only for rows that carry step content.
func (r *Repository) planImportUpdates(profileID string, rows []importRow, steps StepSource) ([]importUpdate, []ImportError, error) {
	out := []importUpdate{}
	errs := []ImportError{}
	seen := map[string]int{}
	for _, row := range rows {
		if first, dup := seen[row.Key]; dup {
			errs = append(errs, ImportError{Row: row.Row, Message: fmt.Sprintf("%s is already updated by row %d", row.Key, first)})
			continue
		}
		seen[row.Key] = row.Row
		if !row.Matched && strings.HasPrefix(row.Key, tempTestKeyPrefix) {
			errs = append(errs, ImportError{Row: row.Row, Message: fmt.Sprintf("%s is not in Jira yet; edit it in the detail panel or commit it first", row.Key)})
			continue
		}
		current, err := r.GetTest(profileID, row.Key)
		if errors.Is(err, ErrNotFound) {
			errs = append(errs, ImportError{Row: row.Row, Message: fmt.Sprintf("no synced test has the key %s", row.Key)})
			continue
		}
		if err != nil {
			return nil, nil, err
		}
		u := importUpdate{importRow: row, fields: planFieldChanges(current, row.testCreatePayload)}
		if len(row.Requirements) > 0 {
			linked, err := r.testRequirementKeys(profileID, row.Key)
			if err != nil {
				return nil, nil, err
			}
			if all := uniqueSorted(append(linked, row.Requirements...)); len(all) > len(linked) {
				u.fields = append(u.fields, fieldChange{field: "requirements", label: "Requirements", value: strings.Join(all, " ")})
			}
		}
		if len(row.Steps) > 0 {
			if u.current, err = steps(profileID, row.Key); err != nil {
				return nil, nil, fmt.Errorf("steps of %s: %w", row.Key, err)
			}
			if callsAnotherTest(u.current) {
				errs = append(errs, ImportError{Row: row.Row, Message: fmt.Sprintf("%s calls another test in its steps; edit its steps in the detail panel", row.Key)})
				continue
			}
		}
		u.plan = planOf(u)
		out = append(out, u)
	}
	return out, errs, nil
}

// planFieldChanges lists the fields the row sets to a new value. An empty cell
// leaves its field alone, so a column left blank cannot wipe a field.
func planFieldChanges(cur TestCase, p testCreatePayload) []fieldChange {
	out := []fieldChange{}
	add := func(field, label, value, now string) {
		if value != "" && value != sheetText(now) {
			out = append(out, fieldChange{field: field, label: label, value: value})
		}
	}
	add("summary", "Summary", p.Summary, cur.Summary)
	add("description", "Description", p.Description, cur.Description)
	add("priority", "Priority", p.Priority, cur.Priority)
	add("labels", "Labels", strings.Join(strings.Fields(p.Labels), " "), strings.Join(cur.Labels, " "))
	add("components", "Components", strings.Join(splitComponents(p.Components), ", "), strings.Join(cur.Components, ", "))
	add("folder", "Folder", p.Folder, cur.FolderID)
	if !strings.EqualFold(p.ExecType, cur.ExecType) {
		add("testType", "Test Type", p.ExecType, cur.ExecType)
	}
	add("cucumber_scenario", "Cucumber Scenario", p.CucumberScenario, cur.CucumberScenario)
	add("cucumber_type", "Scenario Type", p.CucumberType, cur.CucumberType)
	add("generic_definition", "Generic Test Definition", p.GenericDefinition, cur.GenericDefinition)
	return out
}

func callsAnotherTest(steps []Step) bool {
	for _, s := range steps {
		if s.CalledTestKey != "" {
			return true
		}
	}
	return false
}

// planOf summarises an update for the dialog. The sheet's steps are the new
// step list, compared with the current one by position.
func planOf(u importUpdate) ImportRowPlan {
	p := ImportRowPlan{Row: u.Row, Key: u.Key, Summary: u.Summary, Fields: []string{}}
	for _, f := range u.fields {
		p.Fields = append(p.Fields, f.label)
	}
	if len(u.Steps) > 0 {
		for i, want := range u.Steps {
			if i >= len(u.current) {
				p.StepsAdded++
				continue
			}
			if len(stepEdits(u.current[i], want)) > 0 {
				p.StepsChanged++
			}
		}
		if len(u.current) > len(u.Steps) {
			p.StepsRemoved = len(u.current) - len(u.Steps)
		}
	}
	p.Action = importActionUnchanged
	if len(p.Fields) > 0 || p.StepsAdded+p.StepsChanged+p.StepsRemoved > 0 {
		p.Action = importActionUpdate
	}
	return p
}

// stepEdits returns the step fields (action, data, expected) that differ,
// mapped to their new values.
func stepEdits(cur Step, want importStep) map[string]string {
	out := map[string]string{}
	if sheetText(cur.Action) != want.Action {
		out["action"] = want.Action
	}
	if sheetText(cur.Data) != want.Data {
		out["data"] = want.Data
	}
	if sheetText(cur.Expected) != want.Expected {
		out["expected"] = want.Expected
	}
	return out
}

// applyImportUpdate queues one planned update's edits.
func (r *Repository) applyImportUpdate(profileID string, u importUpdate) error {
	for _, f := range u.fields {
		var err error
		switch f.field {
		case "components":
			err = r.SetTestComponents(profileID, u.Key, splitComponents(f.value))
		case "folder":
			err = r.MoveTestToFolder(profileID, u.Key, f.value)
		case "requirements":
			err = r.SetTestRequirements(profileID, u.Key, splitKeys(f.value))
		case "testType":
			_, err = r.ChangeTestType(profileID, u.Key, f.value)
		default:
			err = r.EditTestField(profileID, u.Key, f.field, f.value)
		}
		if err != nil {
			return fmt.Errorf("update %s %s: %w", u.Key, f.label, err)
		}
	}
	if len(u.Steps) == 0 {
		return nil
	}
	for i, want := range u.Steps {
		if i >= len(u.current) {
			if _, err := r.AddTestStep(profileID, u.Key, want.Action, want.Data, want.Expected); err != nil {
				return fmt.Errorf("add step to %s: %w", u.Key, err)
			}
			continue
		}
		edits := stepEdits(u.current[i], want)
		fields := make([]string, 0, len(edits))
		for f := range edits {
			fields = append(fields, f)
		}
		sort.Strings(fields)
		for _, f := range fields {
			if err := r.EditTestStepField(profileID, u.Key, u.current[i].XrayID, f, edits[f]); err != nil {
				return fmt.Errorf("edit step %d of %s: %w", i+1, u.Key, err)
			}
		}
	}
	for _, s := range u.current[min(len(u.Steps), len(u.current)):] {
		if err := r.DeleteTestStep(profileID, u.Key, s.XrayID); err != nil {
			return fmt.Errorf("delete step of %s: %w", u.Key, err)
		}
	}
	return nil
}

// planImportRows lists every imported Test's plan in sheet order: the
// creates, the planned updates and the skipped rows.
func planImportRows(creates []importRow, updates []importUpdate, skips []importRow) []ImportRowPlan {
	out := make([]ImportRowPlan, 0, len(creates)+len(updates)+len(skips))
	for _, c := range creates {
		out = append(out, ImportRowPlan{
			Row: c.Row, Summary: c.Summary, Action: importActionCreate, Fields: []string{}, StepsAdded: len(c.Steps),
		})
	}
	for _, u := range updates {
		out = append(out, u.plan)
	}
	for _, s := range skips {
		out = append(out, ImportRowPlan{Row: s.Row, Key: s.Key, Summary: s.Summary, Action: importActionSkip, Fields: []string{}})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Row < out[j].Row })
	return out
}

// payloadsOf returns the rows' Test content.
func payloadsOf(rows []importRow) []testCreatePayload {
	out := make([]testCreatePayload, 0, len(rows))
	for _, row := range rows {
		out = append(out, row.testCreatePayload)
	}
	return out
}

// folderMovesOf returns the updates that move their Test to another folder,
// so the import can create the folders before the moves are queued.
func folderMovesOf(updates []importUpdate) []testCreatePayload {
	out := []testCreatePayload{}
	for _, u := range updates {
		for _, f := range u.fields {
			if f.field == "folder" {
				out = append(out, u.testCreatePayload)
			}
		}
	}
	return out
}

// splitImportRows separates the rows that create a Test from those that name
// one to update.
func splitImportRows(rows []importRow) (creates, updates []importRow) {
	for _, row := range rows {
		if row.Key != "" {
			updates = append(updates, row)
		} else {
			creates = append(creates, row)
		}
	}
	return creates, updates
}
