package main

import (
	"testing"

	"agile-suite/core/profile"
)

// A Confluence token set in XTM goes when the profile goes, like the Jira one.
func TestDeleteProfileRemovesTheConfluenceToken(t *testing.T) {
	a, profileID := newTestAppWithKiwiProfile(t)
	cfg := profile.ConfluenceConfig{BaseURL: "https://wiki.example.com", SpaceKey: "QA"}
	if err := a.SetConfluenceSettings(profileID, cfg, "wiki-token", false); err != nil {
		t.Fatalf("save settings: %v", err)
	}
	if tok, err := a.creds.Load(profile.ConfluenceCredentialID(profileID)); err != nil || tok != "wiki-token" {
		t.Fatalf("stored token = %q, %v", tok, err)
	}
	if got, _ := a.ConfluenceSettings(profileID); got.SpaceKey != "QA" {
		t.Errorf("settings = %+v", got)
	}
	if err := a.DeleteProfile(profileID); err != nil {
		t.Fatalf("delete profile: %v", err)
	}
	if tok, err := a.creds.Load(profile.ConfluenceCredentialID(profileID)); err == nil && tok != "" {
		t.Error("Confluence token survived profile delete")
	}
}
