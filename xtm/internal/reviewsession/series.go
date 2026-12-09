package reviewsession

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"

	"agile-suite/xtm/internal/testrepo"
)

// Series is a template that sessions are started from, for reviews that
// recur. Filter is a JSON testrepo.Query naming the tests a session starts
// with; the rest are the session's defaults. Changing a series affects the
// sessions started after, not the ones before.
type Series struct {
	ID                 string          `json:"id"`
	Title              string          `json:"title"`
	Cadence            string          `json:"cadence"`
	Filter             string          `json:"filter"`
	Facilitator        string          `json:"facilitator"`
	Participants       string          `json:"participants"`
	EligibleStatuses   []string        `json:"eligibleStatuses"`
	TargetPlan         string          `json:"targetPlan"`
	ApproveStatus      string          `json:"approveStatus"`
	ApproveLabels      []string        `json:"approveLabels"`
	ApproveFixVersions []string        `json:"approveFixVersions"`
	ReworkStatus       string          `json:"reworkStatus"`
	ReworkLabel        string          `json:"reworkLabel"`
	CreatedAt          string          `json:"createdAt"`
	UpdatedAt          string          `json:"updatedAt"`
	SessionCount       int             `json:"sessionCount"`
	Sessions           []SeriesSession `json:"sessions"`
}

// SeriesSession is one session of a series with its decisions counted, for
// the series' history. Undecided covers items with no decision yet.
type SeriesSession struct {
	ID        string `json:"id"`
	Title     string `json:"title"`
	State     string `json:"state"`
	CreatedAt string `json:"createdAt"`
	ClosedAt  string `json:"closedAt"`
	Items     int    `json:"items"`
	Approved  int    `json:"approved"`
	Rework    int    `json:"rework"`
	Deferred  int    `json:"deferred"`
	Undecided int    `json:"undecided"`
}

const seriesColumns = `id, title, cadence, filter, facilitator, participants, eligible_statuses,
	target_plan, approve_status, approve_labels, approve_fix_versions, rework_status,
	rework_label, created_at, updated_at`

func scanSeries(row interface{ Scan(...any) error }) (Series, error) {
	var s Series
	var eligible, labels, fixVersions string
	err := row.Scan(&s.ID, &s.Title, &s.Cadence, &s.Filter, &s.Facilitator, &s.Participants, &eligible,
		&s.TargetPlan, &s.ApproveStatus, &labels, &fixVersions, &s.ReworkStatus, &s.ReworkLabel,
		&s.CreatedAt, &s.UpdatedAt)
	s.EligibleStatuses, s.ApproveLabels, s.ApproveFixVersions =
		decodeList(eligible), decodeList(labels), decodeList(fixVersions)
	s.Sessions = []SeriesSession{}
	return s, err
}

// checkSeries trims the title and refuses a blank one or a filter that is not
// a JSON object.
func checkSeries(in *Series) error {
	in.Title = strings.TrimSpace(in.Title)
	if in.Title == "" {
		return errors.New("a review series needs a title")
	}
	if strings.TrimSpace(in.Filter) == "" {
		in.Filter = "{}"
	}
	var q testrepo.Query
	if err := json.Unmarshal([]byte(in.Filter), &q); err != nil {
		return fmt.Errorf("the series filter is not valid: %w", err)
	}
	return nil
}

// CreateSeries stores a new series and returns it with its id.
func (s *Service) CreateSeries(profileID string, in Series) (Series, error) {
	if err := checkSeries(&in); err != nil {
		return Series{}, err
	}
	in.ID, in.CreatedAt = uuid.NewString(), now()
	_, err := s.db.Exec(`INSERT INTO review_series (profile_id, `+seriesColumns+`)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '')`,
		profileID, in.ID, in.Title, in.Cadence, in.Filter, in.Facilitator, in.Participants,
		encodeList(in.EligibleStatuses), in.TargetPlan, in.ApproveStatus,
		encodeList(in.ApproveLabels), encodeList(in.ApproveFixVersions),
		in.ReworkStatus, in.ReworkLabel, in.CreatedAt)
	if err != nil {
		return Series{}, fmt.Errorf("create review series: %w", err)
	}
	return s.GetSeries(profileID, in.ID)
}

// UpdateSeries saves a series. Sessions already started from it keep their own
// settings.
func (s *Service) UpdateSeries(profileID string, in Series) error {
	if err := checkSeries(&in); err != nil {
		return err
	}
	res, err := s.db.Exec(`UPDATE review_series SET title = ?, cadence = ?, filter = ?, facilitator = ?,
		participants = ?, eligible_statuses = ?, target_plan = ?, approve_status = ?, approve_labels = ?,
		approve_fix_versions = ?, rework_status = ?, rework_label = ?, updated_at = ?
		WHERE profile_id = ? AND id = ?`,
		in.Title, in.Cadence, in.Filter, in.Facilitator, in.Participants, encodeList(in.EligibleStatuses),
		in.TargetPlan, in.ApproveStatus, encodeList(in.ApproveLabels), encodeList(in.ApproveFixVersions),
		in.ReworkStatus, in.ReworkLabel, now(), profileID, in.ID)
	if err != nil {
		return fmt.Errorf("update review series: %w", err)
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return fmt.Errorf("review series %s not found", in.ID)
	}
	return nil
}

