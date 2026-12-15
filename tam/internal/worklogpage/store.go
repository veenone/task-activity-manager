// Package worklogpage keeps one user's worklogs on Confluence pages, one page
// per year, for the time Jira's worklog feature is turned off. The page holds
// the entries as JSON; TAM reads them back and writes the page through
// core/confluence.Publish, so an edit made in Confluence is never replaced
// without asking.
package worklogpage

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"

	"agile-suite/core/confluence"
	"agile-suite/tam/internal/backend"
)

// App names TAM in the questions confluence.Publish asks.
const App = "TAM"

// Settings is the profile setting store the page records live in: the page id
// and version TAM last wrote for each year.
type Settings interface {
	ProfileSetting(ctx context.Context, profileID, key string) (string, error)
	SetProfileSetting(ctx context.Context, profileID, key, value string) error
}

// Store reads and writes one user's year pages in Space, under Parent when it
// is set. The Jira username the entries are written against is the profile
// setting UserKey, read on each call: it is saved after the first sync, so a
// Store built before then must not hold a blank one.
type Store struct {
	Pages     confluence.Pages
	Space     string
	Parent    string
	UserKey   string
	Settings  Settings
	ProfileID string
	// Summaries answers the issue's summary for a key the page is written
	// for, from the issue cache. Nil, or a blank answer, writes no summary.
	Summaries func(ctx context.Context, key string) string
}

// summary is the summary to keep with an entry for key.
func (s Store) summary(ctx context.Context, key string) string {
	if s.Summaries == nil {
		return ""
	}
	return s.Summaries(ctx, key)
}

// user is the Jira username the entries belong to.
func (s Store) user(ctx context.Context) (string, error) {
	v, err := s.Settings.ProfileSetting(ctx, s.ProfileID, s.UserKey)
	if err != nil {
		return "", fmt.Errorf("read the Jira username: %w", err)
	}
	if v == "" {
		return "", errors.New("the profile has no Jira username yet, so worklogs cannot be kept on a page")
	}
	return v, nil
}

// Add appends the draft to the user's page for the year it started in, and
// creates the page on first use. A page that holds no worklog block, or that
// Confluence changed since TAM last wrote it, is not written: the error says
// why, and the entry stays journalled for the next Commit.
func (s Store) Add(ctx context.Context, key string, d backend.WorklogDraft) error {
	year, err := yearOf(d.Started)
	if err != nil {
		return err
	}
	user, err := s.user(ctx)
	if err != nil {
		return err
	}
	summary := s.summary(ctx, key)
	return s.apply(ctx, user, year, func(entries []Entry) []Entry {
		return append(entries, Entry{
			ID: fmt.Sprintf("%s-%d", key, len(entries)+1), Key: key, Summary: summary, Started: d.Started,
			TimeSpent: d.TimeSpent, Seconds: d.Seconds, Comment: d.Comment,
		})
	})
}

// Carry writes the user's entries among entries to their year pages, keeping
// each Jira worklog id as "jira-<id>". Entries by other people are ignored, and
// one already on its page is not added again, so a second carry changes nothing.
// That holds for entries that were read from the page too: a sync in page mode
// stores them and the next one hands them back here.
// A page that cannot be read or written is an error, so the caller keeps its
// own copy.
func (s Store) Carry(ctx context.Context, entries []backend.LoggedWork) error {
	user, err := s.user(ctx)
	if err != nil {
		return err
	}
	byYear := map[int][]Entry{}
	for _, w := range entries {
		if !strings.EqualFold(w.Log.Author, user) {
			continue
		}
		year, err := yearOf(w.Log.Started)
		if err != nil {
			return err
		}
		byYear[year] = append(byYear[year], Entry{
			ID: carriedPrefix + w.Log.ID, Key: w.Key, Summary: w.Summary, Started: w.Log.Started,
			TimeSpent: w.Log.TimeSpent, Seconds: w.Log.Seconds, Comment: w.Log.Comment,
		})
	}
	for year, fresh := range byYear {
		err := s.apply(ctx, user, year, func(have []Entry) []Entry {
			ids := map[string]bool{}
			for _, e := range have {
				ids[e.ID] = true
			}
			for _, e := range fresh {
				// An entry read back from the page arrives under the id it has
				// there, so it is on the page already under its unprefixed id.
				if !ids[e.ID] && !ids[strings.TrimPrefix(e.ID, carriedPrefix)] {
					have = append(have, e)
					ids[e.ID] = true
				}
			}
			return have
		})
		if err != nil {
			return err
		}
	}
	return nil
}

// carriedPrefix marks an entry that came from Jira's ledger, so a carry can tell
// it is already on the page.
const carriedPrefix = "jira-"

// apply reads the user's page for the year, lets change alter its entries, and
// writes the page back when change added any. Nothing is written when the
// entries are unchanged.
func (s Store) apply(ctx context.Context, user string, year int, change func([]Entry) []Entry) error {
	title := Title(year, user)
	rec, err := s.record(ctx, user, year)
	if err != nil {
		return err
	}
	current, err := s.entries(ctx, title, rec)
	if err != nil {
		return err
	}
	next := change(current)
	if len(next) == len(current) {
		return nil
	}
	body, err := encode(next)
	if err != nil {
		return err
	}
	pub := confluence.Publication{App: App, Space: s.Space, Parent: s.Parent, Title: title, Body: body}
	if rec != nil {
		pub.Previous = rec
	}
	out, written, err := confluence.Publish(ctx, s.Pages, pub, false)
	if err != nil {
		return err
	}
	if out.Ask != "" {
		return errors.New(out.Ask)
	}
	return s.saveRecord(ctx, user, year, *written)
}

