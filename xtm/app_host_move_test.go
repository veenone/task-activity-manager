package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"agile-suite/core/profile"
)

// A profile's tokens belong to their servers (#714): moving its Jira,
// Confluence or bug tracker URL to another host needs a new token or the
// keep option.

func TestUpdateProfileOnAnotherHostNeedsATokenOrTheKeepOption(t *testing.T) {
	a := newTestApp(t)
	creds := a.creds.(*memCredentialStore)
	p, err := a.CreateProfile("Platform", "https://jira.example.com", "PLAT", "", "", "", "", "jira-pat", "", false, "xray")
	if err != nil {
		t.Fatal(err)
	}
	update := func(url, token string, keep bool) error {
		_, err := a.UpdateProfile(p.ID, "Platform", url, "PLAT", "", "", "", "", token, "", false, "xray", keep)
		return err
	}
	if err := update("https://jira.example.com/jira", "", false); err != nil {
		t.Fatalf("same host: %v", err)
	}
	if err := update("https://jira.other.com", "", false); err == nil {
		t.Fatal("moved to another host with neither a token nor the keep option")
	}
	if got, _ := a.profiles.Get(p.ID); got.JiraURL != "https://jira.example.com/jira" || creds.data[p.ID] != "jira-pat" {
		t.Fatalf("a refused edit changed the profile: %q, token %q", got.JiraURL, creds.data[p.ID])
	}
	if err := update("https://jira.mirror.com", "", true); err != nil || creds.data[p.ID] != "jira-pat" {
		t.Fatalf("keep: err %v token %q", err, creds.data[p.ID])
	}
	if err := update("https://jira.other.com", "other-pat", false); err != nil || creds.data[p.ID] != "other-pat" {
		t.Fatalf("new token: err %v token %q", err, creds.data[p.ID])
	}
}

func TestSaveBugConnectionOnAnotherHostNeedsATokenOrTheKeepOption(t *testing.T) {
	a, profileID := newTestAppWithKiwiProfile(t)
	creds := a.creds.(*memCredentialStore)
	c, err := a.SaveBugConnection(profileID, "https://bugs.example.com", "BUG", "Bug", "bug-pat", "", false, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := a.SaveBugConnection(profileID, "https://bugs.example.com/jira", "BUG", "Bug", "", "", false, false); err != nil {
		t.Fatalf("same host: %v", err)
	}
	if _, err := a.SaveBugConnection(profileID, "https://bugs.other.com", "BUG", "Bug", "", "", false, false); err == nil {
		t.Fatal("moved to another host with neither a token nor the keep option")
	}
	if got, _ := a.GetBugConnection(profileID); got.URL != "https://bugs.example.com/jira" || creds.data[c.ID] != "bug-pat" {
		t.Fatalf("a refused save changed %q, token %q", got.URL, creds.data[c.ID])
	}
	if _, err := a.SaveBugConnection(profileID, "https://bugs.mirror.com", "BUG", "Bug", "", "", false, true); err != nil || creds.data[c.ID] != "bug-pat" {
		t.Fatalf("keep: err %v token %q", err, creds.data[c.ID])
	}
}

func TestUpdateConnectionOnAnotherHostNeedsATokenOrTheKeepOption(t *testing.T) {
	a := newTestApp(t)
	creds := a.creds.(*memCredentialStore)
	c, err := a.AddConnection("w1", "Primary", "xray", "https://jira.example.com", "QA", "", "Bug", "test", "", "tok-1", "", false, "both")
	if err != nil {
		t.Fatal(err)
	}
	update := func(url, token string, keep bool) error {
		_, err := a.UpdateConnection(c.ID, "Primary", "xray", url, "QA", "", "Bug", "test", "", token, "", false, "both", keep)
		return err
	}
	if err := update("https://jira.example.com/jira", "", false); err != nil {
		t.Fatalf("same host: %v", err)
	}
	if err := update("https://jira.other.com", "", false); err == nil {
		t.Fatal("moved to another host with neither a token nor the keep option")
	}
	if got, _ := a.connections.Get(c.ID); got.URL != "https://jira.example.com/jira" || creds.data[c.ID] != "tok-1" {
		t.Fatalf("a refused edit changed the connection: %q, token %q", got.URL, creds.data[c.ID])
	}
	if err := update("https://jira.mirror.com", "", true); err != nil || creds.data[c.ID] != "tok-1" {
		t.Fatalf("keep: err %v token %q", err, creds.data[c.ID])
	}
	if err := update("https://jira.other.com", "tok-2", false); err != nil || creds.data[c.ID] != "tok-2" {
		t.Fatalf("new token: err %v token %q", err, creds.data[c.ID])
	}
}

func TestSetConfluenceSettingsOnAnotherHostNeedsATokenOrTheKeepOption(t *testing.T) {
	a, profileID := newTestAppWithKiwiProfile(t)
	creds := a.creds.(*memCredentialStore)
	id := profile.ConfluenceCredentialID(profileID)
	save := func(url, token string, keep bool) error {
		return a.SetConfluenceSettings(profileID, profile.ConfluenceConfig{BaseURL: url, SpaceKey: "QA"}, token, keep)
	}
	if err := save("https://wiki.example.com", "wiki-pat", false); err != nil {
		t.Fatal(err)
	}
	if err := save("https://wiki.other.com", "", false); err == nil {
		t.Fatal("moved to another host with neither a token nor the keep option")
	}
	if err := save("https://wiki.mirror.com", "", true); err != nil || creds.data[id] != "wiki-pat" {
		t.Fatalf("keep: err %v token %q", err, creds.data[id])
	}
}

func TestCreateProfileCopyOnAnotherHostCanKeepTheSourceToken(t *testing.T) {
	a := newTestApp(t)
	src := xtmCopySource(t, a)
	got, err := a.CreateProfileCopy("Mirror", "https://jira-mirror.example.com", "PLAT", "", "", "", "", "", "", false, "xray", src.ID, true)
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
	a.ctx = context.Background()
	p, err := a.CreateProfile("Platform", srv.URL, "PLAT", "", "", "", "", "jira-pat", "", false, "xray")
	if err != nil {
		t.Fatal(err)
	}
	other := strings.Replace(srv.URL, "127.0.0.1", "localhost", 1)
	if _, err := a.TestProfileConnection(p.ID, other, "", false, false); err == nil || hits != 0 {
		t.Fatalf("tested the stored token against another host: err %v, %d requests", err, hits)
	}
	if _, err := a.TestProfileConnection(p.ID, other, "", false, true); hits == 0 {
		t.Fatalf("keep: the test never reached the server: %v", err)
	}
}
