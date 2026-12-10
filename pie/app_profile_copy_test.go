package main

import (
	"testing"
	"time"

	"agile-suite/core/profile"
	"agile-suite/pie/internal/query"
	"agile-suite/pie/internal/saved"
)

func TestCreateProfileCopyBringsQueriesAndFieldsButNotRuns(t *testing.T) {
	a, creds := profileApp(t)
	src, err := a.CreateProfile("Platform", "https://jira.example.com", "jira-pat")
	if err != nil {
		t.Fatal(err)
	}
	q, err := a.SaveQuery(src.ID, "Open bugs", "type = Bug")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := a.queries.Record(src.ID, q.ID, q.JQL, query.Result{}, time.Now()); err != nil {
		t.Fatal(err)
	}
	if err := a.queries.SetKeepOffline(src.ID, q.ID, true); err != nil {
		t.Fatal(err)
	}
	if err := a.queries.SetFields(src.ID, saved.Fields{ProductBase: "Product base", ClientImpact: "Impact"}); err != nil {
		t.Fatal(err)
	}
	if err := a.profiles.SetConfluenceConfig(src.ID, profile.ConfluenceConfig{BaseURL: "https://wiki.example.com", SpaceKey: "REL"}); err != nil {
		t.Fatal(err)
	}

	got, err := a.CreateProfileCopy("Platform 2", "https://jira.example.com/", "", src.ID, false)
	if err != nil {
		t.Fatal(err)
	}
	if creds[got.ID] != "jira-pat" {
		t.Errorf("token = %q, want the source's", creds[got.ID])
	}
	qs, err := a.ListQueries(got.ID)
	if err != nil || len(qs) != 1 || qs[0].Name != "Open bugs" || qs[0].JQL != "type = Bug" || qs[0].RunAt != "" || !qs[0].KeepOffline {
		t.Errorf("queries = %+v, %v", qs, err)
	}
	if f, _ := a.Fields(got.ID); f.ProductBase != "Product base" || f.ClientImpact != "Impact" {
		t.Errorf("fields = %+v", f)
	}
	if cc, _ := a.profiles.ConfluenceConfig(got.ID); cc.SpaceKey != "REL" {
		t.Errorf("Confluence = %+v", cc)
	}
}

func TestPieCopyOnAnotherHostNeedsItsOwnToken(t *testing.T) {
	a, creds := profileApp(t)
	src, err := a.CreateProfile("Platform", "https://jira.example.com", "jira-pat")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := a.CreateProfileCopy("Other", "https://jira.other.com", "", src.ID, false); err == nil {
		t.Fatal("a copy on another Jira host reused the source token")
	}
	if all, _ := a.ListProfiles(); len(all) != 1 {
		t.Errorf("a refused copy left %d profiles, want 1", len(all))
	}
	got, err := a.CreateProfileCopy("Other", "https://jira.other.com", "other-pat", src.ID, false)
	if err != nil {
		t.Fatal(err)
	}
	if creds[got.ID] != "other-pat" {
		t.Errorf("token = %q, want the typed one", creds[got.ID])
	}
}
