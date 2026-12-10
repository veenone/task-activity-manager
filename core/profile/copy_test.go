package profile_test

import (
	"testing"

	"agile-suite/core/profile"
)

// mapCreds is a credential store in memory; a missing id loads as "".
type mapCreds map[string]string

func (m mapCreds) Save(id, secret string) error   { m[id] = secret; return nil }
func (m mapCreds) Load(id string) (string, error) { return m[id], nil }
func (m mapCreds) Delete(id string) error         { delete(m, id); return nil }

func TestSameHost(t *testing.T) {
	for _, c := range []struct {
		a, b string
		want bool
	}{
		{"https://jira.example.com", "https://jira.example.com/", true},
		{"https://Jira.Example.com", "HTTPS://jira.example.com/jira", true},
		{"https://jira.example.com", "https://jira.example.com:443", true},
		{"http://jira.example.com:80", "http://jira.example.com", true},
		{"https://jira.example.com", "http://jira.example.com", false},
		{"https://jira.example.com", "https://jira.example.com:8443", false},
		{"https://jira.example.com", "https://jira.other.com", false},
		{"demo", "demo", false},
		{"", "", false},
	} {
		if got := profile.SameHost(c.a, c.b); got != c.want {
			t.Errorf("SameHost(%q, %q) = %v, want %v", c.a, c.b, got, c.want)
		}
	}
}

// source is a profile with every setting a copy carries, its Jira token and
// its Confluence settings and token.
func source(t *testing.T, m *profile.Manager, creds mapCreds) profile.Profile {
	t.Helper()
	p, err := m.Create("Platform", "https://jira.example.com", "PLAT", "labels = a", "Defect", "dedicated", "BUGS", "PEM", true, "xray")
	if err != nil {
		t.Fatal(err)
	}
	if err := m.UpdateCrossProjectSources(p.ID, "LIB,CORE"); err != nil {
		t.Fatal(err)
	}
	if err := m.SetConfluenceConfig(p.ID, profile.ConfluenceConfig{BaseURL: "https://wiki.example.com", SpaceKey: "PLAT", RootPageID: "42"}); err != nil {
		t.Fatal(err)
	}
	creds[p.ID] = "jira-pat"
	creds[profile.ConfluenceCredentialID(p.ID)] = "wiki-pat"
	p, err = m.Get(p.ID)
	if err != nil {
		t.Fatal(err)
	}
	return p
}

func TestCopyBringsTheSettingsAndReusesTheTokenOnTheSameHost(t *testing.T) {
	m := newManager(t)
	creds := mapCreds{}
	src := source(t, m, creds)
	want := src
	want.Name, want.ProjectKey = "Platform copy", "PLAT2"

	got, err := m.Copy(creds, src, want, "", true, false)
	if err != nil {
		t.Fatal(err)
	}
	stored, err := m.Get(got.ID)
	if err != nil {
		t.Fatal(err)
	}
	want.ID, want.CreatedAt = stored.ID, stored.CreatedAt
	if stored != want || got.ID == src.ID {
		t.Errorf("copy = %+v\nwant   %+v", stored, want)
	}
	if creds[got.ID] != "jira-pat" || creds[profile.ConfluenceCredentialID(got.ID)] != "wiki-pat" {
		t.Errorf("tokens = %q, %q", creds[got.ID], creds[profile.ConfluenceCredentialID(got.ID)])
	}
	cc, err := m.ConfluenceConfig(got.ID)
	if err != nil || cc.BaseURL != "https://wiki.example.com" || cc.SpaceKey != "PLAT" || cc.RootPageID != "42" {
		t.Errorf("Confluence = %+v, %v", cc, err)
	}
}

func TestCopyToAnotherHostNeedsItsOwnToken(t *testing.T) {
	m := newManager(t)
	creds := mapCreds{}
	src := source(t, m, creds)
	moved := src
	moved.Name, moved.JiraURL = "Staging", "https://jira-staging.example.com"

	if _, err := m.Copy(creds, src, moved, "", true, false); err == nil {
		t.Fatal("a copy on another host reused the source token")
	}
	if all, _ := m.List(); len(all) != 1 {
		t.Errorf("a refused copy left %d profiles, want 1", len(all))
	}

	got, err := m.Copy(creds, src, moved, " staging-pat ", true, false)
	if err != nil {
		t.Fatal(err)
	}
	if creds[got.ID] != "staging-pat" {
		t.Errorf("token = %q, want the typed one", creds[got.ID])
	}
}

func TestCopyOfADemoProfileNeedsNoToken(t *testing.T) {
	m := newManager(t)
	creds := mapCreds{}
	src, err := m.Create("Demo", "demo", "DEMO", "", "", "", "", "", false, "")
	if err != nil {
		t.Fatal(err)
	}
	got, err := m.Copy(creds, src, src, "", false, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, ok := creds[got.ID]; ok {
		t.Error("a demo copy stored a token")
	}
}
