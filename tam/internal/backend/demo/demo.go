// Package demo is the in-memory backend behind a demo profile: the curated
// dataset for reads, an overlay for writes, and one staged conflict so the
// resolution dialog can be exercised offline.
package demo

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/demo"
)

// conflictKey is the curated story whose first version check after the app
// starts reports a later remote version. It is rekeyed to the profile's
// project.
const conflictKey = "PLAT-412"

// Backend serves the demo dataset with an overlay of writes made this run.
type Backend struct {
	project string
	// extras are the profile's other projects, each with a small dataset.
	extras []string

	mu       sync.Mutex
	over     map[string]backend.Issue
	desc     map[string]string
	nextKey  int
	conflict map[string]bool
	// links are the seeded Blocks chain in links.go and every link created
	// this run; nextLink is the id the last created one took.
	links    []demoLink
	nextLink int
	// worklogs holds the entries keyed by issue: the closed sprint's sample
	// (demo.SampleWorklogs), which the reports' time figures are drawn from,
	// plus whatever a Commit pushed this run. Only Sprint 11 is seeded.
	worklogs map[string][]backend.Worklog
	// attachments holds the files a Commit pushed this run, keyed by issue,
	// and nextAttachment the id the last one took. The sample seeds none.
	attachments    map[string][]demoAttachment
	nextAttachment int
	sprintState    map[int]string
	// sprintDraft holds the name and dates a start was given, beside
	// sprintState, so a demo start can show the reader what the dialog just
	// set instead of falling back to the dataset's own, unstarted values.
	sprintDraft map[int]backend.SprintDraft
	// sprintCreated holds every sprint CreateSprint has made this run, keyed
	// by id, beside the three the dataset already carries. findDemoSprint,
	// sprintsOverlay, and demoSprintName all read through it, so a sprint
	// this run created is a real sprint everywhere a dataset one is, and a
	// card can be moved into it the same way.
	sprintCreated map[int]backend.Sprint
	// sprintDeleted is the tombstone DeleteSprint leaves. The same three
	// lookups honour it, so a deleted sprint stops being findable, stops
	// being listed, and stops being a name MoveIssuesToSprint will accept.
	sprintDeleted map[int]bool
	// sprintEdits holds what EditSprint changed, on the same partial
	// update rule Jira's own endpoint follows: an empty field in the draft
	// means untouched, and clearGoal is the one deliberate exception.
	sprintEdits map[int]sprintEdit
	// nextSprintID hands out ids for CreateSprint, starting past the
	// dataset's own three.
	nextSprintID int
	// boardCreated holds every board CreateBoard has made this run, oldest
	// first, beside the fixed scrum and kanban pair; the one at index i has
	// id kanbanBoardID+1+i. Boards, knownBoard, and BoardColumns all read
	// through it, so a board this run created is a real board everywhere a
	// dataset one is.
	boardCreated []backend.Board
	// refusedEpic is whether an epic carrying RefusedEpicMarker has already
	// been refused this run. The refusal is staged once, the way the
	// conflict on the curated story is, so a demo profile can show a Commit
	// holding the drafts that wait on a refused create.
	refusedEpic bool
	// versions is the project's fix versions with this run's writes on
	// them, nil until a read or a write first copies the dataset's (#605).
	versions      []backend.Version
	nextVersionID int
	// components is versions' twin for the project's components.
	components      []backend.Component
	nextComponentID int
}

// New returns a demo backend for the project key. An empty key uses the
// dataset's own. Each extra key is a second, smaller project the profile
// covers (#699): it has issues, releases and components of its own, and the
// searches that name it return them.
func New(projectKey string, extras ...string) *Backend {
	if projectKey == "" {
		projectKey = demo.ProjectKey
	}
	b := &Backend{
		project:       projectKey,
		extras:        extras,
		over:          map[string]backend.Issue{},
		desc:          map[string]string{},
		nextKey:       500,
		conflict:      map[string]bool{},
		links:         seedLinks(),
		nextLink:      20100,
		worklogs:      demo.SampleWorklogs(demo.Issues(projectKey)),
		sprintState:   map[int]string{},
		sprintDraft:   map[int]backend.SprintDraft{},
		sprintCreated: map[int]backend.Sprint{},
		sprintDeleted: map[int]bool{},
		sprintEdits:   map[int]sprintEdit{},
		nextSprintID:  14,
	}
	b.conflict[b.ConflictKey()] = true
	return b
}