// WorklogsBy is the user's entries on days fromDay to toDay, both in
// backend.DayLayout, read from every year page the range touches. A year with
// no page has no entries.
func (s Store) WorklogsBy(ctx context.Context, fromDay, toDay string) ([]backend.LoggedWork, error) {
	user, err := s.user(ctx)
	if err != nil {
		return nil, err
	}
	entries, _, err := readEntries(ctx, s.Pages, s.Space, user, fromDay, toDay)
	return entries, err
}

// readEntries is user's entries on the days, from every year page the range
// touches, and whether any such page exists. A page that cannot be read is an
// error, not an empty result.
func readEntries(ctx context.Context, pages confluence.Pages, space, user, fromDay, toDay string) ([]backend.LoggedWork, bool, error) {
	out := []backend.LoggedWork{}
	first, err := yearOf(fromDay)
	if err != nil {
		return nil, false, err
	}
	last, err := yearOf(toDay)
	if err != nil {
		return nil, false, err
	}
	found := false
	for year := first; year <= last; year++ {
		page, ok, err := pages.FindPageByTitle(ctx, space, Title(year, user))
		if err != nil {
			return nil, found, fmt.Errorf("read the worklog page for %d: %w", year, err)
		}
		if !ok {
			continue
		}
		found = true
		entries, err := Parse(page.Body)
		if err != nil {
			return nil, found, err
		}
		for _, e := range entries {
			if day := backend.WorklogDay(e.Started); day < fromDay || day > toDay {
				continue
			}
			out = append(out, backend.LoggedWork{Key: e.Key, Summary: e.Summary, Log: backend.Worklog{
				ID: e.ID, Author: user, AuthorName: user, Started: e.Started,
				TimeSpent: e.TimeSpent, Seconds: e.Seconds, Comment: e.Comment,
			}})
		}
	}
	return out, found, nil
}

// entries is what the page holds now: none when it has never been written,
// and the page's entries otherwise. A page TAM cannot read is an error, never
// an empty list, because writing over it would lose its content.
func (s Store) entries(ctx context.Context, title string, rec *confluence.Record) ([]Entry, error) {
	var page confluence.StoredPage
	var ok bool
	var err error
	if rec != nil {
		page, err = s.Pages.GetPageStorage(ctx, rec.ID)
		if errors.Is(err, confluence.ErrNotFound) {
			return nil, nil
		}
		ok = err == nil
	} else {
		page, ok, err = s.Pages.FindPageByTitle(ctx, s.Space, title)
	}
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", title, err)
	}
	if !ok {
		return nil, nil
	}
	return Parse(page.Body)
}

// record is the page TAM last wrote for the user's year, or nil when it never
// has. It is keyed by user too: a profile can hold more than one member's
// pages, and one member's record must never point at another's page.
func (s Store) record(ctx context.Context, user string, year int) (*confluence.Record, error) {
	raw, err := s.Settings.ProfileSetting(ctx, s.ProfileID, recordKey(user, year))
	if err != nil {
		return nil, fmt.Errorf("read the worklog page record: %w", err)
	}
	if raw == "" {
		return nil, nil
	}
	var rec confluence.Record
	if err := json.Unmarshal([]byte(raw), &rec); err != nil {
		return nil, fmt.Errorf("decode the worklog page record: %w", err)
	}
	return &rec, nil
}

func (s Store) saveRecord(ctx context.Context, user string, year int, rec confluence.Record) error {
	raw, err := json.Marshal(rec)
	if err != nil {
		return err
	}
	return s.Settings.SetProfileSetting(ctx, s.ProfileID, recordKey(user, year), string(raw))
}

// recordKey is the profile setting that holds the page record for a user's year.
func recordKey(user string, year int) string {
	return "worklog_page_" + strconv.Itoa(year) + "_" + user
}

// Title is the page a user's worklogs for a year are kept on.
func Title(year int, user string) string {
	return fmt.Sprintf("Worklog %d - %s", year, user)
}

func yearOf(started string) (int, error) {
	if len(started) < 4 {
		return 0, errors.New("the worklog has no start year")
	}
	year, err := strconv.Atoi(started[:4])
	if err != nil {
		return 0, fmt.Errorf("the worklog start %q has no year: %w", started, err)
	}
	return year, nil
}

// modeKey is the profile setting that says whether writes go to the pages. It
// follows the last read: Jira refusing the read puts writes on the pages, and
// Jira answering it again takes them back.
const modeKey = "worklog_mode"

// PageMode reports whether the worklogs are kept on the pages right now.
func (s Store) PageMode(ctx context.Context) (bool, error) {
	v, err := s.Settings.ProfileSetting(ctx, s.ProfileID, modeKey)
	if err != nil {
		return false, fmt.Errorf("read the worklog mode: %w", err)
	}
	return v == modePage, nil
}

// SetPageMode records whether worklogs are kept on the pages.
func (s Store) SetPageMode(ctx context.Context, on bool) error {
	v := ""
	if on {
		v = modePage
	}
	return s.Settings.SetProfileSetting(ctx, s.ProfileID, modeKey, v)
}

const modePage = "page"
