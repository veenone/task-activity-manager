package profile

import (
	"errors"
	"fmt"
	"strings"
	"testing"
)

// loadOnly is a credential store that only answers Load.
type loadOnly func(id string) (string, error)

func (f loadOnly) Save(string, string) error      { return nil }
func (f loadOnly) Load(id string) (string, error) { return f(id) }
func (f loadOnly) Delete(string) error            { return nil }

var src = Profile{ID: "p1", JiraURL: "https://jira.example.com"}

func TestTokenToReuseRefusesAnotherHost(t *testing.T) {
	pat := loadOnly(func(string) (string, error) { return "pat", nil })
	for _, url := range []string{"https://jira.other.com", "http://jira.example.com", "https://jira.example.com:8443", "demo"} {
		if got, err := TokenToReuse(pat, src, url, false); err == nil || got != "" {
			t.Errorf("%s: got %q, %v; want a refusal", url, got, err)
		}
	}
	if got, err := TokenToReuse(pat, src, "HTTPS://Jira.Example.com:443/jira/", false); got != "pat" || err != nil {
		t.Errorf("same host: got %q, %v", got, err)
	}
}

func TestTokenToReuseSaysWhenTheSourceHasNoToken(t *testing.T) {
	for name, store := range map[string]loadOnly{
		"missing entry": func(string) (string, error) { return "", fmt.Errorf("load credential: %w", ErrNoCredential) },
		"blank token":   func(string) (string, error) { return "  ", nil },
	} {
		_, err := TokenToReuse(store, src, src.JiraURL, false)
		if err == nil || err.Error() != "the selected profile has no stored token to reuse" {
			t.Errorf("%s: err = %v", name, err)
		}
	}
}

func TestTokenToReuseKeepsAnyOtherFailureAndReturnsAStoredToken(t *testing.T) {
	locked := errors.New("keyring is locked")
	_, err := TokenToReuse(loadOnly(func(string) (string, error) { return "", locked }), src, src.JiraURL, false)
	if !errors.Is(err, locked) || strings.Contains(err.Error(), "no stored token") {
		t.Fatalf("err = %v", err)
	}
	got, err := TokenToReuse(loadOnly(func(string) (string, error) { return "pat", nil }), src, src.JiraURL, false)
	if got != "pat" || err != nil {
		t.Fatalf("got %q, %v", got, err)
	}
}