// RefusedEpicMarker is the word that stages a refusal: the first create of an
// epic whose summary contains it, in any case, is refused, and the next one
// goes through. An ordinary plan never trips it.
const RefusedEpicMarker = "refused"

// ConflictKey is the key whose first Commit conflicts, for tests and docs.
func (b *Backend) ConflictKey() string {
	return b.project + conflictKey[len(demo.ProjectKey):]
}

func (b *Backend) TestConnection(context.Context) (backend.User, error) {
	return backend.User{Name: "demo", DisplayName: "Demo User"}, nil
}

func (b *Backend) IsDemo() bool { return true }

// issues is the dataset with the overlay applied: rewritten rows replace
// their originals, created rows follow. Every row leaves with its status id
// filled in from its status name, since the dataset stores names and the
// board joins by id. Callers hold b.mu.
func (b *Backend) issues() []backend.Issue {
	all := demo.Issues(b.project)
	for _, p := range b.extras {
		all = append(all, demo.ExtraIssues(p)...)
	}
	seen := map[string]bool{}
	for i, iss := range all {
		if o, ok := b.over[iss.Key]; ok {
			all[i] = o
		}
		seen[iss.Key] = true
	}
	for k, o := range b.over {
		if !seen[k] {
			all = append(all, o)
		}
	}
	for i := range all {
		all[i] = b.withDescription(statusIDFor(all[i]))
	}
	return all
}

// SearchIssuesPage answers a page of the dataset, narrowed only by the one
// scope this backend understands: "sprint = N".
//
// That scope is not decoration. A sprint completion reads the sprint it is
// about with exactly that query and moves everything it comes back with, so
// a demo that answered the whole project would move the whole backlog out
// of a sprint and report it as a success. The service narrows the answer
// again by the sprint each issue reports, but it keeps an issue that
// reports none, on the grounds that the query already narrowed it, which is
// only true of a backend that honours the query. Any other scope is still
// ignored: the demo has no JQL engine, and the profile's own scope JQL is a
// filter this dataset was never built to answer.
func (b *Backend) SearchIssuesPage(_ context.Context, projects []string, scopeJQL, _ string, startAt, maxResults int) ([]backend.Issue, int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	sprintID, bySprint := sprintScope(scopeJQL)
	var all []backend.Issue
	for _, iss := range b.issues() {
		if bySprint && iss.SprintID != sprintID || !inProjects(iss, projects) {
			continue
		}
		all = append(all, iss)
	}
	total := len(all)
	if startAt >= total || maxResults <= 0 {
		return []backend.Issue{}, total, nil
	}
	end := startAt + maxResults
	if end > total {
		end = total
	}
	page := all[startAt:end]
	// Each row carries its links, as Jira's does once the sync asks (#612).
	for i := range page {
		page[i].Links = b.issueLinks(page[i].Key)
	}
	return page, total, nil
}

// sprintScope reads a "sprint = N" query, the one narrowing the demo
// honours, and answers with the sprint id it names. Anything else, an empty
// scope included, is not one.
func sprintScope(jql string) (string, bool) {
	rest, ok := strings.CutPrefix(strings.TrimSpace(jql), "sprint")
	if !ok {
		return "", false
	}
	if rest, ok = strings.CutPrefix(strings.TrimSpace(rest), "="); !ok {
		return "", false
	}
	id := strings.TrimSpace(rest)
	if id == "" {
		return "", false
	}
	if _, err := strconv.Atoi(id); err != nil {
		return "", false
	}
	return id, true
}

