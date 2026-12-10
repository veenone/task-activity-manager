package profile_test

import (
	"errors"
	"testing"

	"agile-suite/core/profile"
)

// memCreds is a credential store in memory.
type memCreds map[string]string

func (m memCreds) Save(id, s string) error { m[id] = s; return nil }
func (m memCreds) Delete(id string) error  { delete(m, id); return nil }
func (m memCreds) Load(id string) (string, error) {
	if s, ok := m[id]; ok {
		return s, nil
	}
	return "", errors.New("not found")
}

func TestSaveConfluenceRules(t *testing.T) {
	m := newManager(t)
	creds := memCreds{}
	forgot := 0
	forget := func() error { forgot++; return nil }
	id := profile.ConfluenceCredentialID("p1")
	save := func(url, space, token string) error {
		return m.SaveConfluence(creds, "p1", profile.ConfluenceConfig{BaseURL: url, SpaceKey: space}, token, false, forget)
	}

	if err := save("https://wiki.example.com", "", "t1"); err == nil {
		t.Error("saved a URL with no space key")
	}
	if err := save("", "", "t1"); err == nil {
		t.Error("saved a token with no URL")
	}
	if err := save(" https://wiki.example.com/ ", "QA", "t1"); err != nil {
		t.Fatalf("first save: %v", err)
	}
	if c, _ := m.ConfluenceConfig("p1"); c.BaseURL != "https://wiki.example.com" || c.SpaceKey != "QA" || creds[id] != "t1" {
		t.Fatalf("stored %+v token %q", c, creds[id])
	}
	if err := save("https://wiki.example.com", "QA2", ""); err != nil || creds[id] != "t1" || forgot != 0 {
		t.Fatalf("an empty token must keep the stored one: err %v token %q forgot %d", err, creds[id], forgot)
	}
	if err := save("https://other.example.com", "QA", ""); err == nil {
		t.Error("moved to a new URL without a token for it")
	}
	if err := save("https://other.example.com", "QA", "t2"); err != nil || creds[id] != "t2" || forgot != 1 {
		t.Fatalf("move: err %v token %q forgot %d", err, creds[id], forgot)
	}
	if err := save("", "", ""); err != nil || forgot != 2 {
		t.Fatalf("clear: err %v forgot %d", err, forgot)
	}
	if _, ok := creds[id]; ok {
		t.Error("clearing the URL kept its token")
	}
}

// #714: a new host keeps the stored token only when the user chose to, and a
// path on the same host is no move for the token.
func TestSaveConfluenceKeepOption(t *testing.T) {
	m := newManager(t)
	creds := memCreds{}
	forgot := 0
	forget := func() error { forgot++; return nil }
	id := profile.ConfluenceCredentialID("p1")
	save := func(url, token string, keep bool) error {
		return m.SaveConfluence(creds, "p1", profile.ConfluenceConfig{BaseURL: url, SpaceKey: "QA"}, token, keep, forget)
	}
	if err := save("https://wiki.example.com", "t1", false); err != nil {
		t.Fatal(err)
	}
	if err := save("https://wiki.example.com/wiki", "", false); err != nil || creds[id] != "t1" {
		t.Fatalf("a path on the same host: err %v token %q", err, creds[id])
	}
	if err := save("https://mirror.example.com", "", false); err == nil {
		t.Fatal("another host with neither a token nor the keep option was saved")
	}
	if c, _ := m.ConfluenceConfig("p1"); c.BaseURL != "https://wiki.example.com/wiki" {
		t.Errorf("a refused save changed the URL to %q", c.BaseURL)
	}
	if err := save("https://mirror.example.com", "", true); err != nil || creds[id] != "t1" || forgot != 2 {
		t.Fatalf("keep option: err %v token %q forgot %d", err, creds[id], forgot)
	}
}
