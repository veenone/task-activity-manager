package profile

import (
	"errors"
	"fmt"
	"log"
	"net/url"
	"strings"
)

// copy.go is the one step TAM, XTM and PIE share for starting a profile as a
// copy of another (#698). Each app copies its own per-profile settings after
// it, in its own store.

// SameHost reports whether two server URLs name the same scheme, host and
// port, ignoring case, a default port and the path. A URL without a host,
// such as "demo", matches nothing: no token belongs to it.
func SameHost(a, b string) bool {
	ka, kb := hostKey(a), hostKey(b)
	return ka != "" && ka == kb
}

func hostKey(raw string) string {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || u.Hostname() == "" {
		return ""
	}
	scheme, port := strings.ToLower(u.Scheme), u.Port()
	if port == "" || (scheme == "https" && port == "443") || (scheme == "http" && port == "80") {
		port = ""
	}
	return scheme + "://" + strings.ToLower(u.Hostname()) + ":" + port
}

// Copy creates p as a copy of src: the profile row with p's fields (which
// start as src's and carry the form's edits), its cross-project sources, and
// src's Confluence settings with their token. The Jira token is the typed one
// or, when it is blank, src's, which is only reused on src's own host, or on
// another when keep says the user chose to (#714).
// needsToken is false for a demo URL, which has no server to sign in to. On
// any failure nothing is left behind.
func (m *Manager) Copy(store CredentialStore, src, p Profile, token string, needsToken, keep bool) (Profile, error) {
	token = strings.TrimSpace(token)
	if token == "" && needsToken {
		var err error
		if token, err = TokenToReuse(store, src, p.JiraURL, keep); err != nil {
			return Profile{}, err
		}
	}
	created, err := m.Create(p.Name, p.JiraURL, p.ProjectKey, p.ScopeJQL, p.BugIssueType, p.BugProjectMode, p.BugProjectKey, p.CACert, p.AllowUntrustedTLS, p.Backend)
	if err != nil {
		return Profile{}, err
	}
	if err := m.copyRest(store, src, created.ID, p.CrossProjectSources, token); err != nil {
		if delErr := m.Delete(created.ID); delErr != nil {
			log.Printf("profile: roll back copy %s: %v", created.ID, delErr)
		}
		for _, id := range []string{created.ID, ConfluenceCredentialID(created.ID)} {
			if delErr := store.Delete(id); delErr != nil && !errors.Is(delErr, ErrNoCredential) {
				log.Printf("profile: roll back credential of copy %s: %v", created.ID, delErr)
			}
		}
		return Profile{}, err
	}
	return m.Get(created.ID)
}

// copyRest writes what Create does not: the cross-project sources, the tokens
// and the Confluence settings. The Confluence settings are src's unchanged,
// so its Confluence token stays on the host it was made for.
func (m *Manager) copyRest(store CredentialStore, src Profile, id, crossProjectSources, token string) error {
	if err := m.UpdateCrossProjectSources(id, crossProjectSources); err != nil {
		return err
	}
	if token != "" {
		if err := store.Save(id, token); err != nil {
			return fmt.Errorf("save credentials: %w", err)
		}
	}
	cc, err := m.ConfluenceConfig(src.ID)
	if err != nil || cc == (ConfluenceConfig{}) {
		return err
	}
	if err := m.SetConfluenceConfig(id, cc); err != nil {
		return err
	}
	wiki, err := store.Load(ConfluenceCredentialID(src.ID))
	if errors.Is(err, ErrNoCredential) || (err == nil && strings.TrimSpace(wiki) == "") {
		return nil
	}
	if err != nil {
		return fmt.Errorf("read the Confluence token of the selected profile: %w", err)
	}
	if err := store.Save(ConfluenceCredentialID(id), wiki); err != nil {
		return fmt.Errorf("save the Confluence token: %w", err)
	}
	return nil
}
