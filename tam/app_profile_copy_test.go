package main

import (
	"context"
	"testing"

	"agile-suite/core/profile"
)

// copySource is a TAM profile with every setting a copy carries, one
// sync-derived setting a copy must not carry, and both tokens.
func copySource(t *testing.T, a *App) profile.Profile {
	t.Helper()
	ctx := context.Background()
	p, err := a.CreateProfile("Platform", "https://jira.example.com", "PLAT", "labels = a", "jira-pat", "PEM", true)
	if err != nil {
		t.Fatal(err)
	}
	if err := a.profiles.Update(p.ID, p.Name, p.JiraURL, p.ProjectKey, p.ScopeJQL, "Defect", "dedicated", "BUGS", "PEM", true, p.Backend); err != nil {
		t.Fatal(err)
	}
	if err := a.profiles.UpdateCrossProjectSources(p.ID, "LIB"); err != nil {
		t.Fatal(err)
	}
	for k, v := range map[string]string{
		settingRequirementType: "Requirement", settingAllProjectBoards: "1",
		settingTransitionResolution: "Done", settingDetailCacheMinutes: "0",
		settingJiraUsername: "alice",
	} {
		if err := a.repo.SetProfileSetting(ctx, p.ID, k, v); err != nil {
			t.Fatal(err)
		}
	}
	if err := a.SetConfluenceConfig(p.ID, profile.ConfluenceConfig{BaseURL: "https://wiki.example.com", SpaceKey: "PLAT"}, "wiki-pat"); err != nil {
		t.Fatal(err)
	}
	src, err := a.profiles.Get(p.ID)
	if err != nil {
		t.Fatal(err)
	}
	return src
}

func TestCreateProfileCopyBringsTheSettingsButNotWhatASyncFills(t *testing.T) {
	a := newTestApp(t)
	src := copySource(t, a)
	ctx := context.Background()

	got, err := a.CreateProfileCopy("Platform 2", "https://jira.example.com", "PLAT2", "", "", "PEM", true, src.ID)
	if err != nil {
		t.Fatal(err)
	}
	if got.ProjectKey != "PLAT2" || got.CACert != "PEM" || !got.AllowUntrustedTLS ||
		got.BugIssueType != "Defect" || got.BugProjectMode != "dedicated" || got.BugProjectKey != "BUGS" ||
		got.CrossProjectSources != "LIB" {
		t.Errorf("copy = %+v", got)
	}
	for k, want := range map[string]string{
		settingRequirementType: "Requirement", settingAllProjectBoards: "1",
		settingTransitionResolution: "Done", settingDetailCacheMinutes: "0",
		settingJiraUsername: "",
	} {
		if v, _ := a.repo.ProfileSetting(ctx, got.ID, k); v != want {
			t.Errorf("%s = %q, want %q", k, v, want)
		}
	}
	creds := a.creds.(*memCredentialStore)
	if creds.data[got.ID] != "jira-pat" || creds.data[profile.ConfluenceCredentialID(got.ID)] != "wiki-pat" {
		t.Errorf("tokens = %q, %q", creds.data[got.ID], creds.data[profile.ConfluenceCredentialID(got.ID)])
	}
}

func TestCreateProfileCopyOnAnotherHostRefusesTheSourceToken(t *testing.T) {
	a := newTestApp(t)
	src := copySource(t, a)

	if _, err := a.CreateProfileCopy("Staging", "https://jira-staging.example.com", "PLAT", "", "", "", false, src.ID); err == nil {
		t.Fatal("a copy on another Jira host reused the source token")
	}
	if all, _ := a.profiles.List(); len(all) != 1 {
		t.Errorf("a refused copy left %d profiles, want 1", len(all))
	}
	got, err := a.CreateProfileCopy("Staging", "https://jira-staging.example.com", "PLAT", "", "staging-pat", "", false, src.ID)
	if err != nil {
		t.Fatal(err)
	}
	if tok := a.creds.(*memCredentialStore).data[got.ID]; tok != "staging-pat" {
		t.Errorf("token = %q, want the typed one", tok)
	}
}

// The Confluence settings are copied with their token, and the form saves
// them again right after. A new Confluence host there must not keep a token
// made for the old one.
func TestConfluenceTokenIsDroppedWhenTheHostChangesWithoutANewOne(t *testing.T) {
	a := newTestApp(t)
	src := copySource(t, a)
	creds := a.creds.(*memCredentialStore)
	id := profile.ConfluenceCredentialID(src.ID)

	if err := a.SetConfluenceConfig(src.ID, profile.ConfluenceConfig{BaseURL: "https://wiki.example.com/", SpaceKey: "OTHER"}, ""); err != nil {
		t.Fatal(err)
	}
	if creds.data[id] != "wiki-pat" {
		t.Fatalf("same host lost the token: %q", creds.data[id])
	}
	if err := a.SetConfluenceConfig(src.ID, profile.ConfluenceConfig{BaseURL: "https://wiki.other.com", SpaceKey: "OTHER"}, ""); err != nil {
		t.Fatal(err)
	}
	if tok, ok := creds.data[id]; ok {
		t.Errorf("the old Confluence token %q stayed for another host", tok)
	}
}