func (b *Backend) GetIssueDetail(_ context.Context, key string) (backend.IssueDetail, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	d, ok := demo.Detail(b.project, key)
	if !ok {
		if _, created := b.over[key]; created {
			d = backend.IssueDetail{Key: key, Description: "", Links: []backend.Link{}, Comments: []backend.Comment{}, Fields: map[string]any{}}
		} else {
			return backend.IssueDetail{}, fmt.Errorf("demo: no issue %s", key)
		}
	}
	if desc, ok := b.desc[key]; ok {
		d.Description = desc
	}
	d.Links = append(d.Links, b.dependencyLinks(key)...)
	return d, nil
}

func (b *Backend) IssueTypes(context.Context, string) ([]backend.IssueType, error) {
	return []backend.IssueType{
		{ID: "1", Name: "Task", Logical: backend.TypeTask},
		{ID: "2", Name: "Epic", Logical: backend.TypeEpic},
		{ID: "3", Name: "Story", Logical: backend.TypeStory},
		{ID: "4", Name: "Bug", Logical: backend.TypeBug},
		{ID: "5", Name: "Requirement", Logical: backend.TypeRequirement},
	}, nil
}

func (b *Backend) find(key string) (backend.Issue, bool) {
	for _, iss := range b.issues() {
		if iss.Key == key {
			return iss, true
		}
	}
	for _, iss := range demo.ForeignIssues(b.project) {
		if iss.Key == key {
			return b.withDescription(statusIDFor(iss)), true
		}
	}
	return backend.Issue{}, false
}

// GetIssue returns the row, once reporting the staged conflict's later
// version so a Commit of an edit to it is held back exactly one time.
func (b *Backend) GetIssue(_ context.Context, key string) (backend.Issue, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	iss, ok := b.find(key)
	if !ok {
		return backend.Issue{}, fmt.Errorf("demo: no issue %s", key)
	}
	if b.conflict[key] {
		delete(b.conflict, key)
		if t, err := time.Parse(time.RFC3339, iss.Updated); err == nil {
			iss.Updated = t.Add(time.Hour).Format(time.RFC3339)
		}
		iss.StoryPoints = pts(13)
		b.over[key] = iss
	}
	// The links, as the search row carries them (#612).
	iss.Links = b.issueLinks(key)
	return iss, nil
}

func pts(v float64) *float64 { return &v }

// EditableFields is every field TAM edits: the demo instance puts them all
// on every screen, so a demo profile edits the same way it always has. It is
// a fixed answer rather than demo data because a screen is a Jira
// configuration, not something a demo dataset can pretend to have.
func (b *Backend) EditableFields(context.Context, string) ([]string, error) {
	return []string{"assignee", "components", "description", "fixVersions", "labels", "parentKey", "priority", "storyPoints", "summary"}, nil
}

func (b *Backend) UpdateIssue(_ context.Context, key string, fields map[string]string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	iss, ok := b.find(key)
	if !ok {
		return fmt.Errorf("demo: no issue %s", key)
	}
	for name, v := range fields {
		switch name {
		case "summary":
			iss.Summary = v
		case "priority":
			iss.Priority = v
		case "assignee":
			iss.Assignee = v
		case "labels":
			iss.Labels = backend.SplitLabels(v)
		case "storyPoints":
			p, err := backend.ParsePoints(v)
			if err != nil {
				return err
			}
			iss.StoryPoints = p
		case "description":
			b.desc[key] = v
		case "parentKey":
			iss.ParentKey = v
		case "components", "fixVersions":
			ids, err := backend.ParseIDs(v)
			if err != nil {
				return err
			}
			if name == "components" {
				iss.Components = ids
			} else {
				iss.FixVersions = ids
			}
		default:
			return fmt.Errorf("field %q cannot be sent to Jira", name)
		}
	}
	iss.Updated = time.Now().UTC().Format(time.RFC3339)
	b.over[key] = iss
	return nil
}

