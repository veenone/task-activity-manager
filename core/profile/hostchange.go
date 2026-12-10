package profile

import (
	"errors"
	"strings"
)

// errAnotherHost is what a save gets when a stored token would follow a URL
// to another server without the user saying so (#714).
var errAnotherHost = errors.New("the URL points at another server, so enter a token for it, or tick keep the current token for the new host")

// CheckHostChange is the one rule every edit path applies before it keeps a
// stored token: moving from oldURL to newURL, a save that sends no token
// (blank after trimming) is refused unless the user chose to keep the current
// one for the new host (#714). A URL without a host, such as "demo", or an
// empty oldURL, a new profile, is no move: no token belongs to it.
func CheckHostChange(oldURL, newURL, token string, keep bool) error {
	if keep || strings.TrimSpace(token) != "" || hostKey(oldURL) == "" || hostKey(newURL) == "" {
		return nil
	}
	if SameHost(oldURL, newURL) {
		return nil
	}
	return errAnotherHost
}
