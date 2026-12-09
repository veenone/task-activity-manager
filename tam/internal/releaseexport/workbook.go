package releaseexport

import (
	"fmt"
	"strings"
	"unicode/utf16"

	"github.com/xuri/excelize/v2"
)

type Release struct {
	Name   string  `json:"name"`
	State  string  `json:"state"`
	Groups []Group `json:"groups"`
}

type Group struct {
	Status string  `json:"status"`
	Issues []Issue `json:"issues"`
}

type Issue struct {
	Key     string `json:"key"`
	Summary string `json:"summary"`
}

const sheet = "Release contents"

type rowKind uint8

const (
	headingRow rowKind = iota
	releaseRow
	statusRow
	issueRow
)

// Workbook writes the same release blocks the chart shows, with the detail
// rows nested beneath their release and status headers.
func Workbook(releases []Release) ([]byte, error) {
	if len(releases) == 0 {
		return nil, fmt.Errorf("no releases to export")
	}
	f := excelize.NewFile()
	defer f.Close()
	if err := f.SetSheetName("Sheet1", sheet); err != nil {
		return nil, err
	}
	summaryBelow := false
	if err := f.SetSheetProps(sheet, &excelize.SheetPropsOptions{OutlineSummaryBelow: &summaryBelow}); err != nil {
		return nil, err
	}
	for column, width := range map[string]float64{"A": 30, "B": 78, "C": 14} {
		if err := f.SetColWidth(sheet, column, column, width); err != nil {
			return nil, err
		}
	}
	styles, err := workbookStyles(f)
	if err != nil {
		return nil, err
	}
	row := 1
	write := func(kind rowKind, label, detail string, count any) error {
		if len(utf16.Encode([]rune(label))) > excelize.TotalCellChars || len(utf16.Encode([]rune(detail))) > excelize.TotalCellChars {
			return fmt.Errorf("release export text is too long for Excel at row %d", row)
		}
		start, end := fmt.Sprintf("A%d", row), fmt.Sprintf("C%d", row)
		values := []any{label, detail, count}
		if err := f.SetSheetRow(sheet, start, &values); err != nil {
			return err
		}
		if err := f.SetCellStyle(sheet, start, end, styles[kind].row); err != nil {
			return err
		}
		if kind >= statusRow {
			if err := f.SetCellStyle(sheet, start, start, styles[kind].label); err != nil {
				return err
			}
			if err := f.SetRowOutlineLevel(sheet, row, uint8(kind-releaseRow)); err != nil {
				return err
			}
		}
		row++
		return nil
	}
	if err := write(headingRow, "Release / Jira status / Issue", "Date or state / Issue summary", "Issue count"); err != nil {
		return nil, err
	}
	for _, release := range releases {
		if strings.TrimSpace(release.Name) == "" || strings.TrimSpace(release.State) == "" {
			return nil, fmt.Errorf("release name and state are required")
		}
		total := 0
		for _, group := range release.Groups {
			total += len(group.Issues)
		}
		if err := write(releaseRow, release.Name, release.State, total); err != nil {
			return nil, err
		}
		for _, group := range release.Groups {
			if strings.TrimSpace(group.Status) == "" || len(group.Issues) == 0 {
				return nil, fmt.Errorf("release %q has an invalid status group", release.Name)
			}
			if err := write(statusRow, group.Status, "", len(group.Issues)); err != nil {
				return nil, err
			}
			for _, issue := range group.Issues {
				if strings.TrimSpace(issue.Key) == "" {
					return nil, fmt.Errorf("release %q contains an issue without a key", release.Name)
				}
				if err := write(issueRow, issue.Key, issue.Summary, nil); err != nil {
					return nil, err
				}
			}
		}
		row++
	}
	if err := f.SetPanes(sheet, &excelize.Panes{Freeze: true, YSplit: 1, TopLeftCell: "A2", ActivePane: "bottomLeft"}); err != nil {
		return nil, err
	}
	data, err := f.WriteToBuffer()
	if err != nil {
		return nil, err
	}
	return data.Bytes(), nil
}

type rowStyle struct{ row, label int }

func workbookStyles(f *excelize.File) ([]rowStyle, error) {
	// Navy and the two light fills mirror the hierarchy in the light chart.
	fills := []string{"1B2636", "E8EEF9", "F2F5FA", ""}
	colors := []string{"FFFFFF", "1B2636", "283B54", "1B2636"}
	ids := make([]rowStyle, len(fills))
	for kind, fill := range fills {
		style := excelize.Style{
			Font:      &excelize.Font{Family: "Calibri", Size: 11, Bold: rowKind(kind) != issueRow, Color: colors[kind]},
			Alignment: &excelize.Alignment{Vertical: "center", WrapText: true},
		}
		if fill != "" {
			style.Fill = excelize.Fill{Type: "pattern", Pattern: 1, Color: []string{fill}}
		}
		id, err := f.NewStyle(&style)
		if err != nil {
			return nil, err
		}
		ids[kind].row = id
		if rowKind(kind) >= statusRow {
			style.Alignment.Horizontal = "left"
			style.Alignment.Indent = kind - int(releaseRow)
			label, err := f.NewStyle(&style)
			if err != nil {
				return nil, err
			}
			ids[kind].label = label
		}
	}
	return ids, nil
}
