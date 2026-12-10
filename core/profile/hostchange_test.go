package profile_test

import (
	"strings"
	"testing"

	"agile-suite/core/profile"
)

func TestCheckHostChange(t *testing.T) {
	const old = "https://jira.example.com"
	for _, c := range []struct {
		name, was, now, token string
		keep                  bool
		wantErr               bool
	}{
		{"same host", old, old + "/jira", "", false, false},
		{"other host with a new token", old, "https://mirror.example.com", "new", false, false},
		{"other host with the keep option", old, "https://mirror.example.com", "", true, false},
		{"other host with neither", old, "https://mirror.example.com", "  ", false, true},
		{"new profile", "", "https://mirror.example.com", "", false, false},
		{"from demo", "demo", "https://mirror.example.com", "", false, false},
		{"to demo", old, "demo", "", false, false},
	} {
		err := profile.CheckHostChange(c.was, c.now, c.token, c.keep)
		if (err != nil) != c.wantErr {
			t.Errorf("%s: err = %v, wantErr %v", c.name, err, c.wantErr)
		}
		if err != nil && !strings.Contains(err.Error(), "keep the current token") {
			t.Errorf("%s: error %q does not tell the user how to proceed", c.name, err)
		}
	}
}

func TestTokenToReuseOnAnotherHostNeedsTheKeepOption(t *testing.T) {
	m := newManager(t)
	creds := mapCreds{}
	src := source(t, m, creds)
	if _, err := profile.TokenToReuse(creds, src, "https://mirror.example.com", false); err == nil {
		t.Fatal("another host without the keep option reused the token")
	}
	got, err := profile.TokenToReuse(creds, src, "https://mirror.example.com", true)
	if err != nil || got != "jira-pat" {
		t.Fatalf("keep option: got %q, %v", got, err)
	}
}
