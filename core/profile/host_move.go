package profile

import (
	"errors"
	"strings"
)

// ErrTokenForNewHost is CheckTokenMove's refusal.
var ErrTokenForNewHost = errors.New("the URL points at another server, so enter a token for it, or choose to keep the current one")

// CheckTokenMove is the one rule every app applies before a profile's Jira,
// Confluence or bug tracker URL changes while a token is stored for it
// (#714). A token belongs to its server, so a move to another host needs a
// new token, unless keep says the user chose to take the current one there
// (a mirror with the same account). A URL with no host, such as "demo", has
// no server to send a token to. Moving off one has nothing to keep, so keep
// does not count there. Call it before writing anything.
func CheckTokenMove(oldURL, newURL, token string, keep bool) error {
	switch {
	case strings.TrimSpace(token) != "", hostKey(newURL) == "", SameHost(oldURL, newURL):
		return nil
	case keep && hostKey(oldURL) != "":
		return nil
	}
	return ErrTokenForNewHost
}
