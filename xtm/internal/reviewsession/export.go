package reviewsession

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/xuri/excelize/v2"
)

var summaryHeader = []string{"Title", "State", "Facilitator", "Participants", "Target plan",
	"Created", "Closed", "Tests", "Approved", "Rework", "Deferred", "Undecided"}

var itemHeader = []string{"Key", "Summary", "Status when scoped", "Decision", "Target status",
	"Labels", "Fix versions", "Remarks", "Decided", "Journalled", "Not journalled because"}

// Export writes the sessions to a workbook: a "Sessions" summary sheet with
// one row per session and its decision counts, then one sheet per session
// listing its items.
func (s *Service) Export(profileID string, ids []string) ([]byte, error) {
	f := excelize.NewFile()
	defer func() { _ = f.Close() }()
	if err := f.SetSheetName(f.GetSheetName(0), "Sessions"); err != nil {
		return nil, err
	}
	bold, err := f.NewStyle(&excelize.Style{Font: &excelize.Font{Bold: true}})
	if err != nil {
		return nil, err
	}
	if err := writeRow(f, "Sessions", 1, summaryHeader, bold); err != nil {
		return nil, err
	}
	for n, id := range ids {
		sess, err := s.Get(profileID, id)
		if err != nil {
			return nil, err
		}
		counts := map[string]int{}
		for _, it := range sess.Items {
			counts[it.Decision]++
		}
		if err := writeRow(f, "Sessions", n+2, []string{sess.Title, sess.State, sess.Facilitator,
			sess.Participants, sess.TargetPlan, sess.CreatedAt, sess.ClosedAt,
			strconv.Itoa(len(sess.Items)), strconv.Itoa(counts[DecisionApprove]),
			strconv.Itoa(counts[DecisionRework]), strconv.Itoa(counts[DecisionDefer]),
			strconv.Itoa(counts[""])}, 0); err != nil {
			return nil, err
		}

		sheet := sheetName(n+1, sess.Title)
		if _, err := f.NewSheet(sheet); err != nil {
			return nil, fmt.Errorf("add sheet for %s: %w", sess.Title, err)
		}
		if err := writeRow(f, sheet, 1, itemHeader, bold); err != nil {
			return nil, err
		}
		for i, it := range sess.Items {
			if err := writeRow(f, sheet, i+2, []string{it.TestKey, it.Summary, it.Status, it.Decision,
				it.TargetStatus, strings.Join(it.Labels, ", "), strings.Join(it.FixVersions, ", "),
				it.Remarks, it.DecidedAt, it.AppliedAt, it.ApplyError}, 0); err != nil {
				return nil, err
			}
		}
	}
	buf, err := f.WriteToBuffer()
	if err != nil {
		return nil, fmt.Errorf("write review workbook: %w", err)
	}
	return buf.Bytes(), nil
}

func writeRow(f *excelize.File, sheet string, row int, values []string, style int) error {
	cell, _ := excelize.CoordinatesToCellName(1, row)
	cells := make([]any, len(values))
	for i, v := range values {
		cells[i] = v
	}
	if err := f.SetSheetRow(sheet, cell, &cells); err != nil {
		return fmt.Errorf("write %s row %d: %w", sheet, row, err)
	}
	if style == 0 {
		return nil
	}
	last, _ := excelize.CoordinatesToCellName(len(values), row)
	return f.SetCellStyle(sheet, cell, last, style)
}

// sheetName makes a sheet name from a session's position and title. The
// position keeps names unique; Excel allows 31 characters and none of []:*?/\.
func sheetName(n int, title string) string {
	clean := strings.Map(func(r rune) rune {
		if strings.ContainsRune(`[]:*?/\`, r) {
			return ' '
		}
		return r
	}, title)
	name := []rune(strings.Join(strings.Fields(fmt.Sprintf("%d %s", n, clean)), " "))
	if len(name) > 31 {
		name = name[:31]
	}
	return strings.TrimSpace(string(name))
}
