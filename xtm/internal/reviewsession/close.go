package reviewsession

import (
	"errors"
	"fmt"
	"slices"
	"strings"

	"agile-suite/xtm/internal/backend"
)

// TransitionCheck says whether a test can move from one status to another
// without more input. It returns "" when it can, or the reason it cannot (no
// such transition, or one that asks for fields). An error means the check
// itself failed, and Close then changes nothing.
type TransitionCheck func(testKey, fromStatus, toStatus string) (reason string, err error)

// CloseResult lists the tests whose decisions were journalled and those that
// were not, with the reason.
type CloseResult struct {
	Applied []string  `json:"applied"`
	Skipped []Refusal `json:"skipped"`
}

// Close journals every approve and rework decision of a running session and
// closes it. A test whose status has moved since it was scoped, or whose
// target status the check refuses, is skipped and listed. Deferred and
// undecided items change nothing. All checks run before the first write, so
// a failed check leaves the session running and the journal untouched.
func (s *Service) Close(profileID, sessionID string, check TransitionCheck) (CloseResult, error) {
	res := CloseResult{Applied: []string{}, Skipped: []Refusal{}}
	sess, err := s.openSession(profileID, sessionID)
	if err != nil {
		return res, err
	}
	if sess.State != StateRunning {
		return res, errors.New("start the review before closing it")
	}

	type planned struct {
		item    Item
		current []string // labels, fix versions now on the test
		fix     []string
		move    bool
	}
	var plan []planned
	skip := map[string]string{}
	for _, it := range sess.Items {
		if it.Decision != DecisionApprove && it.Decision != DecisionRework {
			continue
		}
		test, err := s.repo.GetTest(profileID, it.TestKey)
		if err != nil {
			skip[it.TestKey] = "not in this profile's synced tests any more"
			continue
		}
		if test.Status != it.Status {
			skip[it.TestKey] = fmt.Sprintf("status changed from %s to %s since it was scoped", it.Status, test.Status)
			continue
		}
		move := it.TargetStatus != "" && it.TargetStatus != test.Status
		if move {
			reason, err := check(it.TestKey, test.Status, it.TargetStatus)
			if err != nil {
				return res, fmt.Errorf("check the transitions of %s: %w", it.TestKey, err)
			}
			if reason != "" {
				skip[it.TestKey] = reason
				continue
			}
		}
		plan = append(plan, planned{item: it, current: test.Labels, fix: test.FixVersions, move: move})
	}

	applied := map[string]bool{}
	for _, p := range plan {
		if err := s.apply(profileID, sess, p.item, p.current, p.fix, p.move); err != nil {
			skip[p.item.TestKey] = "could not be journalled: " + err.Error()
			continue
		}
		applied[p.item.TestKey] = true
	}
	return res, s.finishClose(profileID, sess, applied, skip, &res)
}

// apply journals one item's outcome through the same repository calls the
// rest of XTM uses, so Commit sends it like any other edit.
func (s *Service) apply(profileID string, sess Session, it Item, labels, fix []string, move bool) error {
	key := it.TestKey
	if move {
		if err := s.repo.TransitionTest(profileID, key, it.TargetStatus); err != nil {
			return err
		}
	}
	if add := missing(labels, it.Labels); len(add) > 0 {
		r, err := s.repo.BulkEditLabels(profileID, []string{key}, add, nil)
		if err != nil {
			return err
		}
		if len(r.Failed) > 0 {
			return errors.New(r.Failed[0].Error)
		}
	}
	if add := missing(fix, it.FixVersions); len(add) > 0 {
		if err := s.repo.EditTestField(profileID, key, "fix_versions", encodeList(append(slices.Clone(fix), add...))); err != nil {
			return err
		}
	}
	verdict := "approved"
	if it.Decision == DecisionRework {
		verdict = "rejected"
	}
	if err := s.repo.SetTestReview(profileID, key, verdict, sess.Facilitator, it.Remarks); err != nil {
		return err
	}
	if it.Decision == DecisionApprove && sess.TargetPlan != "" {
		if _, err := s.repo.AllocateTests(profileID, sess.TargetPlan, []string{key}); err != nil {
			return err
		}
	}
	return nil
}

// finishClose records each item's outcome and closes the session.
func (s *Service) finishClose(profileID string, sess Session, applied map[string]bool, skip map[string]string, res *CloseResult) error {
	at := now()
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	for _, it := range sess.Items {
		appliedAt, reason := "", skip[it.TestKey]
		switch {
		case applied[it.TestKey]:
			appliedAt = at
			res.Applied = append(res.Applied, it.TestKey)
		case reason != "":
			res.Skipped = append(res.Skipped, Refusal{it.TestKey, reason})
		default:
			continue
		}
		if _, err := tx.Exec(`UPDATE review_item SET applied_at = ?, apply_error = ?
			WHERE profile_id = ? AND session_id = ? AND test_key = ?`,
			appliedAt, reason, profileID, sess.ID, it.TestKey); err != nil {
			return fmt.Errorf("record outcome of %s: %w", it.TestKey, err)
		}
	}
	if _, err := tx.Exec(`UPDATE review_session SET state = ?, closed_at = ?, updated_at = ?
		WHERE profile_id = ? AND id = ?`, StateClosed, at, at, profileID, sess.ID); err != nil {
		return fmt.Errorf("close review session: %w", err)
	}
	return tx.Commit()
}

// missing returns the values of want that have lacks. The comparison is
// exact because Jira labels and version names are case-sensitive.
func missing(have, want []string) []string {
	var out []string
	for _, v := range want {
		v = strings.TrimSpace(v)
		if v != "" && !slices.Contains(have, v) && !slices.Contains(out, v) {
			out = append(out, v)
		}
	}
	return out
}

// TransitionReason says why a test in status from cannot move to status to
// using the transitions the backend offers, or "" when it can. A transition
// with a required field needs a screen Close cannot fill, so it is refused.
func TransitionReason(ts []backend.Transition, from, to string) string {
	for _, t := range ts {
		if !strings.EqualFold(t.To, to) {
			continue
		}
		var required []string
		for _, f := range t.Fields {
			if f.Required {
				required = append(required, f.Name)
			}
		}
		if len(required) > 0 {
			return fmt.Sprintf("the transition to %s asks for %s; move this test from its own page",
				to, strings.Join(required, ", "))
		}
		return ""
	}
	return fmt.Sprintf("no transition from %s to %s", from, to)
}
