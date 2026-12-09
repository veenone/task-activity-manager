package reviewsession

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strconv"
	"strings"

	"agile-suite/core/confluence"
)

// Target is where a profile's review pages go: a space, and the page they sit
// under, or "" for the top of the space.
type Target struct {
	Space  string
	Parent string
}

// app names XTM in the questions confluence.Publish asks.
const app = "XTM"

// PageTitle is the title a closed session is published under. The close date
// tells apart the sessions of a review that recurs under one title.
func PageTitle(s Session) string {
	return fmt.Sprintf("Test review: %s (%s)", s.Title, day(s.ClosedAt))
}

// Publish writes a closed session to its Confluence page, one way. The first
// publish creates the page; later ones update it, and an Outcome with Ask set
// wrote nothing and waits for confirmed.
func (s *Service) Publish(ctx context.Context, pages confluence.Pages, to Target, profileID, id string, confirmed bool) (confluence.Outcome, error) {
	sess, err := s.Get(profileID, id)
	if err != nil {
		return confluence.Outcome{}, err
	}
	if sess.State != StateClosed {
		return confluence.Outcome{}, errors.New("close the review before publishing it")
	}
	pub := confluence.Publication{App: app, Space: to.Space, Parent: to.Parent, Title: PageTitle(sess), Body: sessionBody(sess)}
	var rec confluence.Record
	err = s.db.QueryRow(`SELECT confluence_page_id, confluence_version FROM review_session WHERE profile_id = ? AND id = ?`,
		profileID, id).Scan(&rec.ID, &rec.Version)
	if err != nil {
		return confluence.Outcome{}, fmt.Errorf("read the session's page: %w", err)
	}
	if rec.ID != "" {
		pub.Previous = &rec
	}
	out, written, err := confluence.Publish(ctx, pages, pub, confirmed)
	if err != nil || written == nil {
		return out, err
	}
	_, err = s.db.Exec(`UPDATE review_session SET confluence_page_id = ?, confluence_version = ? WHERE profile_id = ? AND id = ?`,
		written.ID, written.Version, profileID, id)
	return out, err
}

// PublishIndex writes an index page under title that links the page of each
// session in ids, in that order. Every session must have been published.
func (s *Service) PublishIndex(ctx context.Context, pages confluence.Pages, to Target, profileID, title string, ids []string, confirmed bool) (confluence.Outcome, error) {
	title = strings.TrimSpace(title)
	if title == "" {
		return confluence.Outcome{}, errors.New("an index page needs a title")
	}
	var sessions []Session
	var unpublished []string
	for _, id := range ids {
		sess, err := s.Get(profileID, id)
		if err != nil {
			return confluence.Outcome{}, err
		}
		if sess.ConfluencePageID == "" {
			unpublished = append(unpublished, sess.Title)
		}
		sessions = append(sessions, sess)
	}
	if len(unpublished) > 0 {
		return confluence.Outcome{}, fmt.Errorf("publish these sessions first: %s", strings.Join(unpublished, ", "))
	}
	pub := confluence.Publication{App: app, Space: to.Space, Parent: to.Parent, Title: title, Body: indexBody(sessions)}
	var rec confluence.Record
	err := s.db.QueryRow(`SELECT page_id, version FROM review_index_page WHERE profile_id = ? AND title = ?`,
		profileID, title).Scan(&rec.ID, &rec.Version)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return confluence.Outcome{}, fmt.Errorf("read the index page: %w", err)
	}
	if err == nil {
		pub.Previous = &rec
	}
	out, written, err := confluence.Publish(ctx, pages, pub, confirmed)
	if err != nil || written == nil {
		return out, err
	}
	_, err = s.db.Exec(`INSERT INTO review_index_page (profile_id, title, page_id, version, published_at)
		VALUES (?, ?, ?, ?, ?) ON CONFLICT (profile_id, title) DO UPDATE SET
		page_id = excluded.page_id, version = excluded.version, published_at = excluded.published_at`,
		profileID, title, written.ID, written.Version, now())
	return out, err
}

