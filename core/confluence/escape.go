package confluence

import (
	"html"
	"strings"
)

// Escape makes text safe inside a storage-format body: it escapes markup and
// drops the control characters XML 1.0 cannot hold, which text pasted from
// elsewhere sometimes carries. Confluence refuses a body containing one.
func Escape(s string) string {
	return html.EscapeString(strings.Map(func(r rune) rune {
		if r < 0x20 && r != '\t' && r != '\n' && r != '\r' {
			return -1
		}
		return r
	}, s))
}
