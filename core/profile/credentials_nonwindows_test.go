//go:build !windows

package profile

import (
	"errors"
	"testing"

	"github.com/zalando/go-keyring"
)

func TestLoadReportsAMissingEntryAsErrNoCredential(t *testing.T) {
	keyring.MockInit()
	if _, err := NewCredentialStore().Load("never-saved"); !errors.Is(err, ErrNoCredential) {
		t.Fatalf("err = %v", err)
	}
}
