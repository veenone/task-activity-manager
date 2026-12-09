package main

import "agile-suite/xtm/internal/reviewsession"

// Review series (#697 Phase 3): templates that sessions are started from.
// These adapt internal/reviewsession to Wails.

// SeriesStart is a session started from a series, with the tests its filter
// matched that the series does not review.
type SeriesStart struct {
	Session reviewsession.Session   `json:"session"`
	Refused []reviewsession.Refusal `json:"refused"`
}

// ListReviewSeries returns the profile's series, newest first.
func (a *App) ListReviewSeries(profileID string) ([]reviewsession.Series, error) {
	svc, err := a.reviews()
	if err != nil {
		return []reviewsession.Series{}, err
	}
	return svc.ListSeries(profileID)
}

// GetReviewSeries returns one series with its sessions and their decision
// counts.
func (a *App) GetReviewSeries(profileID, id string) (reviewsession.Series, error) {
	svc, err := a.reviews()
	if err != nil {
		return reviewsession.Series{}, err
	}
	return svc.GetSeries(profileID, id)
}

// CreateReviewSeries stores a new series.
func (a *App) CreateReviewSeries(profileID string, in reviewsession.Series) (reviewsession.Series, error) {
	svc, err := a.reviews()
	if err != nil {
		return reviewsession.Series{}, err
	}
	return svc.CreateSeries(profileID, in)
}

// UpdateReviewSeries saves a series. Sessions already started from it keep
// their settings.
func (a *App) UpdateReviewSeries(profileID string, in reviewsession.Series) error {
	svc, err := a.reviews()
	if err != nil {
		return err
	}
	return svc.UpdateSeries(profileID, in)
}

// DeleteReviewSeries removes a series; its sessions stay.
func (a *App) DeleteReviewSeries(profileID, id string) error {
	svc, err := a.reviews()
	if err != nil {
		return err
	}
	return svc.DeleteSeries(profileID, id)
}

// StartReviewFromSeries creates a draft session from a series and scopes it
// with the series' filter. An empty title is the series' title and today.
func (a *App) StartReviewFromSeries(profileID, seriesID, title string) (SeriesStart, error) {
	svc, err := a.reviews()
	if err != nil {
		return SeriesStart{}, err
	}
	sess, res, err := svc.StartFromSeries(profileID, seriesID, title)
	return SeriesStart{Session: sess, Refused: res.Refused}, err
}