// CreateIssue creates the issue. The demo leaves nothing out: it knows its
// own create screens, so the second result is always empty.
func (b *Backend) CreateIssue(_ context.Context, projectKey string, d backend.IssueDraft) (string, []string, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	// Jira answers a parent it does not know with a 400. Commit should never
	// send one; if it does, the demo says so the way the real thing would.
	if strings.HasPrefix(d.ParentKey, "TAM-NEW-") {
		return "", nil, fmt.Errorf("demo: %s is not an issue, so it cannot be a parent", d.ParentKey)
	}
	if d.Type == backend.TypeEpic && !b.refusedEpic && strings.Contains(strings.ToLower(d.Summary), RefusedEpicMarker) {
		b.refusedEpic = true
		return "", nil, errors.New("demo: Jira refused this epic once, so the drafts waiting for it are held; Commit again to create it")
	}
	key := fmt.Sprintf("%s-%d", projectKey, b.nextKey)
	b.nextKey++
	now := time.Now().UTC().Format(time.RFC3339)
	priority := d.Priority
	if priority == "" {
		priority = "Medium"
	}
	labels := d.Labels
	if labels == nil {
		labels = []string{}
	}
	parentKey := d.ParentKey
	if d.Type == backend.TypeEpic {
		parentKey = ""
	}
	b.over[key] = backend.Issue{
		Key: key, ID: fmt.Sprintf("%d", 30000+b.nextKey), Project: projectKey, Type: d.Type, Summary: d.Summary,
		Status: "To Do", Assignee: d.Assignee, AssigneeName: d.Assignee, Reporter: "Demo User", Priority: priority, Labels: labels,
		ParentKey: parentKey, StoryPoints: d.StoryPoints, Created: now, Updated: now,
		Components: backend.NonNil(d.Components), FixVersions: backend.NonNil(d.FixVersions),
	}
	b.desc[key] = d.Description
	return key, nil, nil
}

// CreateFields offers a required and an optional field on bugs, one required
// field on requirements, and two optional fields on stories, so the New issue
// dialog's required section and its More fields section can both be seen
// offline, for an option, a text, a long text and a date field.
func (b *Backend) CreateFields(_ context.Context, _, logicalType string) (backend.CreateFieldSet, error) {
	switch logicalType {
	case backend.TypeBug:
		return demoFields([]backend.FieldSpec{{
			ID: "customfield_10050", Name: "Severity", Type: "option", Required: true,
			AllowedValues: []backend.FieldOption{{ID: "1", Value: "Minor"}, {ID: "2", Value: "Major"}, {ID: "3", Value: "Critical"}},
		}, {
			ID: "environment", Name: "Environment", Type: "textarea", Required: false, AllowedValues: []backend.FieldOption{},
		}})
	case backend.TypeRequirement:
		return demoFields([]backend.FieldSpec{{ID: "customfield_10060", Name: "Source", Type: "string", Required: true, AllowedValues: []backend.FieldOption{}}})
	case backend.TypeStory:
		return demoFields([]backend.FieldSpec{
			{ID: "customfield_10300", Name: "Acceptance criteria", Type: "textarea", Required: false, AllowedValues: []backend.FieldOption{}},
			{ID: "duedate", Name: "Due date", Type: "date", Required: false, AllowedValues: []backend.FieldOption{}},
		})
	}
	return demoFields([]backend.FieldSpec{})
}

// demoFields wraps a fixed list. The demo instance always knows its create
// screen, so More fields never has to be explained away offline.
func demoFields(specs []backend.FieldSpec) (backend.CreateFieldSet, error) {
	return backend.CreateFieldSet{Fields: specs, ScreenKnown: true}, nil
}

// inProjects says whether the issue belongs to one of the projects a search or
// a board read names. No projects names every one.
func inProjects(iss backend.Issue, projects []string) bool {
	return len(projects) == 0 || slices.ContainsFunc(projects, func(p string) bool { return strings.EqualFold(p, iss.Project) })
}
