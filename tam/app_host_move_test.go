package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"agile-suite/core/profile"
)

// A profile's tokens belong to their servers (#714): moving its Jira or
// Confluence URL to another host needs a new token or the keep option.

func TestUpdateProfileOnAnotherHostNeedsATokenOrTheKeepOption(t *testing.T) {
	a := newTestApp(t)
	creds := a.creds.(*memCredentialStore)
	p, err := a.CreateProfile("Platform", "https://jira.example.com", "PLAT", "", "jira-pat", "", false)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := a.UpdateProfile(p.ID, "Platform", "https://jira.example.com/jira", "PLAT", "", "", "", false, false); err != nil {
		t.Fatalf("same host: %v", err)
	}
	if _, err := a.UpdateProfile(p.ID, "Platform", "https://jira.other.com", "PLAT", "", "", "", false, false); err == nil {
		t.Fatal("moved to another host with neither a token nor the keep option")
	}
	if got, _ := a.profiles.Get(p.ID); got.JiraURL != "https://jira.example.com/jira" || creds.data[p.ID] != "jira-pat" {
		t.Fatalf("a refused edit changed the profile: %q, token %q", got.JiraURL, creds.data[p.ID])
	}
	if _, err := a.UpdateProfile(p.ID, "Platform", "https://jira.mirror.com", "PLAT", "", "", "", false, true); err != nil {
		t.Fatalf("keep: %v", err)
	}
	if creds.data[p.ID] != "jira-pat" {
		t.Fatalf("keep lost the token: %q", creds.data[p.ID])
	}
	if _, err := a.UpdateProfile(p.ID, "Platform", "https://jira.other.com", "PLAT", "", "other-pat", "", false, false); err != nil {
		t.Fatalf("new token: %v", err)
	}
	if creds.data[p.ID] != "other-pat" {
		t.Fatalf("token = %q, want the typed one", creds.data[p.ID])
	}
}

func TestSetConfluenceConfigOnAnotherHostNeedsATokenOrTheKeepOption(t *testing.T) {
	a := newTestApp(t)
	src := copySource(t, a)
	creds := a.creds.(*memCredentialStore)
	id := profile.ConfluenceCredentialID(src.ID)

	if err := a.SetConfluenceConfig(src.ID, profile.ConfluenceConfig{BaseURL: "https://wiki.example.com/", SpaceKey: "OTHER"}, "", false); err != nil || creds.data[id] != "wiki-pat" {
		t.Fatalf("same host: err %v token %q", err, creds.data[id])
	}
	if err := a.SetConfluenceConfig(src.ID, profile.ConfluenceConfig{BaseURL: "https://wiki.other.com", SpaceKey: "OTHER"}, "", false); err == nil {
		t.Fatal("moved to another host with neither a token nor the keep option")
	}
	if c, _ := a.profiles.ConfluenceConfig(src.ID); c.BaseURL != "https://wiki.example.com" || creds.data[id] != "wiki-pat" {
		t.Fatalf("a refused save changed %+v, token %q", c, creds.data[id])
	}
	if err := a.SetConfluenceConfig(src.ID, profile.ConfluenceConfig{BaseURL: "https://wiki.mirror.com", SpaceKey: "OTHER"}, "", true); err != nil || creds.data[id] != "wiki-pat" {
		t.Fatalf("keep: err %v token %q", err, creds.data[id])
	}
	if err := a.SetConfluenceConfig(src.ID, profile.ConfluenceConfig{BaseURL: "https://wiki.other.com", SpaceKey: "OTHER"}, "new-wiki", false); err != nil || creds.data[id] != "new-wiki" {
		t.Fatalf("new token: err %v token %q", err, creds.data[id])
	}
}

func TestCreateProfileCopyOnAnotherHostCanKeepTheSourceToken(t *testing.T) {
	a := newTestApp(t)
	src := copySource(t, a)
	got, err := a.CreateProfileCopy("Mirror", "https://jira-mirror.example.com", "PLAT", "", "", "", false, src.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	if tok := a.creds.(*memCredentialStore).data[got.ID]; tok != "jira-pat" {
		t.Errorf("token = %q, want the source's kept", tok)
	}
}

// The server answers on both 127.0.0.1 and localhost, which are different
// hosts by name, so a token that reached it would show as a hit.
func TestTestProfileConnectionWillNotSendTheStoredTokenToAnotherHost(t *testing.T) {
	hits := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits++
		_, _ = w.Write([]byte(`{"name":"alice","displayName":"Alice"}`))
	}))
	t.Cleanup(srv.Close)
	a := newTestApp(t)
	p, err := a.CreateProfile("Platform", srv.URL, "PLAT", "", "jira-pat", "", false)
	if err != nil {
		t.Fatal(err)
	}
	other := strings.Replace(srv.URL, "127.0.0.1", "localhost", 1)
	if _, err := a.TestProfileConnection(p.ID, other, "", false, false); err == nil || hits != 0 {
		t.Fatalf("tested the stored token against another host: err %v, %d requests", err, hits)
	}
	if _, err := a.TestProfileConnection(p.ID, other, "", false, true); err != nil || hits == 0 {
		t.Fatalf("keep: err %v, %d requests", err, hits)
	}
}
