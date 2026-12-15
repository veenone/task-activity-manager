package worklogpage

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"agile-suite/tam/internal/backend"
)

// Tally is what bringing the pages and Jira back together found and did, for
// the days asked about. The two totals are equal once every page entry is in
// Jira; Failed holds the ones that cannot go to Jira, each named with the
// reason, and Missing the ones that could but were not among the approved.
type Tally struct {
	OnPage      int      `json:"onPage"`
	InJira      int      `json:"inJira"`
	Added       int      `json:"added"`
	Failed      []string `json:"failed"`
	PageSeconds int      `json:"pageSeconds"`
	JiraSeconds int      `json:"jiraSeconds"`

	Missing []backend.LoggedWork `json:"missing"`
}

// shown is the part of an entry the user reads before approving it, and all
// of it that Jira is sent.
type shown struct {
	key, started, comment string
	seconds               int
}

func shownOf(e backend.LoggedWork) shown {
	return shown{key: e.Key, started: e.Log.Started, comment: e.Log.Comment, seconds: e.Log.Seconds}
}

// Tally compares the user's year pages with Jira for the days fromDay to
// toDay, once Jira's worklog feature is back on (#773), and adds to Jira the
// approved entries Jira does not hold. With none approved it is a preview: it
// writes nothing and Missing lists what it would add. Others can edit the
// pages, so an entry is written only while it still reads as it was approved. An entry carried from Jira is found by its worklog id; one logged on
// the page by its issue, the instant it started and its seconds, so a second
// run adds nothing. The pages are not changed. One refused entry does not stop
// the rest. While Jira still has the feature off, nothing is written.
func (b Backend) Tally(ctx context.Context, author, fromDay, toDay string, approved []backend.LoggedWork) (Tally, error) {
	out := Tally{Failed: []string{}, Missing: []backend.LoggedWork{}}
	own, canRead := b.IssueBackend.(backend.OwnWorklogBackend)
	jira, canWrite := b.IssueBackend.(backend.WorklogBackend)
	if !canRead || !canWrite {
		return out, errors.New("this connection cannot read and log worklogs")
	}
	held, err := own.WorklogsBy(ctx, author, fromDay, toDay)
	if errors.Is(err, backend.ErrWorklogsDisabled) {
		return out, errors.New("Jira's worklog feature is still off, so there is nothing to tally with yet")
	}
	if err != nil {
		return out, err
	}
	onPage, err := b.Store.WorklogsBy(ctx, fromDay, toDay)
	if err != nil {
		return out, err
	}
	used := make([]bool, len(held))
	// take marks the first unused Jira entry match accepts, and says if any did.
	take := func(match func(backend.LoggedWork) bool) bool {
		for i, h := range held {
			if !used[i] && match(h) {
				used[i] = true
				return true
			}
		}
		return false
	}
	agreed := map[shown]int{}
	for _, e := range approved {
		agreed[shownOf(e)]++
	}
	for _, e := range onPage {
		out.OnPage++
		out.PageSeconds += e.Log.Seconds
		id, carried := strings.CutPrefix(e.Log.ID, carriedPrefix)
		found := carried && take(func(h backend.LoggedWork) bool { return h.Log.ID == id })
		if !found {
			found = take(func(h backend.LoggedWork) bool {
				return h.Key == e.Key && h.Log.Seconds == e.Log.Seconds && sameInstant(h.Log.Started, e.Log.Started)
			})
		}
		if found {
			out.InJira++
			out.JiraSeconds += e.Log.Seconds
			continue
		}
		// Jira keeps whole minutes; anything else would come back changed and
		// be added again by the next tally.
		if e.Log.Seconds < 60 || e.Log.Seconds%60 != 0 {
			out.Failed = append(out.Failed, fmt.Sprintf("%s %s: the page does not give it a whole number of minutes", e.Key, backend.WorklogDay(e.Log.Started)))
			continue
		}
		if agreed[shownOf(e)] == 0 {
			out.Missing = append(out.Missing, e)
			continue
		}
		agreed[shownOf(e)]--
		// The time sent is built from the seconds the match and the totals
		// read, so a page whose time text says something else cannot log it.
		d := backend.WorklogDraft{Started: e.Log.Started, TimeSpent: fmt.Sprintf("%dm", e.Log.Seconds/60), Comment: e.Log.Comment, Seconds: e.Log.Seconds}
		if err := jira.AddWorklog(ctx, e.Key, d); err != nil {
			out.Failed = append(out.Failed, fmt.Sprintf("%s %s %s: %v", e.Key, backend.WorklogDay(e.Log.Started), e.Log.TimeSpent, err))
			continue
		}
		out.Added++
		out.JiraSeconds += e.Log.Seconds
	}
	return out, nil
}

// stampLayout is how Jira writes a worklog's start.
const stampLayout = "2006-01-02T15:04:05.000-0700"

// sameInstant reports whether two start stamps are the same moment. Jira
// answers in the offset of the reader's Jira profile, which need not be the
// one the entry was written with. Stamps that do not parse compare as text.
func sameInstant(a, b string) bool {
	ta, errA := time.Parse(stampLayout, a)
	tb, errB := time.Parse(stampLayout, b)
	if errA != nil || errB != nil {
		return a == b
	}
	return ta.Equal(tb)
}