// DeleteSeries removes a series. Its sessions stay, as ad hoc sessions.
func (s *Service) DeleteSeries(profileID, id string) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	for _, q := range []string{
		`UPDATE review_session SET series_id = '' WHERE profile_id = ? AND series_id = ?`,
		`DELETE FROM review_series WHERE profile_id = ? AND id = ?`,
	} {
		if _, err := tx.Exec(q, profileID, id); err != nil {
			return fmt.Errorf("delete review series: %w", err)
		}
	}
	return tx.Commit()
}

// ListSeries returns the profile's series, newest first, with the number of
// sessions each has started and no session detail.
func (s *Service) ListSeries(profileID string) ([]Series, error) {
	rows, err := s.db.Query(`SELECT `+seriesColumns+`,
		(SELECT COUNT(*) FROM review_session r WHERE r.profile_id = s.profile_id AND r.series_id = s.id)
		FROM review_series s WHERE profile_id = ? ORDER BY created_at DESC, rowid DESC`, profileID)
	if err != nil {
		return nil, fmt.Errorf("list review series: %w", err)
	}
	defer rows.Close()
	out := []Series{}
	for rows.Next() {
		var n int
		ser, err := scanSeries(seriesWithCount{rows, &n})
		if err != nil {
			return nil, fmt.Errorf("read review series: %w", err)
		}
		ser.SessionCount = n
		out = append(out, ser)
	}
	return out, rows.Err()
}

type seriesWithCount struct {
	rows  *sql.Rows
	count *int
}

func (s seriesWithCount) Scan(dest ...any) error { return s.rows.Scan(append(dest, s.count)...) }

// GetSeries returns one series with its sessions, oldest first, each with its
// decisions counted.
func (s *Service) GetSeries(profileID, id string) (Series, error) {
	ser, err := scanSeries(s.db.QueryRow(
		`SELECT `+seriesColumns+` FROM review_series WHERE profile_id = ? AND id = ?`, profileID, id))
	if errors.Is(err, sql.ErrNoRows) {
		return Series{}, fmt.Errorf("review series %s not found", id)
	}
	if err != nil {
		return Series{}, fmt.Errorf("read review series: %w", err)
	}
	rows, err := s.db.Query(`SELECT r.id, r.title, r.state, r.created_at, r.closed_at,
		COUNT(i.test_key),
		COALESCE(SUM(i.decision = 'approve'), 0), COALESCE(SUM(i.decision = 'rework'), 0),
		COALESCE(SUM(i.decision = 'defer'), 0), COALESCE(SUM(i.decision = ''), 0)
		FROM review_session r LEFT JOIN review_item i ON i.profile_id = r.profile_id AND i.session_id = r.id
		WHERE r.profile_id = ? AND r.series_id = ?
		GROUP BY r.id ORDER BY r.created_at, r.rowid`, profileID, id)
	if err != nil {
		return Series{}, fmt.Errorf("read the series' sessions: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var ss SeriesSession
		if err := rows.Scan(&ss.ID, &ss.Title, &ss.State, &ss.CreatedAt, &ss.ClosedAt,
			&ss.Items, &ss.Approved, &ss.Rework, &ss.Deferred, &ss.Undecided); err != nil {
			return Series{}, err
		}
		ser.Sessions = append(ser.Sessions, ss)
	}
	ser.SessionCount = len(ser.Sessions)
	return ser, rows.Err()
}

// StartFromSeries creates a draft session from the series' defaults and adds
// the tests its filter matches, refusing those the series does not review. An
// empty title becomes the series' title and today's date.
func (s *Service) StartFromSeries(profileID, seriesID, title string) (Session, AddResult, error) {
	ser, err := s.GetSeries(profileID, seriesID)
	if err != nil {
		return Session{}, AddResult{}, err
	}
	var q testrepo.Query
	if err := json.Unmarshal([]byte(ser.Filter), &q); err != nil {
		return Session{}, AddResult{}, fmt.Errorf("the series filter is not valid: %w", err)
	}
	q.Limit, q.Offset = 0, 0
	keys, err := s.repo.ListMatchingKeys(profileID, q)
	if err != nil {
		return Session{}, AddResult{}, fmt.Errorf("find the series' tests: %w", err)
	}
	if strings.TrimSpace(title) == "" {
		title = ser.Title + " " + time.Now().Format("2006-01-02")
	}
	sess, err := s.Create(profileID, Session{
		Title: title, SeriesID: ser.ID, Facilitator: ser.Facilitator, Participants: ser.Participants,
		EligibleStatuses: ser.EligibleStatuses, TargetPlan: ser.TargetPlan, ApproveStatus: ser.ApproveStatus,
		ApproveLabels: ser.ApproveLabels, ApproveFixVersions: ser.ApproveFixVersions,
		ReworkStatus: ser.ReworkStatus, ReworkLabel: ser.ReworkLabel,
	})
	if err != nil {
		return Session{}, AddResult{}, err
	}
	res, err := s.AddTests(profileID, sess.ID, keys)
	if err != nil {
		return sess, AddResult{}, err
	}
	sess, err = s.Get(profileID, sess.ID)
	return sess, res, err
}
