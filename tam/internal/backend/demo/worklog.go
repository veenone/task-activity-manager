package demo

import (
	"context"
	"fmt"
	"slices"
	"strconv"
	"sync/atomic"

	"agile-suite/tam/internal/backend"
)

// Worklogs answers with the closed sprint's sample entries and whatever this
// run pushed. Only Sprint 11 is seeded, so the demo's reports have time to
// draw (#287); every other card starts with none.
func (b *Backend) Worklogs(_ context.Context, key string) ([]backend.Worklog, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if _, ok := b.find(key); !ok {
		return nil, fmt.Errorf("demo: no issue %s", key)
	}
	return append([]backend.Worklog{}, b.worklogs[key]...), nil
}

// AddWorklog records the entry so the section shows it from now on, the way
// CreateLink records a link.
func (b *Backend) AddWorklog(_ context.Context, key string, d backend.WorklogDraft) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	if _, ok := b.find(key); !ok {
		return fmt.Errorf("demo: no issue %s", key)
	}
	b.worklogs[key] = append(b.worklogs[key], backend.Worklog{
		ID:         nextWorklogID(),
		Author:     "demo",
		AuthorName: "Demo user",
		Started:    d.Started,
		TimeSpent:  d.TimeSpent,
		Seconds:    d.Seconds,
		Comment:    d.Comment,
	})
	return nil
}

var _ backend.WorklogEditBackend = (*Backend)(nil)

// worklogSeq numbers the entries logged this run, so a deleted entry's id is
// never handed out again.
var worklogSeq atomic.Int64

func nextWorklogID() string { return "demo-" + strconv.FormatInt(worklogSeq.Add(1), 10) }

func (b *Backend) worklogAt(key, id string) (int, error) {
	i := slices.IndexFunc(b.worklogs[key], func(w backend.Worklog) bool { return w.ID == id })
	if i < 0 {
		return 0, fmt.Errorf("demo: no worklog %s on %s", id, key)
	}
	return i, nil
}

// UpdateWorklog rewrites the entry as the draft has it.
func (b *Backend) UpdateWorklog(_ context.Context, key, id string, d backend.WorklogDraft) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	i, err := b.worklogAt(key, id)
	if err != nil {
		return err
	}
	w := &b.worklogs[key][i]
	w.Started, w.TimeSpent, w.Seconds, w.Comment = d.Started, d.TimeSpent, d.Seconds, d.Comment
	return nil
}

// DeleteWorklog removes the entry.
func (b *Backend) DeleteWorklog(_ context.Context, key, id string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	i, err := b.worklogAt(key, id)
	if err != nil {
		return err
	}
	b.worklogs[key] = slices.Delete(b.worklogs[key], i, i+1)
	return nil
}