// ForgetPages drops every page the profile's sessions and index pages were
// published to. A new Confluence URL calls it: the old ids mean nothing there.
func (s *Service) ForgetPages(profileID string) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	for _, q := range []string{
		`UPDATE review_session SET confluence_page_id = '', confluence_version = 0 WHERE profile_id = ?`,
		`DELETE FROM review_index_page WHERE profile_id = ?`,
	} {
		if _, err := tx.Exec(q, profileID); err != nil {
			return fmt.Errorf("forget review pages: %w", err)
		}
	}
	return tx.Commit()
}

var esc = confluence.Escape

func sessionBody(s Session) string {
	var b strings.Builder
	b.WriteString("<table><tbody>")
	for _, kv := range [][2]string{
		{"Facilitator", s.Facilitator}, {"Participants", s.Participants},
		{"Test Plan", s.TargetPlan}, {"Closed", day(s.ClosedAt)},
	} {
		if kv[1] != "" {
			b.WriteString("<tr><th>" + kv[0] + "</th><td>" + esc(kv[1]) + "</td></tr>")
		}
	}
	b.WriteString("</tbody></table>")
	if s.Notes != "" {
		b.WriteString("<p>" + esc(s.Notes) + "</p>")
	}
	counts := map[string]int{}
	for _, it := range s.Items {
		counts[it.Decision]++
	}
	b.WriteString(fmt.Sprintf("<p>%d tests: %d approved, %d need rework, %d deferred, %d undecided.</p>",
		len(s.Items), counts[DecisionApprove], counts[DecisionRework], counts[DecisionDefer], counts[""]))
	b.WriteString("<table><tbody>")
	row(&b, "th", "Test", "Summary", "Status when scoped", "Decision", "Moved to", "Labels", "Fix versions", "Remarks", "Outcome")
	for _, it := range s.Items {
		row(&b, "td", it.TestKey, it.Summary, it.Status, decisionLabel[it.Decision], it.TargetStatus,
			strings.Join(it.Labels, ", "), strings.Join(it.FixVersions, ", "), it.Remarks, outcome(it))
	}
	b.WriteString("</tbody></table>")
	return b.String()
}

func indexBody(sessions []Session) string {
	var b strings.Builder
	b.WriteString("<table><tbody>")
	row(&b, "th", "Session", "Closed", "Facilitator", "Tests", "Approved", "Rework", "Deferred", "Undecided")
	for _, s := range sessions {
		counts := map[string]int{}
		for _, it := range s.Items {
			counts[it.Decision]++
		}
		link := `<ac:link><ri:page ri:content-title="` + esc(PageTitle(s)) + `" /></ac:link>`
		b.WriteString("<tr><td>" + link + "</td>")
		for _, v := range []string{day(s.ClosedAt), s.Facilitator, strconv.Itoa(len(s.Items)),
			strconv.Itoa(counts[DecisionApprove]), strconv.Itoa(counts[DecisionRework]),
			strconv.Itoa(counts[DecisionDefer]), strconv.Itoa(counts[""])} {
			b.WriteString("<td>" + esc(v) + "</td>")
		}
		b.WriteString("</tr>")
	}
	b.WriteString("</tbody></table>")
	return b.String()
}

func row(b *strings.Builder, cell string, values ...string) {
	b.WriteString("<tr>")
	for _, v := range values {
		b.WriteString("<" + cell + ">" + esc(v) + "</" + cell + ">")
	}
	b.WriteString("</tr>")
}

var decisionLabel = map[string]string{
	DecisionApprove: "Approved", DecisionRework: "Needs rework", DecisionDefer: "Deferred", "": "Undecided",
}

func outcome(it Item) string {
	switch {
	case it.ApplyError != "":
		return "Not queued: " + it.ApplyError
	case it.AppliedAt != "":
		return "Queued"
	default:
		return "No change"
	}
}

func day(stamp string) string {
	if len(stamp) >= 10 {
		return stamp[:10]
	}
	return stamp
}
