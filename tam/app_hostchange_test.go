package main

import (
	"testing"

	"agile-suite/core/profile"
)

// #714: a token follows its server. An edit to another host keeps the stored
// token only when the user ticked the option.
func TestUpdateProfileOnAnotherHostNeedsANewTokenOrTheKeepOption(t *testing.T) {
	a := newTestApp(t)
	src := copySource(t, a)
	creds := a.creds.(*memCredentialStore)
	const mirror = "https://jira-mirror.example.com"

	if _, err := a.UpdateProfile(src.ID, src.Name, "https://jira.example.com/jira", src.ProjectKey, "", "", "", false, false); err != nil {
		t.Fatalf("same host: %v", err)
	}
	if _, err := a.UpdateProfile(src.ID, src.Name, mirror, src.ProjectKey, "", "", "", false, false); err == nil {
		t.Fatal("another host with neither a token nor the keep option was saved")
	}
	if got, _ := a.profiles.Get(src.ID); got.JiraURL == mirror {
		t.Error("a refused edit still changed the URL")
	}
	if _, err := a.UpdateProfile(src.ID, src.Name, mirror, src.ProjectKey, "", "new-pat", "", false, false); err != nil || creds.data[src.ID] != "new-pat" {
		t.Fatalf("new token: %v, stored %q", err, creds.data[src.ID])
	}
	creds.data[src.ID] = "jira-pat"
	const second = "https://jira-second.example.com"
	if _, err := a.UpdateProfile(src.ID, src.Name, second, src.ProjectKey, "", "", "", false, true); err != nil || creds.data[src.ID] != "jira-pat" {
		t.Fatalf("keep option: %v, stored %q", err, creds.data[src.ID])
	}
}

func TestCreateProfileCopyOnAnotherHostKeepsTheSourceTokenWhenAsked(t *testing.T) {
	a := newTestApp(t)
	src := copySource(t, a)
	got, err := a.CreateProfileCopy("Mirror", "https://jira-mirror.example.com", "PLAT", "", "", "", false, src.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	if tok := a.creds.(*memCredentialStore).data[got.ID]; tok != "jira-pat" {
		t.Errorf("token = %q, want the source's", tok)
	}
}

func TestConfluenceHostChangeNeedsANewTokenOrTheKeepOption(t *testing.T) {
	a := newTestApp(t)
	src := copySource(t, a)
	creds := a.creds.(*memCredentialStore)
	id := profile.ConfluenceCredentialID(src.ID)
	other := profile.ConfluenceConfig{BaseURL: "https://wiki.other.com", SpaceKey: "PLAT"}

	if err := a.SetConfluenceConfig(src.ID, other, "", false); err == nil {
		t.Fatal("another Confluence host with neither a token nor the keep option was saved")
	}
	if c, _ := a.profiles.ConfluenceConfig(src.ID); c.BaseURL != "https://wiki.example.com" || creds.data[id] != "wiki-pat" {
		t.Errorf("a refused save changed %+v / %q", c, creds.data[id])
	}
	if err := a.SetConfluenceConfig(src.ID, other, "", true); err != nil || creds.data[id] != "wiki-pat" {
		t.Fatalf("keep option: %v, %q", err, creds.data[id])
	}
	if err := a.SetConfluenceConfig(src.ID, profile.ConfluenceConfig{BaseURL: "https://wiki.third.com", SpaceKey: "PLAT"}, "wiki-2", false); err != nil || creds.data[id] != "wiki-2" {
		t.Fatalf("new token: %v, %q", err, creds.data[id])
	}
}
