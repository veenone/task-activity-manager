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

func TestTokenToReuseSaysWhenTheSourceHasNoToken(t *testing.T) {
	for name, store := range map[string]loadOnly{
		"missing entry": func(string) (string, error) { return "", fmt.Errorf("load credential: %w", ErrNoCredential) },
		"blank token":   func(string) (string, error) { return "  ", nil },
	} {
		_, err := TokenToReuse(store, "p1")
		if err == nil || err.Error() != "the selected profile has no stored token to reuse" {
			t.Errorf("%s: err = %v", name, err)
		}
	}
}

func TestTokenToReuseKeepsAnyOtherFailureAndReturnsAStoredToken(t *testing.T) {
	locked := errors.New("keyring is locked")
	_, err := TokenToReuse(loadOnly(func(string) (string, error) { return "", locked }), "p1")
	if !errors.Is(err, locked) || strings.Contains(err.Error(), "no stored token") {
		t.Fatalf("err = %v", err)
	}
	got, err := TokenToReuse(loadOnly(func(string) (string, error) { return "pat", nil }), "p1")
	if got != "pat" || err != nil {
		t.Fatalf("got %q, %v", got, err)
	}
}
