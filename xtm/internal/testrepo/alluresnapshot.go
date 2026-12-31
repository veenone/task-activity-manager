package testrepo

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"
)

// Layouts of an allure-code file, as allure_import.layout stores them.
const (
	allureCloud  = "cloud"
	allureServer = "server"
)

// Columns of the files XTM writes for allure-code. The first is also in newer
// allure-code files; the second tells a file XTM wrote from one of the scripts.
const (
	allureColNodeID  = "Automated test"
	allureColChanged = "Changed in XTM"
)

// allureSnapshot is a Test as an allure-code file describes it.
type allureSnapshot struct {
	Summary      string       `json:"summary"`
	Description  string       `json:"description"`
	Priority     string       `json:"priority"`
	TestType     string       `json:"testType"`
	Folder       string       `json:"folder"`
	Labels       []string     `json:"labels"`
	Requirements []string     `json:"requirements"`
	Steps        []importStep `json:"steps"`
}

// allureRecord is one row of allure_import.
type allureRecord struct {
	nodeID, layout, importedAt string
	snapshot                   allureSnapshot
}

// sqlExecer is the part of *sql.DB and *sql.Tx that writing a record needs.
type sqlExecer interface {
	Exec(query string, args ...any) (sql.Result, error)
}

// allureLayout returns the layout of an allure-code file, or "" for any other
// file. Only the Cloud layout has a test type column.
func allureLayout(header []string) string {
	for _, name := range allureColumns {
		if headerColumn(header, name) < 0 {
			return ""
		}
	}
	if headerColumn(header, "Test type") >= 0 {
		return allureCloud
	}
	return allureServer
}

func snapshotOfRow(row importRow) allureSnapshot {
	return allureSnapshot{
		Summary: row.Summary, Description: row.Description, Priority: row.Priority, TestType: row.ExecType,
		Folder: row.Folder, Labels: splitKeys(row.Labels), Requirements: row.Requirements, Steps: row.Steps,
	}
}

func snapshotOfTest(t TestCase, requirements []string, steps []Step) allureSnapshot {
	s := allureSnapshot{
		Summary: t.Summary, Description: t.Description, Priority: t.Priority, TestType: t.ExecType,
		Folder: t.FolderID, Labels: t.Labels, Requirements: requirements,
	}
	for _, st := range steps {
		s.Steps = append(s.Steps, importStep{Action: st.Action, Data: st.Data, Expected: st.Expected})
	}
	return s
}

// filledFrom completes a row's snapshot with what the Test already has: an
// import leaves a field alone when its cell is empty, and only adds links.
func (s allureSnapshot) filledFrom(cur allureSnapshot) allureSnapshot {
	for _, f := range []struct {
		to   *string
		from string
	}{
		{&s.Summary, cur.Summary}, {&s.Description, cur.Description}, {&s.Priority, cur.Priority},
		{&s.TestType, cur.TestType}, {&s.Folder, cur.Folder},
	} {
		if *f.to == "" {
			*f.to = f.from
		}
	}
	if len(s.Labels) == 0 {
		s.Labels = cur.Labels
	}
	if len(s.Steps) == 0 {
		s.Steps = cur.Steps
	}
	s.Requirements = uniqueSorted(append(slices.Clone(cur.Requirements), s.Requirements...))
	return s
}

// changedSince names what differs from the snapshot taken at import, by the
// file's column names, with the three step columns as "Steps". A priority or
// test type the file did not give is Jira's default, not a change.
func (s allureSnapshot) changedSince(base allureSnapshot) []string {
	out := []string{}
	add := func(name string, changed bool) {
		if changed {
			out = append(out, name)
		}
	}
	add("Test type", base.TestType != "" && !strings.EqualFold(s.TestType, base.TestType))
	add("Summary", sheetText(s.Summary) != sheetText(base.Summary))
	add("Priority", base.Priority != "" && s.Priority != base.Priority)
	add("Steps", !slices.EqualFunc(s.Steps, base.Steps, func(a, b importStep) bool {
		return sheetText(a.Action) == sheetText(b.Action) && sheetText(a.Data) == sheetText(b.Data) &&
			sheetText(a.Expected) == sheetText(b.Expected)
	}))
	add("Description", sheetText(s.Description) != sheetText(base.Description))
	add("Labels", !slices.Equal(uniqueSorted(s.Labels), uniqueSorted(base.Labels)))
	add("Test Repo", strings.Trim(s.Folder, "/") != strings.Trim(base.Folder, "/"))
	add("Requirement", !slices.Equal(uniqueSorted(s.Requirements), uniqueSorted(base.Requirements)))
	return out
}

