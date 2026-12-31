package testrepo

import (
	"fmt"
	"regexp"
	"slices"
	"strings"
)

// The allure-code VS Code extension writes pytest tests as a CSV for Xray's
// Test Case Importer (#786). normalizeAllureSheet turns that layout into the
// one the import reads, and matchExisting finds the Tests a file was imported
// into before, so importing it again does not create them twice.

// Existing choices of ImportMapping.
const (
	existingUpdate = "update"
	existingSkip   = "skip"
)

// allureColumns are the headers that together identify an allure-code file.
var allureColumns = []string{"Issue Id", "Issue key", "Summary", "Action", "Result", "Test Repo"}

// nodeIDLine is the line of the description naming the pytest test.
var nodeIDLine = regexp.MustCompile(`(?m)^Automated test: (\S.*?)\s*$`)

var issueKey = regexp.MustCompile(`^[A-Z][A-Z0-9_]+-\d+$`)

// normalizeAllureSheet rewrites an allure-code file so each field is one
// column: the Server / Data Center layout repeats a column per value and the
// Cloud layout separates values with ";", where XTM separates labels with
// spaces. Folders become repository paths. Other files are returned as is.
func normalizeAllureSheet(records [][]string) [][]string {
	if len(records) == 0 {
		return records
	}
	header := records[0]
	if allureLayout(header) == "" {
		return records
	}
	names := []string{}
	target := make([]int, len(header))
	for i, h := range header {
		target[i] = slices.Index(names, h)
		if target[i] < 0 {
			target[i] = len(names)
			names = append(names, h)
		}
	}
	out := [][]string{names}
	for _, row := range records[1:] {
		cells := make([]string, len(names))
		for i, v := range row[:min(len(row), len(header))] {
			switch header[i] {
			case "Labels", "Requirement":
				v = strings.Join(splitKeys(cells[target[i]]+" "+v), " ")
			case "Test Repo":
				if v != "" {
					v = "/" + strings.Trim(v, "/")
				}
			}
			cells[target[i]] = v
		}
		out = append(out, cells)
	}
	return out
}

// splitKeys splits a cell of issue keys or labels, which hold no spaces.
func splitKeys(s string) []string {
	return strings.FieldsFunc(s, func(r rune) bool { return strings.ContainsRune(" ,;\t\r\n", r) })
}

// dropBadRequirements leaves out the rows whose requirement cell holds
// anything but issue keys, since Jira would refuse the link at commit.
func dropBadRequirements(rows []importRow) (kept []importRow, errs []ImportError) {
	for _, row := range rows {
		bad := slices.IndexFunc(row.Requirements, func(k string) bool { return !issueKey.MatchString(k) })
		if bad >= 0 {
			errs = append(errs, ImportError{Row: row.Row, Message: fmt.Sprintf("%q is not a requirement key", row.Requirements[bad])})
			continue
		}
		kept = append(kept, row)
	}
	return kept, errs
}

func nodeIDOf(description string) string {
	if m := nodeIDLine.FindStringSubmatch(description); m != nil {
		return m[1]
	}
	return ""
}

func summaryID(s string) string { return strings.ToLower(strings.TrimSpace(s)) }

// matchExisting looks up the Test each row without a key was imported into, or
// that has the same summary, uncommitted Tests included. The pytest node ID
// decides first, because a summary can be edited in XTM: the one recorded at
// import, else the one in the description.
// Depending on existing, a matched row gets that Test's key or is returned in
// skips. A row matching several Tests is an error: only the user can tell
// which one it is.
func (r *Repository) matchExisting(profileID string, rows []importRow, existing string) (kept, skips []importRow, errs []ImportError, err error) {
	switch existing {
	case "":
		return rows, nil, nil, nil
	case existingUpdate, existingSkip:
	default:
		return nil, nil, nil, fmt.Errorf("unknown choice for existing tests: %q", existing)
	}

	inFile := map[string]bool{}
	for _, row := range rows {
		inFile[row.NodeID] = true
	}
	delete(inFile, "")

	byRecord, byNodeID, bySummary := map[string][]string{}, map[string][]string{}, map[string][]string{}
	found, err := r.db.Query(
		`SELECT t.jira_key, t.summary, t.description, COALESCE(a.node_id, '')
		 FROM test_case t LEFT JOIN allure_import a ON a.profile_id = t.profile_id AND a.test_key = t.jira_key
		 WHERE t.profile_id = ? ORDER BY t.jira_key`, profileID)
	if err != nil {
		return nil, nil, nil, fmt.Errorf("read tests to match: %w", err)
	}
	defer found.Close()
	for found.Next() {
		var key, summary, description, recorded string
		if err := found.Scan(&key, &summary, &description, &recorded); err != nil {
			return nil, nil, nil, err
		}
		if inFile[recorded] {
			byRecord[recorded] = append(byRecord[recorded], key)
			continue
		}
		id := nodeIDOf(description)
		if inFile[id] {
			// Another row of the file is this Test, whatever its summary.
			byNodeID[id] = append(byNodeID[id], key)
			continue
		}
		bySummary[summaryID(summary)] = append(bySummary[summaryID(summary)], key)
	}
	if err := found.Err(); err != nil {
		return nil, nil, nil, err
	}

	for _, row := range rows {
		if row.Key != "" {
			kept = append(kept, row)
			continue
		}
		keys := byRecord[row.NodeID]
		if len(keys) == 0 {
			keys = byNodeID[row.NodeID]
		}
		if len(keys) == 0 {
			keys = bySummary[summaryID(row.Summary)]
		}
		switch {
		case len(keys) == 0:
			kept = append(kept, row)
		case len(keys) > 1:
			errs = append(errs, ImportError{Row: row.Row, Message: fmt.Sprintf(
				"%q matches several tests: %s. Put the right key in the file to update that test", row.Summary, strings.Join(keys, ", "))})
		default:
			row.Key, row.Matched = keys[0], true
			if existing == existingSkip {
				skips = append(skips, row)
			} else {
				kept = append(kept, row)
			}
		}
	}
	return kept, skips, errs, nil
}
