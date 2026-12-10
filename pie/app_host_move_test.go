package main

import "testing"

// A profile's Jira token belongs to its server (#714): moving the URL to
// another host needs a new token or the keep option. The Confluence half is
// core's SaveConfluence, tested there.

func TestUpdateProfileOnAnotherHostCanKeepTheToken(t *testing.T) {
	a, creds := profileApp(t)
	p, err := a.CreateProfile("Old Jira", "https://jira.example.com", "first")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := a.UpdateProfile(p.ID, "Old Jira", "https://jira.example.com/jira", "", false); err != nil {
		t.Fatalf("same host: %v", err)
	}
	if _, err := a.UpdateProfile(p.ID, "Old Jira", "https://jira.mirror.com", "", true); err != nil || creds[p.ID] != "first" {
		t.Fatalf("keep: err %v token %q", err, creds[p.ID])
	}
}

func TestCreateProfileCopyOnAnotherHostCanKeepTheSourceToken(t *testing.T) {
	a, creds := profileApp(t)
	src, err := a.CreateProfile("Platform", "https://jira.example.com", "first")
	if err != nil {
		t.Fatal(err)
	}
	got, err := a.CreateProfileCopy("Mirror", "https://jira.mirror.com", "", src.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	if creds[got.ID] != "first" {
		t.Errorf("token = %q, want the source's kept", creds[got.ID])
	}
}
