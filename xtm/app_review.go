package main

import (
	"fmt"
	"os"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"agile-suite/xtm/internal/reviewsession"
)

// Review sessions (#697). These adapt internal/reviewsession to Wails; the
// rules live there.

func (a *App) reviews() (*reviewsession.Service, error) {
	if err := a.requireStore(); err != nil {
		return nil, err
	}
	return reviewsession.New(a.store, a.repo), nil
}

// ListReviewSessions returns the profile's review sessions, newest first.
func (a *App) ListReviewSessions(profileID string) ([]reviewsession.Session, error) {
	svc, err := a.reviews()
	if err != nil {
		return []reviewsession.Session{}, err
	}
	return svc.List(profileID)
}

// GetReviewSession returns one review session with its items.
func (a *App) GetReviewSession(profileID, id string) (reviewsession.Session, error) {
	svc, err := a.reviews()
	if err != nil {
		return reviewsession.Session{}, err
	}
	return svc.Get(profileID, id)
}

// ReviewSessionDefaults returns the settings a new session starts from: those
// of the profile's most recent session.
func (a *App) ReviewSessionDefaults(profileID string) (reviewsession.Session, error) {
	svc, err := a.reviews()
	if err != nil {
		return reviewsession.Session{}, err
	}
	return svc.Defaults(profileID)
}

// CreateReviewSession stores a new draft session.
func (a *App) CreateReviewSession(profileID string, s reviewsession.Session) (reviewsession.Session, error) {
	svc, err := a.reviews()
	if err != nil {
		return reviewsession.Session{}, err
	}
	return svc.Create(profileID, s)
}

// UpdateReviewSession saves a session's settings while it is not closed.
func (a *App) UpdateReviewSession(profileID string, s reviewsession.Session) error {
	svc, err := a.reviews()
	if err != nil {
		return err
	}
	return svc.Update(profileID, s)
}

// DeleteReviewSession removes a session that has not been closed.
func (a *App) DeleteReviewSession(profileID, id string) error {
	svc, err := a.reviews()
	if err != nil {
		return err
	}
	return svc.Delete(profileID, id)
}

// AddTestsToReviewSession scopes tests into a session and reports the ones
// refused, with the reason.
func (a *App) AddTestsToReviewSession(profileID, id string, keys []string) (reviewsession.AddResult, error) {
	svc, err := a.reviews()
	if err != nil {
		return reviewsession.AddResult{Added: []string{}, Refused: []reviewsession.Refusal{}}, err
	}
	return svc.AddTests(profileID, id, keys)
}

// RemoveTestFromReviewSession takes a test out of a session.
func (a *App) RemoveTestFromReviewSession(profileID, id, key string) error {
	svc, err := a.reviews()
	if err != nil {
		return err
	}
	return svc.RemoveTest(profileID, id, key)
}

// StartReviewSession moves a draft session to running.
func (a *App) StartReviewSession(profileID, id string) error {
	svc, err := a.reviews()
	if err != nil {
		return err
	}
	return svc.Start(profileID, id)
}

// DecideReviewItem records the decision on one test of a running session.
func (a *App) DecideReviewItem(profileID, id, key string, d reviewsession.Decision) (reviewsession.Item, error) {
	svc, err := a.reviews()
	if err != nil {
		return reviewsession.Item{}, err
	}
	return svc.Decide(profileID, id, key, d)
}

// CloseReviewSession journals the session's decisions and closes it. Each
// target status is checked against the transitions the backend offers the
// test now; nothing reaches Jira until Commit.
func (a *App) CloseReviewSession(profileID, id string) (result reviewsession.CloseResult, err error) {
	defer recoverToError("CloseReviewSession", &err)
	svc, err := a.reviews()
	if err != nil {
		return reviewsession.CloseResult{Applied: []string{}, Skipped: []reviewsession.Refusal{}}, err
	}
	b, err := a.backendFor(profileID)
	if err != nil {
		return reviewsession.CloseResult{Applied: []string{}, Skipped: []reviewsession.Refusal{}}, err
	}
	return svc.Close(profileID, id, func(key, from, to string) (string, error) {
		if isLocalTestKey(key) {
			return "the test is not in Jira yet; commit it first", nil
		}
		ts, err := b.GetTransitions(a.ctx, key, from)
		if err != nil {
			return "", err
		}
		return reviewsession.TransitionReason(ts, from, to), nil
	})
}

// ExportReviewSessions writes the sessions to a user-chosen workbook. Returns
// the saved path, or "" when the user cancels.
func (a *App) ExportReviewSessions(profileID string, ids []string) (string, error) {
	svc, err := a.reviews()
	if err != nil {
		return "", err
	}
	path, err := a.askSavePath("Export review sessions to Excel", exportFilename("review-sessions.xlsx"),
		runtime.FileFilter{DisplayName: "Excel", Pattern: "*.xlsx"})
	if err != nil || path == "" {
		return "", err
	}
	data, err := svc.Export(profileID, ids)
	if err != nil {
		return "", err
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return "", fmt.Errorf("write export: %w", err)
	}
	return path, nil
}
