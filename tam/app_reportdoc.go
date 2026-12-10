package main

import (
	"fmt"
	"log"

	"agile-suite/core/profile"
	"agile-suite/tam/internal/reportout"
)

// The generic report outputs (#702). A view builds a reportout.Document and
// hands it to these three bindings; the sprint report's own bindings are the
// same code with a sprint's page to hang under. Nothing here words a
// document or reaches Jira.

// reportKinds names each kind of document in the save dialog and its file. A
// kind that is not here is refused before the dialog opens, so the string the
// frontend sends is never part of a file name.
var reportKinds = map[string]exportKind{
	"sprint-report":    sprintReportExport,
	"releases":         {dialogTitle: "Save the releases", filePrefix: "tam-releases"},
	"sprints":          {dialogTitle: "Save the sprints", filePrefix: "tam-sprints"},
	"release-timeline": {dialogTitle: "Save the release timeline", filePrefix: "tam-release-timeline"},
}

func kindOf(kind string) (exportKind, error) {
	k, ok := reportKinds[kind]
	if !ok {
		return exportKind{}, fmt.Errorf("%q is not a report this can export", kind)
	}
	return k, nil
}

// ExportReportXLSX writes any view's document as a spreadsheet where the user
// says. It answers with the path, or "" when the dialog was cancelled.
func (a *App) ExportReportXLSX(kind string, doc reportout.Document) (string, error) {
	k, err := kindOf(kind)
	if err != nil {
		return "", err
	}
	data, err := reportout.XLSX(doc)
	if err != nil {
		return "", err
	}
	return a.writeExport(k, doc.Title, "xlsx", data)
}

// ExportReportPPTX writes any view's document as a deck. A long table is
// split across slides by reportout.
func (a *App) ExportReportPPTX(kind string, doc reportout.Document) (string, error) {
	k, err := kindOf(kind)
	if err != nil {
		return "", err
	}
	data, err := reportout.PPTX(doc)
	if err != nil {
		return "", err
	}
	return a.writeExport(k, doc.Title, "pptx", data)
}

// PublishReportDocument writes any view's document to a Confluence page under
// the profile's reports root, or the rituals root when it has none.
func (a *App) PublishReportDocument(profileID string, doc reportout.Document) (reportout.Published, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return reportout.Published{}, err
	}
	if err := doc.Check(); err != nil {
		return reportout.Published{}, err
	}
	return a.publishDocument(p, doc, "a report document", func(cfg profile.ConfluenceConfig) string { return cfg.RootPageID })
}

// publishDocument is the write both publish bindings share. what names the
// document in the log; parentFor is the page it hangs under when the profile
// sets no reports root, as reportDestination decides.
//
// It is a write, so it takes the profile's lock under "report" and happens
// only when the user asks.
func (a *App) publishDocument(p profile.Profile, doc reportout.Document, what string, parentFor func(profile.ConfluenceConfig) string) (reportout.Published, error) {
	cfg, pages, err := a.confluencePages(p)
	if err != nil {
		return reportout.Published{}, err
	}
	if err := a.acquire(p.ID, "report"); err != nil {
		return reportout.Published{}, err
	}
	defer a.release(p.ID)

	space, parent := reportDestination(cfg, parentFor(cfg))
	published, err := reportout.Publish(a.ctx, pages, space, parent, doc)
	if err != nil {
		log.Printf("tam: publishing %s for %s failed: %v", what, p.Name, err)
		return reportout.Published{}, err
	}
	log.Printf("tam: %s for %s published to page %s (%s)", what, p.Name, published.PageID, published.Title)
	if published.Warning != "" {
		// The page was written, so this is not the error return. It is logged
		// as well as answered because a chart Confluence refused is the kind
		// of thing a user reports a week later.
		log.Printf("tam: the report page %s is missing a chart: %s", published.PageID, published.Warning)
	}
	return published, nil
}
