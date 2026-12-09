// Fitting a section's table onto slides: each row is measured from the text
// it wraps to, and a slide takes rows until the next would pass the bottom of
// the box the layout leaves for the table.
package reportout

import (
	"strings"
	"unicode/utf8"
)

// The arithmetic behind a cell's height, in EMU (12700 to the point).
// PowerPoint does not report how text wraps, so this is an estimate: a
// glyph is taken as half the font size wide, which over-counts lines for
// narrow text and keeps a table from running off the slide rather than
// leaving a gap under it. cellPadX is the default left and right inset a
// table cell keeps; cellPadY is the top and bottom inset tableRow sets.
const (
	emuPerPoint = 12700
	lineHeight  = cellSize * emuPerPoint * 12 / 1000 // 1.2 lines per point of font
	glyphWidth  = cellSize * emuPerPoint / 200       // half the font size
	cellPadX    = 2 * 91440
	cellPadY    = 2 * 45720
)

const ellipsis = "…"

// charsPerLine is how many characters fit across one line of a column.
func charsPerLine(colWidth int) int {
	if n := (colWidth - cellPadX) / glyphWidth; n > 1 {
		return n
	}
	return 1
}

// wrappedLines is the number of lines text takes in a cell perLine
// characters wide, breaking at spaces the way PowerPoint does and through a
// word longer than the line.
func wrappedLines(text string, perLine int) int {
	lines := 0
	for _, para := range strings.Split(text, "\n") {
		used := 0
		lines++
		for _, w := range strings.Fields(para) {
			n := utf8.RuneCountInString(w)
			switch {
			case used == 0:
			case used+1+n <= perLine:
				used += 1 + n
				continue
			default:
				lines++
			}
			lines += (n - 1) / perLine
			used = (n-1)%perLine + 1
		}
	}
	return lines
}

// measureRow is the height a row of cells takes in a table of colWidth wide
// columns: its tallest cell.
func measureRow(cells []string, colWidth int) int {
	most := 1
	for _, c := range cells {
		if n := wrappedLines(c, charsPerLine(colWidth)); n > most {
			most = n
		}
	}
	return most*lineHeight + cellPadY
}

// cutRow shortens every cell of a row that would be taller than room, ending
// each cut cell with an ellipsis so it does not read as complete.
func cutRow(cells []string, colWidth, room int) []string {
	perLine := charsPerLine(colWidth)
	maxLines := (room - cellPadY) / lineHeight
	if maxLines < 1 {
		maxLines = 1
	}
	out := make([]string, len(cells))
	for i, c := range cells {
		r := []rune(c)
		// Drop a line's worth at a time; a word wrapped onto a new line can
		// leave a cut that still needs one more line than the budget.
		for keep := len(r); wrappedLines(c, perLine) > maxLines; keep -= perLine {
			if keep > maxLines*perLine-1 {
				keep = maxLines*perLine - 1
			}
			if keep < 0 {
				keep = 0
			}
			c = strings.TrimRight(string(r[:keep]), " \n") + ellipsis
		}
		out[i] = c
	}
	return out
}

// fitRows splits a table's rows into pages, each one under the column row
// and no taller than the table's box. A row taller than the box on its own
// gets a page to itself, cut to fit.
func fitRows(t Table) [][][]string {
	if len(t.Columns) == 0 {
		return [][][]string{nil}
	}
	colWidth := tableWidth / len(t.Columns)
	room := tableBottom - tableTop - measureRow(t.Columns, colWidth)
	pages := [][][]string{nil}
	used := 0
	for _, r := range t.Rows {
		h := measureRow(r, colWidth)
		if h > room {
			r, h = cutRow(r, colWidth, room), room
		}
		last := len(pages) - 1
		if used+h > room && len(pages[last]) > 0 {
			pages = append(pages, nil)
			last, used = last+1, 0
		}
		pages[last] = append(pages[last], r)
		used += h
	}
	return pages
}
