package profile_test

import (
	"errors"
	"testing"

	"agile-suite/core/profile"
)

func TestCheckTokenMove(t *testing.T) {
	for _, c := range []struct {
		name, from, to, token string
		keep, ok              bool
	}{
		{"same host", "https://jira.example.com", "https://jira.example.com/jira", "", false, true},
		{"other host with a new token", "https://jira.example.com", "https://jira.other.com", "pat", false, true},
		{"other host with the keep option", "https://jira.example.com", "https://jira.other.com", "", true, true},
		{"other host with neither", "https://jira.example.com", "https://jira.other.com", " ", false, false},
		{"to demo", "https://jira.example.com", "demo", "", false, true},
		{"demo unchanged", "demo", "demo", "", false, true},
		{"off demo with neither", "demo", "https://jira.example.com", "", false, false},
		{"off demo with keep has nothing to keep", "demo", "https://jira.example.com", "", true, false},
	} {
		err := profile.CheckTokenMove(c.from, c.to, c.token, c.keep)
		if (err == nil) != c.ok {
			t.Errorf("%s: err = %v, want ok %v", c.name, err, c.ok)
		}
		if err != nil && !errors.Is(err, profile.ErrTokenForNewHost) {
			t.Errorf("%s: err = %v, want ErrTokenForNewHost", c.name, err)
		}
	}
}

func TestCopyToAnotherHostCanKeepTheSourceToken(t *testing.T) {
	m := newManager(t)
	creds := mapCreds{}
	src := source(t, m, creds)
	moved := src
	moved.Name, moved.JiraURL = "Mirror", "https://jira-mirror.example.com"

	got, err := m.Copy(creds, src, moved, "", true, true)
	if err != nil {
		t.Fatal(err)
	}
	if creds[got.ID] != "jira-pat" {
		t.Errorf("token = %q, want the source's kept", creds[got.ID])
	}
}

func TestSaveConfluenceOnAnotherHost(t *testing.T) {
	m := newManager(t)
	creds := memCreds{}
	id := profile.ConfluenceCredentialID("p1")
	none := func() error { return nil }
	save := func(url, token string, keep bool) error {
		return m.SaveConfluence(creds, "p1", profile.ConfluenceConfig{BaseURL: url, SpaceKey: "QA"}, token, keep, none)
	}
	if err := save("https://wiki.example.com", "t1", false); err != nil {
		t.Fatal(err)
	}
	if err := save("https://wiki.example.com/confluence", "", false); err != nil || creds[id] != "t1" {
		t.Fatalf("a path on the same host: err %v token %q", err, creds[id])
	}
	if err := save("https://wiki.other.com", "", false); err == nil {
		t.Fatal("moved to another host with neither a token nor the keep option")
	}
	if c, _ := m.ConfluenceConfig("p1"); c.BaseURL != "https://wiki.example.com/confluence" || creds[id] != "t1" {
		t.Fatalf("a refused move changed %+v, token %q", c, creds[id])
	}
	if err := save("https://wiki.other.com", "", true); err != nil || creds[id] != "t1" {
		t.Fatalf("keep: err %v token %q", err, creds[id])
	}
}
