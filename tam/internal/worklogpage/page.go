package worklogpage

import (
	"encoding/json"
	"errors"
	"html"
	"strings"

	"agile-suite/core/confluence"
	"agile-suite/tam/internal/backend"
)

// Entry is one worklog as the page keeps it. Started is the DayLayout-style
// timestamp Jira would take, so a read back needs no conversion.
type Entry struct {
	ID        string `json:"id"`
	Key       string `json:"key"`
	Summary   string `json:"summary,omitempty"`
	Started   string `json:"started"`
	TimeSpent string `json:"timeSpent"`
	Seconds   int    `json:"seconds"`
	Comment   string `json:"comment"`
}

// The block the entries sit in. TAM reads the text between the two tags, so a
// page with no such block was not written by TAM and is never overwritten.
const (
	blockOpen  = "<pre>"
	blockClose = "</pre>"
	pageNote   = "<p>Worklogs TAM keeps for this year. TAM writes the table and reads the block below; change entries in TAM, not here.</p>"
)

// encode writes the entries as a storage body: a note, a table for people to
// read, then the JSON in one block for TAM to read back. Both come from the
// same entries. The JSON is HTML-escaped so a comment cannot close the block.
func encode(entries []Entry) (string, error) {
	raw, err := json.Marshal(entries)
	if err != nil {
		return "", err
	}
	return pageNote + table(entries) + blockOpen + confluence.Escape(string(raw)) + blockClose, nil
}

// table is the readable part of the page: one row per entry, escaped, with
// the day the entry was logged on.
func table(entries []Entry) string {
	var b strings.Builder
	b.WriteString("<table><tbody><tr><th>Date</th><th>Issue</th><th>Summary</th><th>Time</th><th>Comment</th></tr>")
	for _, e := range entries {
		b.WriteString("<tr>")
		for _, cell := range []string{backend.WorklogDay(e.Started), e.Key, e.Summary, e.TimeSpent, e.Comment} {
			b.WriteString("<td>" + confluence.Escape(cell) + "</td>")
		}
		b.WriteString("</tr>")
	}
	b.WriteString("</tbody></table>")
	return b.String()
}

// Parse reads the entries a body holds. A body with no worklog block is an
// error, not an empty page: the caller must not write over content it did not
// put there.
func Parse(body string) ([]Entry, error) {
	start := strings.Index(body, blockOpen)
	if start < 0 {
		return nil, errors.New("the page has no worklog block, so TAM will not write to it")
	}
	start += len(blockOpen)
	end := strings.Index(body[start:], blockClose)
	if end < 0 {
		return nil, errors.New("the worklog block on the page is not closed")
	}
	var entries []Entry
	if err := json.Unmarshal([]byte(html.UnescapeString(body[start:start+end])), &entries); err != nil {
		return nil, errors.New("the worklog block on the page could not be read: " + err.Error())
	}
	// A carry used to write again, as "jira-<id>", each entry it had read from
	// the page. Such a copy is dropped here, so nothing counts it and the next
	// write leaves it off the page.
	ids := map[string]bool{}
	for _, e := range entries {
		ids[e.ID] = true
	}
	kept := entries[:0]
	for _, e := range entries {
		if rest, ok := strings.CutPrefix(e.ID, carriedPrefix); ok && ids[rest] {
			continue
		}
		kept = append(kept, e)
	}
	return kept, nil
}
