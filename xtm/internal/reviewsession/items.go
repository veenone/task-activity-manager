package reviewsession

import (
	"cmp"
	"errors"
	"fmt"
	"slices"
	"strings"
)

// Decisions a review item can carry. An item with none is treated as
// deferred when the session closes.
const (
	DecisionApprove = "approve"
	DecisionRework  = "rework"
	DecisionDefer   = "defer"
)

// Item is one test in a session. Summary and Status are a snapshot taken when
// the test was scoped.
type Item struct {
	TestKey      string   `json:"testKey"`
	Rank         int      `json:"rank"`
	Summary      string   `json:"summary"`
	Status       string   `json:"status"`
	Decision     string   `json:"decision"`
	TargetStatus string   `json:"targetStatus"`
	Labels       []string `json:"labels"`
	FixVersions  []string `json:"fixVersions"`
	Remarks      string   `json:"remarks"`
	DecidedAt    string   `json:"decidedAt"`
	AppliedAt    string   `json:"appliedAt"`
	ApplyError   string   `json:"applyError"`
}

// Decision is what the run view records for one item. A nil list or an empty
// target status takes the session's default for the decision; an empty,
// non-nil list means none.
type Decision struct {
	Decision     string   `json:"decision"`
	TargetStatus string   `json:"targetStatus"`
	Labels       []string `json:"labels"`
	FixVersions  []string `json:"fixVersions"`
	Remarks      string   `json:"remarks"`
}

// Refusal names a test that was not taken and why.
type Refusal struct {
	Key    string `json:"key"`
	Reason string `json:"reason"`
}

// AddResult reports which tests joined a session and which were refused.
type AddResult struct {
	Added   []string  `json:"added"`
	Refused []Refusal `json:"refused"`
}

func (s *Service) items(profileID, sessionID string) ([]Item, error) {
	rows, err := s.db.Query(`SELECT test_key, rank, summary, status, decision, target_status,
		labels, fix_versions, remarks, decided_at, applied_at, apply_error
		FROM review_item WHERE profile_id = ? AND session_id = ? ORDER BY rank, test_key`,
		profileID, sessionID)
	if err != nil {
		return nil, fmt.Errorf("list review items: %w", err)
	}
	defer rows.Close()
	out := []Item{}
	for rows.Next() {
		var it Item
		var labels, fixVersions string
		if err := rows.Scan(&it.TestKey, &it.Rank, &it.Summary, &it.Status, &it.Decision,
			&it.TargetStatus, &labels, &fixVersions, &it.Remarks, &it.DecidedAt,
			&it.AppliedAt, &it.ApplyError); err != nil {
			return nil, fmt.Errorf("read review item: %w", err)
		}
		it.Labels, it.FixVersions = decodeList(labels), decodeList(fixVersions)
		out = append(out, it)
	}
	return out, rows.Err()
}

// AddTests scopes tests into a session that is not closed. A test the
// profile does not hold, or whose status the session does not accept, is
// refused with the reason; one already in the session is left as it is.
func (s *Service) AddTests(profileID, sessionID string, keys []string) (AddResult, error) {
	res := AddResult{Added: []string{}, Refused: []Refusal{}}
	sess, err := s.openSession(profileID, sessionID)
	if err != nil {
		return res, err
	}
	rank := 0
	present := map[string]bool{}
	for _, it := range sess.Items {
		present[it.TestKey] = true
		rank = max(rank, it.Rank)
	}
	for _, key := range keys {
		key = strings.TrimSpace(key)
		if key == "" || present[key] {
			continue
		}
		test, err := s.repo.GetTest(profileID, key)
		if err != nil {
			res.Refused = append(res.Refused, Refusal{key, "not in this profile's synced tests"})
			continue
		}
		if len(sess.EligibleStatuses) > 0 && !slices.Contains(sess.EligibleStatuses, test.Status) {
			res.Refused = append(res.Refused, Refusal{key, fmt.Sprintf(
				"status %s is not one this session reviews (%s)", test.Status, strings.Join(sess.EligibleStatuses, ", "))})
			continue
		}
		rank++
		if _, err := s.db.Exec(`INSERT INTO review_item (profile_id, session_id, test_key, rank, summary, status)
			VALUES (?, ?, ?, ?, ?, ?)`, profileID, sessionID, key, rank, test.Summary, test.Status); err != nil {
			return res, fmt.Errorf("add %s to review session: %w", key, err)
		}
		present[key] = true
		res.Added = append(res.Added, key)
	}
	return res, nil
}