// sheetText is a text as it reads back from an import file: Jira returns
// Windows line ends, which a CSV reader drops, and cells are trimmed.
func sheetText(s string) string {
	return strings.TrimSpace(strings.ReplaceAll(s, "\r\n", "\n"))
}

// putAllureRecord links a Test to its pytest test. keepSnapshot leaves the
// snapshot of an earlier import in place: the Test did not take the file's
// content, so what changed in XTM is still measured from that import.
func putAllureRecord(db sqlExecer, profileID, key, nodeID, layout string, s allureSnapshot, keepSnapshot bool) error {
	data, err := json.Marshal(s)
	if err != nil {
		return fmt.Errorf("encode snapshot of %s: %w", key, err)
	}
	update := `node_id = excluded.node_id, layout = excluded.layout, snapshot = excluded.snapshot, imported_at = excluded.imported_at`
	if keepSnapshot {
		update = `node_id = CASE WHEN excluded.node_id = '' THEN node_id ELSE excluded.node_id END`
	}
	if _, err := db.Exec(
		`INSERT INTO allure_import (profile_id, test_key, node_id, layout, snapshot, imported_at)
		 VALUES (?, ?, ?, ?, ?, ?)
		 ON CONFLICT(profile_id, test_key) DO UPDATE SET `+update,
		profileID, key, nodeID, layout, string(data), time.Now().UTC().Format(time.RFC3339),
	); err != nil {
		return fmt.Errorf("record import of %s: %w", key, err)
	}
	return nil
}

// recordExisting records the rows an import matched to Tests already here. It
// reads only the cache: an import that skips a Test must not need Jira for it.
func (r *Repository) recordExisting(profileID, layout string, rows []importRow, keepSnapshot bool) error {
	for _, row := range rows {
		cur, err := r.allureState(profileID, row.Key, r.ListTestSteps)
		if err != nil {
			return err
		}
		if err := putAllureRecord(r.db, profileID, row.Key, row.NodeID, layout,
			snapshotOfRow(row).filledFrom(cur), keepSnapshot); err != nil {
			return err
		}
	}
	return nil
}

// allureState is a Test as it is now, local edits included.
func (r *Repository) allureState(profileID, key string, steps StepSource) (allureSnapshot, error) {
	t, err := r.GetTest(profileID, key)
	if err != nil {
		return allureSnapshot{}, fmt.Errorf("read %s: %w", key, err)
	}
	reqs, err := r.testRequirementKeys(profileID, key)
	if err != nil {
		return allureSnapshot{}, err
	}
	ss, err := steps(profileID, key)
	if err != nil {
		return allureSnapshot{}, fmt.Errorf("steps of %s: %w", key, err)
	}
	return snapshotOfTest(t, reqs, ss), nil
}

// allureRecordOf returns a Test's record; ok is false when the Test did not
// come from allure-code.
func (r *Repository) allureRecordOf(profileID, key string) (rec allureRecord, ok bool, err error) {
	var data string
	err = r.db.QueryRow(
		`SELECT node_id, layout, snapshot, imported_at FROM allure_import WHERE profile_id = ? AND test_key = ?`,
		profileID, key).Scan(&rec.nodeID, &rec.layout, &data, &rec.importedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return rec, false, nil
	}
	if err != nil {
		return rec, false, fmt.Errorf("read import of %s: %w", key, err)
	}
	if err := json.Unmarshal([]byte(data), &rec.snapshot); err != nil {
		return rec, false, fmt.Errorf("decode snapshot of %s: %w", key, err)
	}
	return rec, true, nil
}
