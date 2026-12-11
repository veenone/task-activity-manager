package worklogpage

import (
	"encoding/json"
	"errors"
	"html"
	"strings"

	"agile-suite/core/confluence"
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
	pageNote   = "<p>Worklogs TAM keeps for this year. TAM reads the block below; change it in TAM, not here.</p>"
)

// encode writes the entries as a storage body: a note, then the JSON in one
// block. The JSON is HTML-escaped so a comment cannot close the block.
func encode(entries []Entry) (string, error) {
	raw, err := json.Marshal(entries)
	if err != nil {
		return "", err
	}
	return pageNote + blockOpen + confluence.Escape(string(raw)) + blockClose, nil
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
	return entries, nil
}
