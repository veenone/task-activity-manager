package profile

import (
	"errors"
	"fmt"
	"strings"
)

// ErrNoCredential is what Load returns, wrapped, when the store holds nothing
// for the id. Any other failure (a locked or unreachable store) is not this.
var ErrNoCredential = errors.New("no stored credential")

// TokenToReuse loads the token of a profile another one starts from (#676)
// for a new profile at jiraURL. A token belongs to its server, so one on
// another host is refused (#698) unless keep says the user chose to take it
// there (#714), as CheckTokenMove decides for an edit.
// A source with no token is a mistake the user can fix, so it gets plain
// words; any other failure keeps the store's own.
func TokenToReuse(store CredentialStore, src Profile, jiraURL string, keep bool) (string, error) {
	if !SameHost(src.JiraURL, jiraURL) && !(keep && hostKey(src.JiraURL) != "") {
		return "", errors.New("the copy points at another server than the selected profile, so enter a token for it, or choose to keep the current one")
	}
	token, err := store.Load(src.ID)
	if errors.Is(err, ErrNoCredential) || (err == nil && strings.TrimSpace(token) == "") {
		return "", errors.New("the selected profile has no stored token to reuse")
	}
	if err != nil {
		return "", fmt.Errorf("read the token from the selected profile: %w", err)
	}
	return token, nil
}

// CredentialStore persists per-profile secrets (a PAT or password) in the
// operating system's native secret store — never in the database, never in
// plaintext, never in logs (FR-8.3, NFR-3). The concrete store is chosen at
// build time per platform: Windows Credential Manager on Windows, the macOS
// Keychain or the Linux Secret Service elsewhere (see the credentials_*.go
// files). NewCredentialStore is defined in each platform file.
type CredentialStore interface {
	// Save stores the secret for a profile.
	Save(profileID, secret string) error
	// Load retrieves the secret for a profile.
	Load(profileID string) (string, error)
	// Delete removes the secret for a profile.
	Delete(profileID string) error
}

// ConfluenceCredentialID namespaces the Confluence secret from a profile's Jira secret.
func ConfluenceCredentialID(profileID string) string { return profileID + ":confluence" }
