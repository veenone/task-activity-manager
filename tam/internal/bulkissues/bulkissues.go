// Package bulkissues turns a batch of lines, some of them sub-tasks of the
// line above, into drafts and saves them in one transaction.
package bulkissues

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/issuerepo"
)

// MaxItems caps one batch, so a pasted file cannot journal thousands of rows.
const MaxItems = 200

// Item is one line of a batch. Parent is the index of the item it is a
// sub-task of, or -1 for a top-level issue.
type Item struct {
	Type    string `json:"type"`
	Summary string `json:"summary"`
	Parent  int    `json:"parent"`
}

// Batch is the items and what they share. Epic and the sprint apply to
// top-level issues only: an epic has neither, and a sub-task follows its
// parent's.
type Batch struct {
	Epic       string   `json:"epic"`
	Priority   string   `json:"priority"`
	Labels     []string `json:"labels"`
	SprintID   string   `json:"sprintId"`
	SprintName string   `json:"sprintName"`
	Items      []Item   `json:"items"`
}

// Drafts builds the drafts for a batch whose first draft will take the
// temporary key TAM-NEW-firstNum, so a sub-task can name its parent's key
// before either exists. Every refusal names the item, counted from 1.
func Drafts(b Batch, firstNum int) ([]backend.IssueDraft, error) {
	if len(b.Items) == 0 {
		return nil, errors.New("nothing to create")
	}
	if len(b.Items) > MaxItems {
		return nil, fmt.Errorf("a batch holds at most %d issues", MaxItems)
	}
	out := make([]backend.IssueDraft, len(b.Items))
	for i, it := range b.Items {
		n := i + 1
		if strings.TrimSpace(it.Summary) == "" {
			return nil, fmt.Errorf("item %d has no summary", n)
		}
		d := backend.IssueDraft{
			Type: it.Type, Summary: it.Summary, Priority: b.Priority,
			Labels: append([]string{}, b.Labels...),
		}
		switch {
		case it.Parent >= 0:
			if it.Type != backend.TypeSubtask {
				return nil, fmt.Errorf("item %d has a parent but is not a sub-task", n)
			}
			if it.Parent >= i {
				return nil, fmt.Errorf("item %d names a parent that does not come before it", n)
			}
			if p := b.Items[it.Parent]; p.Parent >= 0 || p.Type == backend.TypeEpic {
				return nil, fmt.Errorf("item %d is a sub-task of item %d, which cannot have sub-tasks", n, it.Parent+1)
			}
			d.ParentKey = fmt.Sprintf("%s%d", issuerepo.DraftPrefix, firstNum+it.Parent)
		case it.Type == backend.TypeSubtask:
			return nil, fmt.Errorf("item %d is a sub-task with no parent", n)
		case it.Type != backend.TypeEpic:
			d.ParentKey, d.SprintID, d.SprintName = b.Epic, b.SprintID, b.SprintName
		}
		out[i] = d
	}
	return out, nil
}

// Create saves the batch as drafts, all or none. The next temporary number
// is read before the save, the way the importer does it.
//
// shortcut: a create between the read and the save would shift the keys
// under the sub-tasks' parents. The app is single-user and its bindings run
// one at a time; upgrade to placeholder parents resolved inside CreateDrafts
// if that ever stops holding.
func Create(ctx context.Context, repo *issuerepo.Repository, profileID, project string, b Batch) ([]string, error) {
	last, err := repo.NextDraftNumber(ctx, profileID)
	if err != nil {
		return nil, err
	}
	drafts, err := Drafts(b, last+1)
	if err != nil {
		return nil, err
	}
	return repo.CreateDrafts(ctx, profileID, project, drafts, "bulk add")
}
