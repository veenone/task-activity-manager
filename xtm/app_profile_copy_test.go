package main

import (
	"testing"

	"agile-suite/core/profile"
)

// xtmCopySource is an Xray profile with a saved view, cross-project sources
// and a bug tracker connection, each with its token.
func xtmCopySource(t *testing.T, a *App) profile.Profile {
	t.Helper()
	p, err := a.CreateProfile("Platform", "https://jira.example.com", "PLAT", "labels = a", "Defect", "dedicated", "BUGS", "jira-pat", "PEM", true, "xray")
	if err != nil {
		t.Fatal(err)
	}
	if err := a.SetProfileCrossProjectSources(p.ID, "LIB"); err != nil {
		t.Fatal(err)
	}
	if _, err := a.repo.CreateSavedView(p.ID, "Smoke", `{"labels":["smoke"]}`); err != nil {
		t.Fatal(err)
	}
	if _, err := a.SaveBugConnection(p.ID, "https://bugs.example.com", "BUG", "Defect", "bug-pat", "", false, false); err != nil {
		t.Fatal(err)
	}
	return p
}

func TestCreateProfileCopyBringsSavedViewsAndTheBugTracker(t *testing.T) {
	a := newTestApp(t)
	src := xtmCopySource(t, a)

	got, err := a.CreateProfileCopy("Platform 2", "https://jira.example.com", "PLAT2", "", "Defect", "dedicated", "BUGS", "", "PEM", true, "xray", src.ID, false)
	if err != nil {
		t.Fatal(err)
	}
	if got.CrossProjectSources != "LIB" || !got.AllowUntrustedTLS || got.CACert != "PEM" {
		t.Errorf("copy = %+v", got)
	}
	creds := a.creds.(*memCredentialStore)
	if creds.data[got.ID] != "jira-pat" {
		t.Errorf("token = %q, want the source's", creds.data[got.ID])
	}
	views, err := a.repo.ListSavedViews(got.ID)
	if err != nil || len(views) != 1 || views[0].Name != "Smoke" || views[0].Query != `{"labels":["smoke"]}` {
		t.Errorf("saved views = %+v, %v", views, err)
	}
	bug, err := a.GetBugConnection(got.ID)
	if err != nil || bug.URL != "https://bugs.example.com" || bug.ProjectKey != "BUG" || bug.BugIssueType != "Defect" {
		t.Fatalf("bug connection = %+v, %v", bug, err)
	}
	srcBug, _ := a.GetBugConnection(src.ID)
	if bug.ID == srcBug.ID || creds.data[bug.ID] != "bug-pat" {
		t.Errorf("bug connection %s shares the source's or lacks its token (%q)", bug.ID, creds.data[bug.ID])
	}
}

func TestCreateProfileCopyOnAnotherHostNeedsItsOwnToken(t *testing.T) {
	a := newTestApp(t)
	src := xtmCopySource(t, a)

	if _, err := a.CreateProfileCopy("Staging", "https://jira-staging.example.com", "PLAT", "", "", "", "", "", "", false, "xray", src.ID, false); err == nil {
		t.Fatal("a copy on another Jira host reused the source token")
	}
	if all, _ := a.profiles.List(); len(all) != 1 {
		t.Errorf("a refused copy left %d profiles, want 1", len(all))
	}
	got, err := a.CreateProfileCopy("Staging", "https://jira-staging.example.com", "PLAT", "", "", "", "", "staging-pat", "", false, "xray", src.ID, false)
	if err != nil {
		t.Fatal(err)
	}
	if tok := a.creds.(*memCredentialStore).data[got.ID]; tok != "staging-pat" {
		t.Errorf("token = %q, want the typed one", tok)
	}
}
