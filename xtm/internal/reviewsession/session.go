// Package reviewsession runs review sessions (#697): a test leader scopes a
// set of tests, walks through them recording a decision per test, and closes
// the session, which turns every decision into pending changes at once.
// Nothing here talks to Jira; Close writes through the testrepo journal and
// the user's Commit sends it.
package reviewsession

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"

	"agile-suite/xtm/internal/store"
	"agile-suite/xtm/internal/testrepo"
)

// Session states. A draft is being scoped, a running session takes
// decisions, and a closed one is read only.
const (
	StateDraft   = "draft"
	StateRunning = "running"
	StateClosed  = "closed"
)

// Session is a review session's header, with its items when read by Get.
type Session struct {
	ID                 string   `json:"id"`
	Title              string   `json:"title"`
	State              string   `json:"state"`
	Facilitator        string   `json:"facilitator"`
	Participants       string   `json:"participants"`
	EligibleStatuses   []string `json:"eligibleStatuses"`
	TargetPlan         string   `json:"targetPlan"`
	ApproveStatus      string   `json:"approveStatus"`
	ApproveLabels      []string `json:"approveLabels"`
	ApproveFixVersions []string `json:"approveFixVersions"`
	ReworkStatus       string   `json:"reworkStatus"`
	ReworkLabel        string   `json:"reworkLabel"`
	Notes              string   `json:"notes"`
	CreatedAt          string   `json:"createdAt"`
	UpdatedAt          string   `json:"updatedAt"`
	ClosedAt           string   `json:"closedAt"`
	// ConfluencePageID is the page a closed session was published to, or "".
	ConfluencePageID string `json:"confluencePageId"`
	// SeriesID is the series the session was started from, or "".
	SeriesID     string `json:"seriesId"`
	ItemCount    int    `json:"itemCount"`
	DecidedCount int    `json:"decidedCount"`
	Items        []Item `json:"items"`
}

// Service reads and writes review sessions for every profile.
type Service struct {
	db   *sql.DB
	repo *testrepo.Repository
}

// New returns a Service over the store; repo is what Close journals through.
func New(st *store.Store, repo *testrepo.Repository) *Service {
	return &Service{db: st.DB(), repo: repo}
}

var errClosed = errors.New("the review session is closed")

func now() string { return time.Now().UTC().Format(time.RFC3339) }

func encodeList(v []string) string {
	if v == nil {
		v = []string{}
	}
	b, _ := json.Marshal(v)
	return string(b)
}

func decodeList(s string) []string {
	out := []string{}
	_ = json.Unmarshal([]byte(s), &out)
	return out
}

const sessionColumns = `id, title, state, facilitator, participants, eligible_statuses,
	target_plan, approve_status, approve_labels, approve_fix_versions, rework_status,
	rework_label, notes, created_at, updated_at, closed_at, confluence_page_id, series_id`

func scanSession(row interface{ Scan(...any) error }) (Session, error) {
	var s Session
	var eligible, labels, fixVersions string
	err := row.Scan(&s.ID, &s.Title, &s.State, &s.Facilitator, &s.Participants, &eligible,
		&s.TargetPlan, &s.ApproveStatus, &labels, &fixVersions, &s.ReworkStatus,
		&s.ReworkLabel, &s.Notes, &s.CreatedAt, &s.UpdatedAt, &s.ClosedAt, &s.ConfluencePageID, &s.SeriesID)
	s.EligibleStatuses, s.ApproveLabels, s.ApproveFixVersions =
		decodeList(eligible), decodeList(labels), decodeList(fixVersions)
	s.Items = []Item{}
	return s, err
}

// Defaults returns the settings of the profile's most recent session, without
// its title, id or state, for a new session to start from. A profile with no
// session gets empty settings.
func (s *Service) Defaults(profileID string) (Session, error) {
	latest, err := scanSession(s.db.QueryRow(
		`SELECT `+sessionColumns+` FROM review_session WHERE profile_id = ?
		 ORDER BY created_at DESC, rowid DESC LIMIT 1`, profileID))
	if errors.Is(err, sql.ErrNoRows) {
		return Session{EligibleStatuses: []string{}, ApproveLabels: []string{}, ApproveFixVersions: []string{}, Items: []Item{}}, nil
	}
	if err != nil {
		return Session{}, fmt.Errorf("read review defaults: %w", err)
	}
	latest.ID, latest.Title, latest.State, latest.Notes = "", "", "", ""
	latest.CreatedAt, latest.UpdatedAt, latest.ClosedAt, latest.ConfluencePageID, latest.SeriesID = "", "", "", "", ""
	return latest, nil
}