// RemoveTest takes a test out of a session that is not closed.
func (s *Service) RemoveTest(profileID, sessionID, key string) error {
	if _, err := s.openSession(profileID, sessionID); err != nil {
		return err
	}
	_, err := s.db.Exec(`DELETE FROM review_item WHERE profile_id = ? AND session_id = ? AND test_key = ?`,
		profileID, sessionID, key)
	return err
}

// Start moves a draft session with at least one test to running.
func (s *Service) Start(profileID, sessionID string) error {
	sess, err := s.openSession(profileID, sessionID)
	if err != nil {
		return err
	}
	if len(sess.Items) == 0 {
		return errors.New("add at least one test before starting the review")
	}
	_, err = s.db.Exec(`UPDATE review_session SET state = ?, updated_at = ? WHERE profile_id = ? AND id = ?`,
		StateRunning, now(), profileID, sessionID)
	return err
}

// Decide records the decision on one item of a running session, filling what
// the decision leaves out from the session's defaults. It can be changed
// until the session closes.
func (s *Service) Decide(profileID, sessionID, key string, d Decision) (Item, error) {
	sess, err := s.openSession(profileID, sessionID)
	if err != nil {
		return Item{}, err
	}
	if sess.State != StateRunning {
		return Item{}, errors.New("start the review before recording decisions")
	}
	switch d.Decision {
	case DecisionApprove:
		d.TargetStatus = cmp.Or(d.TargetStatus, sess.ApproveStatus)
		d.Labels = orDefault(d.Labels, sess.ApproveLabels)
		d.FixVersions = orDefault(d.FixVersions, sess.ApproveFixVersions)
	case DecisionRework:
		d.TargetStatus = cmp.Or(d.TargetStatus, sess.ReworkStatus)
		rework := []string{}
		if sess.ReworkLabel != "" {
			rework = []string{sess.ReworkLabel}
		}
		d.Labels, d.FixVersions = orDefault(d.Labels, rework), []string{}
	case DecisionDefer, "":
		d.TargetStatus, d.Labels, d.FixVersions = "", []string{}, []string{}
	default:
		return Item{}, fmt.Errorf("unknown review decision %q", d.Decision)
	}
	decidedAt := ""
	if d.Decision != "" {
		decidedAt = now()
	}
	r, err := s.db.Exec(`UPDATE review_item SET decision = ?, target_status = ?, labels = ?,
		fix_versions = ?, remarks = ?, decided_at = ?
		WHERE profile_id = ? AND session_id = ? AND test_key = ?`,
		d.Decision, d.TargetStatus, encodeList(d.Labels), encodeList(d.FixVersions),
		d.Remarks, decidedAt, profileID, sessionID, key)
	if err != nil {
		return Item{}, fmt.Errorf("record decision on %s: %w", key, err)
	}
	if n, _ := r.RowsAffected(); n == 0 {
		return Item{}, fmt.Errorf("%s is not in this review session", key)
	}
	items, err := s.items(profileID, sessionID)
	if err != nil {
		return Item{}, err
	}
	i := slices.IndexFunc(items, func(it Item) bool { return it.TestKey == key })
	return items[i], nil
}

func orDefault(v, fallback []string) []string {
	if v == nil {
		return fallback
	}
	return v
}
