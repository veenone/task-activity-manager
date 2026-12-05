// Package pieprofile holds the rules for PIE's own profiles. They use core's
// profile tables, but in a file of their own: a PIE profile has no project key,
// and TAM and XTM read every row of the shared database.
package pieprofile

import (
	"errors"
	"net/url"
	"os"
	"path/filepath"
	"strings"

	"agile-suite/core/profile"
	"agile-suite/core/shareddb"
	"agile-suite/pie/internal/demo"
)

// DefaultPath is PIE's database, beside the suite's shared one.
func DefaultPath() (string, error) {
	shared, err := shareddb.DefaultPath()
	if err != nil {
		return "", err
	}
	return filepath.Join(filepath.Dir(shared), "pie.db"), nil
}

// ValidateNew checks the fields of a profile about to be created.
func ValidateNew(name, jiraURL, token string) error {
	if err := ValidateFields(name, jiraURL); err != nil || demo.Is(jiraURL) {
		return err // invented data: no server, so no token
	}
	if strings.TrimSpace(token) == "" {
		return errors.New("a profile needs a personal access token")
	}
	return nil
}

// ValidateFields checks a profile's name and Jira URL, for a profile file
// that carries no token.
func ValidateFields(name, jiraURL string) error {
	if strings.TrimSpace(name) == "" {
		return errors.New("a profile needs a name")
	}
	if demo.Is(jiraURL) {
		return nil
	}
	u, err := url.Parse(strings.TrimSpace(jiraURL))
	if err != nil || u.Host == "" || (u.Scheme != "http" && u.Scheme != "https") {
		return errors.New("a profile needs a Jira URL starting with http:// or https://")
	}
	return nil
}

// Shared lists the TAM and XTM profiles whose Jira connection a PIE profile
// can start from (#673). A Kiwi profile's credential is a username and
// password, not a Jira token, and a demo profile has none, so neither is
// listed. A missing database is no profiles, and is not created.
func Shared(path string) ([]profile.Profile, error) {
	if _, err := os.Stat(path); err != nil {
		return nil, nil
	}
	db, err := shareddb.Open(path)
	if err != nil {
		return nil, err
	}
	defer db.Close()
	all, err := profile.NewManager(db.DB()).List()
	if err != nil {
		return nil, err
	}
	out := []profile.Profile{}
	for _, p := range all {
		if p.Backend != "kiwi" && !demo.Is(p.JiraURL) {
			out = append(out, p)
		}
	}
	return out, nil
}