// Create stores a new draft session and returns it with its id.
func (s *Service) Create(profileID string, in Session) (Session, error) {
	in.Title = strings.TrimSpace(in.Title)
	if in.Title == "" {
		return Session{}, errors.New("a review session needs a title")
	}
	in.ID, in.State, in.CreatedAt = uuid.NewString(), StateDraft, now()
	_, err := s.db.Exec(`INSERT INTO review_session (profile_id, `+sessionColumns+`)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', '', ?)`,
		profileID, in.ID, in.Title, in.State, in.Facilitator, in.Participants,
		encodeList(in.EligibleStatuses), in.TargetPlan, in.ApproveStatus,
		encodeList(in.ApproveLabels), encodeList(in.ApproveFixVersions),
		in.ReworkStatus, in.ReworkLabel, in.Notes, in.CreatedAt, in.SeriesID)
	if err != nil {
		return Session{}, fmt.Errorf("create review session: %w", err)
	}
	return s.Get(profileID, in.ID)
}

// Update saves a session's header. Its state and items are not touched.
func (s *Service) Update(profileID string, in Session) error {
	in.Title = strings.TrimSpace(in.Title)
	if in.Title == "" {
		return errors.New("a review session needs a title")
	}
	if _, err := s.openSession(profileID, in.ID); err != nil {
		return err
	}
	_, err := s.db.Exec(`UPDATE review_session SET title = ?, facilitator = ?, participants = ?,
		eligible_statuses = ?, target_plan = ?, approve_status = ?, approve_labels = ?,
		approve_fix_versions = ?, rework_status = ?, rework_label = ?, notes = ?, updated_at = ?
		WHERE profile_id = ? AND id = ?`,
		in.Title, in.Facilitator, in.Participants, encodeList(in.EligibleStatuses), in.TargetPlan,
		in.ApproveStatus, encodeList(in.ApproveLabels), encodeList(in.ApproveFixVersions),
		in.ReworkStatus, in.ReworkLabel, in.Notes, now(), profileID, in.ID)
	if err != nil {
		return fmt.Errorf("update review session: %w", err)
	}
	return nil
}

// Delete removes a session that has not been closed, with its items. A closed
// session is the record of a review and stays.
func (s *Service) Delete(profileID, id string) error {
	if _, err := s.openSession(profileID, id); err != nil {
		return err
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	for _, q := range []string{
		`DELETE FROM review_item WHERE profile_id = ? AND session_id = ?`,
		`DELETE FROM review_session WHERE profile_id = ? AND id = ?`,
	} {
		if _, err := tx.Exec(q, profileID, id); err != nil {
			return fmt.Errorf("delete review session: %w", err)
		}
	}
	return tx.Commit()
}

// List returns the profile's sessions, newest first, with item counts and no
// items.
func (s *Service) List(profileID string) ([]Session, error) {
	rows, err := s.db.Query(`SELECT `+sessionColumns+`,
		(SELECT COUNT(*) FROM review_item i WHERE i.profile_id = r.profile_id AND i.session_id = r.id),
		(SELECT COUNT(*) FROM review_item i WHERE i.profile_id = r.profile_id AND i.session_id = r.id AND i.decision <> '')
		FROM review_session r WHERE profile_id = ? ORDER BY created_at DESC, rowid DESC`, profileID)
	if err != nil {
		return nil, fmt.Errorf("list review sessions: %w", err)
	}
	defer rows.Close()
	out := []Session{}
	for rows.Next() {
		var counts [2]int
		sess, err := scanSession(scanWithCounts{rows, &counts})
		if err != nil {
			return nil, fmt.Errorf("read review session: %w", err)
		}
		sess.ItemCount, sess.DecidedCount = counts[0], counts[1]
		out = append(out, sess)
	}
	return out, rows.Err()
}

// scanWithCounts appends the two count columns to a session scan.
type scanWithCounts struct {
	rows   *sql.Rows
	counts *[2]int
}

func (s scanWithCounts) Scan(dest ...any) error {
	return s.rows.Scan(append(dest, &s.counts[0], &s.counts[1])...)
}

// Get returns one session with its items in scope order.
func (s *Service) Get(profileID, id string) (Session, error) {
	sess, err := scanSession(s.db.QueryRow(
		`SELECT `+sessionColumns+` FROM review_session WHERE profile_id = ? AND id = ?`, profileID, id))
	if errors.Is(err, sql.ErrNoRows) {
		return Session{}, fmt.Errorf("review session %s not found", id)
	}
	if err != nil {
		return Session{}, fmt.Errorf("read review session: %w", err)
	}
	if sess.Items, err = s.items(profileID, id); err != nil {
		return Session{}, err
	}
	sess.ItemCount = len(sess.Items)
	for _, it := range sess.Items {
		if it.Decision != "" {
			sess.DecidedCount++
		}
	}
	return sess, nil
}

// openSession returns a session that can still change, or why it cannot.
func (s *Service) openSession(profileID, id string) (Session, error) {
	sess, err := s.Get(profileID, id)
	if err != nil {
		return Session{}, err
	}
	if sess.State == StateClosed {
		return Session{}, errClosed
	}
	return sess, nil
}
