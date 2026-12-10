package profile

import (
	"errors"
	"log"
	"strings"
)

// SaveConfluence stores a profile's Confluence settings and, when one is given,
// its token; an empty token keeps the stored one. A token belongs to its
// server, so moving to another host needs a new token unless keep is set
// (CheckTokenMove, #714). Page ids belong to one URL, so any new URL calls
// forgetPages, which drops the pages the app recorded there. Clearing the URL
// forgets the pages and deletes the token too.
func (m *Manager) SaveConfluence(creds CredentialStore, profileID string, c ConfluenceConfig, token string, keep bool, forgetPages func() error) error {
	c.BaseURL, c.SpaceKey, token = strings.TrimSpace(c.BaseURL), strings.TrimSpace(c.SpaceKey), strings.TrimSpace(token)
	if c.BaseURL != "" && c.SpaceKey == "" {
		return errors.New("enter the space key the pages go to")
	}
	if token != "" && c.BaseURL == "" {
		return errors.New("enter the Confluence URL the token is for")
	}
	was, err := m.ConfluenceConfig(profileID)
	if err != nil {
		return err
	}
	moved := was.BaseURL != "" && strings.TrimRight(c.BaseURL, "/") != was.BaseURL
	if moved && c.BaseURL != "" {
		if err := CheckTokenMove(was.BaseURL, c.BaseURL, token, keep); err != nil {
			return err
		}
	}
	if err := m.SetConfluenceConfig(profileID, c); err != nil {
		return err
	}
	if moved {
		if err := forgetPages(); err != nil {
			return err
		}
		if c.BaseURL == "" {
			// The URL was cleared, so the token has nowhere to go.
			if err := creds.Delete(ConfluenceCredentialID(profileID)); err != nil {
				log.Printf("delete Confluence credentials for %s: %v", profileID, err)
			}
		}
	}
	if token == "" {
		return nil
	}
	return creds.Save(ConfluenceCredentialID(profileID), token)
}
