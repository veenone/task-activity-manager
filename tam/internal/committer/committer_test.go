package committer_test

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"strings"
	"testing"
	"time"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/committer"
	"agile-suite/tam/internal/issuerepo"
)

// fake is a Jira that remembers its rows and every write. The board writes
// it answers are in boards_test.go.
type fake struct {
	rows    map[string]backend.Issue
	desc    map[string]string
	updates []string // "KEY field=value,..." in field order
	creates []backend.IssueDraft
	// leftOut is what a create says it did not send, by draft summary, so a
	// test can drive the Commit result's own reporting of it.
	leftOut   map[string][]string
	nextKey   int
	updateErr map[string]error
	createErr error
	// createLost makes a create fail the way a timeout does, with no HTTP
	// answer: "after" makes the issue first, "before" makes nothing.
	// searches records the scope JQL of every search, which answers with
	// every issue the fake's own user reported.
	createLost string
	searches   []string
	getErr     map[string]error
	links      []string
	unlinked   []string
	linkErr    error
	// worklogs records "KEY started timeSpent comment" for every entry
	// pushed, and worklogErr refuses the ones for the keys it names.
	worklogs   []string
	worklogErr map[string]error
	// held is the entries Jira holds, for the passes that read them back.
	held map[string][]backend.Worklog

	// The board writes: pushed records them in the order they were made,
	// which is half of what the board pass promises.
	pushed        []string
	transitionErr map[string]error
	rankErr       map[string]error
	sprintErr     error
	// onTransition runs inside a transition push, which is where a test
	// drags the same card again while the pass is mid-push.
	onTransition func()

	// createErrFor refuses the create of a draft by summary, so one draft
	// of a plan can fail while the rest go through.
	createErrFor map[string]error
	// sprintsMade records "board name" for every sprint created, and
	// sprintCreateErr refuses them all. Sprint ids count up from 100.
	sprintsMade     []string
	sprintCreateErr error
	nextSprint      int

	// The boards phase's own writes and read: boardsMade records "name type
	// filterName jql" for every board created, board ids count up from 900;
	// backlogAdds records "boardId key,key,..." for every backlog push;
	// filterChecks records "boardId key,key,..." for every filter-check
	// call, once per board. filterMissing names, per board id, the keys a
	// filter check answers as outside the board's filter; filterCheckErr
	// fails the check for one board id without failing its push.
	// detailCalls counts GetIssueDetail reads, so a test can pin that a
	// conflict is built from the row rather than a second round trip.
	detailCalls    int
	boardCreateErr error
	nextBoard      int
	boardsMade     []string
	backlogErr     error
	backlogAdds    []string
	filterChecks   []string
	filterMissing  map[int][]string
	filterCheckErr map[int]error
}

func newFake() *fake {
	return &fake{
		rows: map[string]backend.Issue{}, desc: map[string]string{}, nextKey: 501,
		updateErr: map[string]error{}, getErr: map[string]error{},
		transitionErr: map[string]error{}, rankErr: map[string]error{},
		createErrFor:  map[string]error{},
		filterMissing: map[int][]string{}, filterCheckErr: map[int]error{},
	}
}

func (f *fake) TestConnection(context.Context) (backend.User, error) {
	return backend.User{Name: "f"}, nil
}
func (f *fake) IsDemo() bool { return false }
func (f *fake) SearchIssuesPage(_ context.Context, _ []string, scopeJQL, _ string, _, _ int) ([]backend.Issue, int, error) {
	f.searches = append(f.searches, scopeJQL)
	var out []backend.Issue
	for _, iss := range f.rows {
		if iss.Reporter == "f" {
			out = append(out, iss)
		}
	}
	return out, len(out), nil
}
func (f *fake) IssueTypes(context.Context, string) ([]backend.IssueType, error) { return nil, nil }
func (f *fake) CreateFields(context.Context, string, string) (backend.CreateFieldSet, error) {
	return backend.CreateFieldSet{}, nil
}
func (f *fake) GetIssueDetail(_ context.Context, key string) (backend.IssueDetail, error) {
	f.detailCalls++
	return backend.IssueDetail{Key: key, Description: f.desc[key], Links: []backend.Link{}, Fields: map[string]any{}}, nil
}

// GetIssue carries the description, the way both real backends do since it
// joined the search fields: the row and the search parse the same shape.
func (f *fake) GetIssue(_ context.Context, key string) (backend.Issue, error) {
	if err := f.getErr[key]; err != nil {
		return backend.Issue{}, err
	}
	iss, ok := f.rows[key]
	if !ok {
		return backend.Issue{}, fmt.Errorf("no issue %s", key)
	}
	text := f.desc[key]
	iss.Description = &text
	return iss, nil
}
func (f *fake) EditableFields(context.Context, string) ([]string, error) {
	return issuerepo.EditableFields, nil
}
func (f *fake) UpdateIssue(_ context.Context, key string, fields map[string]string) error {
	if err := f.updateErr[key]; err != nil {
		return err
	}
	iss := f.rows[key]
	parts := []string{}
	for _, name := range issuerepo.EditableFields {
		v, ok := fields[name]
		if !ok {
			continue
		}
		parts = append(parts, name+"="+v)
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
			iss.StoryPoints, _ = backend.ParsePoints(v)
		case "description":
			f.desc[key] = v
		case "parentKey":
			iss.ParentKey = v
		}
	}
	iss.Updated = "2026-09-07T00:00:00Z"
	f.rows[key] = iss
	f.updates = append(f.updates, key+" "+strings.Join(parts, ","))
	return nil
}
func (f *fake) CreateIssue(_ context.Context, projectKey string, d backend.IssueDraft) (string, []string, error) {
	if f.createErr != nil {
		return "", nil, f.createErr
	}
	if err := f.createErrFor[d.Summary]; err != nil {
		return "", nil, err
	}
	lost := &url.Error{Op: "Post", URL: "https://jira.example/rest/api/2/issue", Err: context.DeadlineExceeded}
	if f.createLost == "before" {
		return "", nil, lost
	}
	f.creates = append(f.creates, d)
	key := fmt.Sprintf("%s-%d", projectKey, f.nextKey)
	f.nextKey++
	f.rows[key] = backend.Issue{Key: key, ID: "9", Project: projectKey, Type: d.Type, Summary: d.Summary, Reporter: "f", Status: "To Do", Labels: d.Labels, StoryPoints: d.StoryPoints, Updated: "2026-09-07T00:00:00Z"}
	if f.createLost == "after" {
		return "", nil, lost
	}
	return key, f.leftOut[d.Summary], nil
}
func (f *fake) LinkTypes(context.Context) ([]backend.LinkType, error) {
	return []backend.LinkType{{Name: "Relates", Inward: "relates to", Outward: "relates to"}}, nil
}
func (f *fake) CreateLink(_ context.Context, fromKey string, d backend.LinkDraft) error {
	if f.linkErr != nil {
		return f.linkErr
	}
	f.links = append(f.links, fromKey+" "+d.Direction+" "+d.Type+" "+d.ToKey)
	return nil
}

func (f *fake) Worklogs(_ context.Context, key string) ([]backend.Worklog, error) {
	if f.held == nil {
		return nil, fmt.Errorf("not used for %s", key)
	}
	return f.held[key], nil
}

func (f *fake) UpdateWorklog(_ context.Context, key, id string, d backend.WorklogDraft) error {
	f.worklogs = append(f.worklogs, strings.TrimSpace("update "+key+" "+id+" "+d.Started+" "+d.TimeSpent+" "+d.Comment))
	return nil
}

func (f *fake) DeleteWorklog(_ context.Context, key, id string) error {
	f.worklogs = append(f.worklogs, "delete "+key+" "+id)
	return nil
}

func (f *fake) AddWorklog(_ context.Context, key string, d backend.WorklogDraft) error {
	if err := f.worklogErr[key]; err != nil {
		return err
	}
	f.worklogs = append(f.worklogs, strings.TrimSpace(key+" "+d.Started+" "+d.TimeSpent+" "+d.Comment))
	return nil
}

// setup is the harness without the two things only the board tests need.
func setup(t *testing.T) (*committer.Engine, *issuerepo.Repository, *fake) {
	t.Helper()
	h := newHarness(t)
	return h.eng, h.repo, h.jira
}

func pts(v float64) *float64 { return &v }

func TestCommitPushesEditsRefreshesRowsAndClearsTheJournal(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	_ = repo.EditField(ctx, "p1", "PLAT-1", "summary", "uno")
	_ = repo.EditField(ctx, "p1", "PLAT-1", "labels", "a, b")
	_ = repo.EditField(ctx, "p1", "PLAT-2", "storyPoints", "5")
	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatalf("commit: %v", err)
	}
	if strings.Join(res.Committed, ",") != "PLAT-1,PLAT-2" || len(res.Conflicts) != 0 || len(res.Failures) != 0 || res.Remaining != 0 {
		t.Errorf("result: %+v", res)
	}
	if len(f.updates) != 2 || f.updates[0] != "PLAT-1 summary=uno,labels=a, b" || f.updates[1] != "PLAT-2 storyPoints=5" {
		t.Errorf("updates: %v", f.updates)
	}
	iss, _ := repo.GetIssue(ctx, "p1", "PLAT-1")
	if iss.Pending || iss.Updated != "2026-09-07T00:00:00Z" || iss.Summary != "uno" {
		t.Errorf("row refreshed from the fake: %+v", iss)
	}
	act, _ := repo.ListActivity(ctx, "p1", "PLAT-1", 0)
	commits := 0
	for _, a := range act {
		if a.Action == "commit" {
			commits++
		}
	}
	if commits != 2 {
		t.Errorf("two commit entries: %+v", act)
	}
}

func TestCommitHoldsBackAConflictWithBaseMineRemote(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	_ = repo.EditField(ctx, "p1", "PLAT-1", "storyPoints", "8")
	_ = repo.EditField(ctx, "p1", "PLAT-1", "description", "mine text")
	_ = repo.EditField(ctx, "p1", "PLAT-2", "summary", "dos")
	remote := f.rows["PLAT-1"]
	remote.Updated = "2026-09-05T00:00:00Z"
	remote.StoryPoints = pts(13)
	f.rows["PLAT-1"] = remote

	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Conflicts) != 1 || strings.Join(res.Committed, ",") != "PLAT-2" || res.Remaining != 2 {
		t.Fatalf("result: %+v", res)
	}
	c := res.Conflicts[0]
	if c.Key != "PLAT-1" || c.RemoteVersion != "2026-09-05T00:00:00Z" || c.Summary != "one" || len(c.Fields) != 2 {
		t.Errorf("conflict: %+v", c)
	}
	byField := map[string]committer.FieldConflict{}
	for _, fc := range c.Fields {
		byField[fc.Field] = fc
	}
	if p := byField["storyPoints"]; p.Base != "3" || p.Mine != "8" || p.Remote != "13" {
		t.Errorf("points: %+v", p)
	}
	if f.detailCalls != 0 {
		t.Errorf("GetIssueDetail called %d times: the remote description is on the row the version check already read", f.detailCalls)
	}
	if d := byField["description"]; d.Base != "" || d.Mine != "mine text" || d.Remote != "remote text" {
		t.Errorf("description base is what the cache held when edited: %+v", d)
	}
	for _, u := range f.updates {
		if strings.HasPrefix(u, "PLAT-1") {
			t.Errorf("a held issue must not be pushed: %v", f.updates)
		}
	}
	iss, _ := repo.GetIssue(ctx, "p1", "PLAT-1")
	if !iss.Pending || *iss.StoryPoints != 8 {
		t.Errorf("local edit stays: %+v", iss)
	}

	// Override rebases and the next commit pushes.
	if err := eng.ResolveOverride(ctx, "p1", "PLAT-1", c.RemoteVersion); err != nil {
		t.Fatal(err)
	}
	res, _ = eng.Commit(ctx, "p1", "PLAT")
	if strings.Join(res.Committed, ",") != "PLAT-1" || res.Remaining != 0 {
		t.Errorf("after override: %+v", res)
	}
	if last := f.updates[len(f.updates)-1]; last != "PLAT-1 description=mine text,storyPoints=8" {
		t.Errorf("pushed both fields: %s", last)
	}
}

func TestKeepRemoteDropsTheEditsAndTakesJirasRow(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	_ = repo.EditField(ctx, "p1", "PLAT-1", "summary", "mine")
	remote := f.rows["PLAT-1"]
	remote.Summary = "theirs"
	remote.Updated = "2026-09-05T00:00:00Z"
	f.rows["PLAT-1"] = remote
	if err := eng.ResolveKeepRemote(ctx, "p1", "PLAT-1"); err != nil {
		t.Fatal(err)
	}
	iss, _ := repo.GetIssue(ctx, "p1", "PLAT-1")
	if iss.Pending || iss.Summary != "theirs" || iss.Updated != "2026-09-05T00:00:00Z" {
		t.Errorf("row: %+v", iss)
	}
	if len(f.updates) != 0 {
		t.Errorf("nothing pushed: %v", f.updates)
	}
}

func TestCommitCreatesDraftsFirstAndRekeysThem(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	temp, _ := repo.CreateDraft(ctx, "p1", "PLAT", backend.IssueDraft{Type: backend.TypeBug, Summary: "New bug", Labels: []string{"x"}, StoryPoints: pts(2)})
	_ = repo.EditField(ctx, "p1", temp, "summary", "New bug, renamed")
	_ = repo.EditField(ctx, "p1", "PLAT-2", "summary", "dos")
	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Created) != 1 || res.Created[0].TempKey != temp || res.Created[0].Key != "PLAT-501" || strings.Join(res.Committed, ",") != "PLAT-2" || res.Remaining != 0 {
		t.Errorf("result: %+v", res)
	}
	if len(f.creates) != 1 || f.creates[0].Summary != "New bug, renamed" || f.creates[0].Type != backend.TypeBug {
		t.Errorf("posted draft: %+v", f.creates)
	}
	if _, err := repo.GetIssue(ctx, "p1", temp); !errors.Is(err, issuerepo.ErrNotFound) {
		t.Errorf("temp key gone: %v", err)
	}
	iss, err := repo.GetIssue(ctx, "p1", "PLAT-501")
	if err != nil || iss.Pending || iss.Draft || iss.Status != "To Do" || iss.Summary != "New bug, renamed" {
		t.Errorf("created row refreshed from Jira: %+v %v", iss, err)
	}
	act, _ := repo.ListActivity(ctx, "p1", "PLAT-501", 0)
	if len(act) < 3 || act[0].Action != "commit" {
		t.Errorf("audit trail followed the key: %+v", act)
	}
}

func TestCommitAuditsAFailedRekeySoARetryDoesNotDuplicate(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	temp, err := repo.CreateDraft(ctx, "p1", "PLAT", backend.IssueDraft{Type: backend.TypeTask, Summary: "New task"})
	if err != nil {
		t.Fatal(err)
	}
	// A row already sits at the key Jira is about to hand back (f.nextKey
	// starts at 501), so Rekey's UPDATE collides with the primary key.
	if err := repo.UpsertPage(ctx, "p1", []backend.Issue{
		{Key: "PLAT-501", ID: "9", Project: "PLAT", Type: backend.TypeTask, Summary: "already here", Updated: "2026-09-01T00:00:00Z"},
	}, time.Now(), false); err != nil {
		t.Fatal(err)
	}

	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Failures) != 1 || res.Failures[0].Key != "PLAT-501" {
		t.Fatalf("failure names the real key: %+v", res.Failures)
	}
	if pend, _ := repo.PendingForKey(ctx, "p1", temp); len(pend) != 0 {
		t.Errorf("the temp key's journal is cleared so a retry does not repost: %+v", pend)
	}
	act, _ := repo.ListActivity(ctx, "p1", temp, 0)
	found := false
	for _, a := range act {
		if a.Action == "created" && strings.Contains(a.Note, "PLAT-501") {
			found = true
		}
	}
	if !found {
		t.Errorf("audited under the temp key with the real key in the note: %+v", act)
	}
	if len(f.creates) != 1 {
		t.Fatalf("the draft was posted once: %v", f.creates)
	}

	if _, err := eng.Commit(ctx, "p1", "PLAT"); err != nil {
		t.Fatal(err)
	}
	if len(f.creates) != 1 {
		t.Errorf("a retry must not post the draft again: %d", len(f.creates))
	}
}

func TestCommitPushesTheRealParentAfterADraftEpicIsCreated(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	temp, err := repo.CreateDraft(ctx, "p1", "PLAT", backend.IssueDraft{Type: backend.TypeEpic, Summary: "New epic"})
	if err != nil {
		t.Fatal(err)
	}
	if err := repo.EditField(ctx, "p1", "PLAT-2", "parentKey", temp); err != nil {
		t.Fatalf("parent PLAT-2 to the draft epic: %v", err)
	}
	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Created) != 1 || res.Created[0].Key != "PLAT-501" || strings.Join(res.Committed, ",") != "PLAT-2" {
		t.Fatalf("result: %+v", res)
	}
	found := false
	for _, u := range f.updates {
		if u == "PLAT-2 parentKey=PLAT-501" {
			found = true
		}
	}
	if !found {
		t.Errorf("the story's parentKey must push the real key, not the temp one: %v", f.updates)
	}
	iss, _ := repo.GetIssue(ctx, "p1", "PLAT-2")
	if iss.ParentKey != "PLAT-501" {
		t.Errorf("row: %+v", iss)
	}
	pend, _ := repo.ListPendingChanges(ctx, "p1")
	for _, p := range pend {
		if p.AfterVal == temp {
			t.Errorf("no pending row still names the temp key: %+v", p)
		}
	}
}

func TestAnEditNamingAnUncreatedDraftWaits(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	temp, err := repo.CreateDraft(ctx, "p1", "PLAT", backend.IssueDraft{Type: backend.TypeEpic, Summary: "New epic"})
	if err != nil {
		t.Fatal(err)
	}
	if err := repo.EditField(ctx, "p1", "PLAT-2", "parentKey", temp); err != nil {
		t.Fatalf("parent PLAT-2 to the draft epic: %v", err)
	}
	f.createErr = errors.New("POST failed: 400 Severity is required")

	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	for _, u := range f.updates {
		if strings.HasPrefix(u, "PLAT-2") {
			t.Errorf("the story must not be pushed while its epic is still a draft: %v", f.updates)
		}
	}
	if len(res.Failures) != 1 || !strings.Contains(res.Failures[0].Error, "Severity") || res.Failures[0].Key != temp {
		t.Fatalf("one failure, the create's: %+v", res.Failures)
	}
	if len(res.Held) != 1 || res.Held[0].Key != "PLAT-2" || res.Held[0].Reason != "waits for "+temp+", which Jira refused" {
		t.Errorf("the story's edit is held with the reason: %+v", res.Held)
	}
	pend, err := repo.PendingForKey(ctx, "p1", "PLAT-2")
	if err != nil || len(pend) != 1 {
		t.Errorf("the story's pending row is still there: %+v %v", pend, err)
	}
}

func TestFailuresKeepTheRowsForNextTime(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	_ = repo.EditField(ctx, "p1", "PLAT-1", "summary", "uno")
	_ = repo.EditField(ctx, "p1", "PLAT-2", "summary", "dos")
	temp, _ := repo.CreateDraft(ctx, "p1", "PLAT", backend.IssueDraft{Type: backend.TypeTask, Summary: "d"})
	f.updateErr["PLAT-1"] = errors.New("PUT failed: 400 summary too long")
	f.createErr = errors.New("POST failed: 400 Severity is required")
	f.getErr["PLAT-2"] = errors.New("GET failed: 502")
	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Failures) != 3 || len(res.Committed) != 0 || len(res.Created) != 0 || res.Remaining != 3 {
		t.Errorf("result: %+v", res)
	}
	keys := map[string]string{}
	for _, fl := range res.Failures {
		keys[fl.Key] = fl.Error
	}
	if !strings.Contains(keys["PLAT-1"], "summary too long") || !strings.Contains(keys[temp], "Severity") || !strings.Contains(keys["PLAT-2"], "502") {
		t.Errorf("failures: %v", keys)
	}
	if pend, _ := repo.ListPendingChanges(ctx, "p1"); len(pend) != 3 {
		t.Errorf("all rows kept: %+v", pend)
	}
	if _, err := repo.GetIssue(ctx, "p1", temp); err != nil {
		t.Errorf("draft kept: %v", err)
	}
}

func TestCommitWithNothingPendingIsEmpty(t *testing.T) {
	eng, _, f := setup(t)
	res, err := eng.Commit(context.Background(), "p1", "PLAT")
	if err != nil || len(res.Committed)+len(res.Created)+len(res.Conflicts)+len(res.Failures) != 0 || res.Remaining != 0 {
		t.Errorf("empty: %+v %v", res, err)
	}
	if res.Committed == nil || res.Created == nil || res.Conflicts == nil || res.Failures == nil {
		t.Error("slices are non-nil so the frontend sees [] not null")
	}
	if len(f.updates) != 0 {
		t.Error("no writes")
	}
}

func TestCommitPushesLinksAfterEditsAndClearsTheDetail(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	_ = repo.WriteDetail(ctx, "p1", "PLAT-1", backend.IssueDetail{Description: "cached"}, time.Now())
	_ = repo.EditField(ctx, "p1", "PLAT-1", "summary", "uno")
	_ = repo.AddLink(ctx, "p1", "PLAT-1", backend.LinkDraft{Type: "Relates", Direction: "outward", ToKey: "XT-9", ToSummary: "A test", ToType: "Test"})
	_ = repo.AddLink(ctx, "p1", "PLAT-2", backend.LinkDraft{Type: "Relates", Direction: "inward", ToKey: "PAY-1"})
	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	if strings.Join(res.Committed, ",") != "PLAT-1" || len(res.Linked) != 2 || res.Remaining != 0 {
		t.Errorf("result: %+v", res)
	}
	if len(f.links) != 2 || f.links[0] != "PLAT-1 outward Relates XT-9" || f.links[1] != "PLAT-2 inward Relates PAY-1" {
		t.Errorf("links pushed in key order after the edit: %v", f.links)
	}
	if len(f.updates) != 1 {
		t.Errorf("the edit was pushed once: %v", f.updates)
	}
	if _, _, ok, _ := repo.ReadDetail(ctx, "p1", "PLAT-1"); ok {
		t.Error("the detail cache is dropped after a link push")
	}
	act, _ := repo.ListActivity(ctx, "p1", "PLAT-2", 0)
	if len(act) != 2 || act[0].Action != "commit" || act[0].EntityType != issuerepo.EntityLink {
		t.Errorf("link commit audited: %+v", act)
	}
}

func TestCommitLinksFromADraftFollowTheRealKey(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	temp, _ := repo.CreateDraft(ctx, "p1", "PLAT", backend.IssueDraft{Type: backend.TypeTask, Summary: "Draft with a link"})
	_ = repo.AddLink(ctx, "p1", temp, backend.LinkDraft{Type: "Relates", Direction: "outward", ToKey: "XT-9"})
	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Created) != 1 || len(res.Linked) != 1 || res.Linked[0].Key != "PLAT-501" || res.Remaining != 0 {
		t.Errorf("result: %+v", res)
	}
	if len(f.links) != 1 || f.links[0] != "PLAT-501 outward Relates XT-9" {
		t.Errorf("the link is pushed under the real key: %v", f.links)
	}
}

func TestLinkFromAFailedDraftIsLeftForNextTime(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	temp, _ := repo.CreateDraft(ctx, "p1", "PLAT", backend.IssueDraft{Type: backend.TypeTask, Summary: "New task"})
	_ = repo.AddLink(ctx, "p1", temp, backend.LinkDraft{Type: "Relates", Direction: "outward", ToKey: "XT-9"})
	f.createErr = errors.New("POST failed: 400 Severity is required")
	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	if len(f.links) != 0 {
		t.Errorf("a link still under a draft key must not be pushed: %v", f.links)
	}
	if links, _ := repo.PendingLinks(ctx, "p1", temp); len(links) != 1 {
		t.Errorf("the link row stays pending: %+v", links)
	}
	if len(res.Failures) != 1 || res.Failures[0].Key != temp {
		t.Errorf("exactly one failure, the create's: %+v", res.Failures)
	}
}

func TestLinkFailureKeepsTheRow(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	_ = repo.AddLink(ctx, "p1", "PLAT-1", backend.LinkDraft{Type: "Relates", Direction: "outward", ToKey: "XT-9"})
	f.linkErr = errors.New("POST failed: 404 XT-9 does not exist")
	res, _ := eng.Commit(ctx, "p1", "PLAT")
	if len(res.Failures) != 1 || res.Failures[0].Key != "PLAT-1" || !strings.Contains(res.Failures[0].Error, "XT-9") || res.Remaining != 1 {
		t.Errorf("result: %+v", res)
	}
	if links, _ := repo.PendingLinks(ctx, "p1", "PLAT-1"); len(links) != 1 {
		t.Errorf("row kept: %+v", links)
	}
}

// The two lookups the forms use; neither sync nor commit calls them.
func (f *fake) SearchUsers(context.Context, string, string) ([]backend.User, error) {
	return nil, nil
}
func (f *fake) Priorities(context.Context) ([]string, error) { return nil, nil }

func (f *fake) SubtaskTypeName(context.Context, string) (string, error) { return "Technical task", nil }

// A create that could not confirm one of the draft's extra fields leaves it
// out rather than letting Jira refuse the whole create. The user typed that
// value, so the Commit result carries what did not go: dropping it in
// silence would be the create quietly disagreeing with the draft.
func TestCommitReportsTheFieldsACreateLeftOut(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	f.leftOut = map[string][]string{"New bug": {"Team (customfield_10253)"}}
	temp, err := repo.CreateDraft(ctx, "p1", "PLAT", backend.IssueDraft{Type: backend.TypeBug, Summary: "New bug"})
	if err != nil {
		t.Fatal(err)
	}
	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Created) != 1 || res.Created[0].TempKey != temp {
		t.Fatalf("result: %+v", res)
	}
	// The create still counted as a success: a field TAM could not confirm
	// is not a reason to fail the issue.
	if len(res.Failures) != 0 {
		t.Errorf("the create is not a failure: %+v", res.Failures)
	}
	if got := res.Created[0].LeftOut; len(got) != 1 || got[0] != "Team (customfield_10253)" {
		t.Errorf("leftOut = %+v, want the field the create did not send", got)
	}
}

// DeleteLink records the id of every link deleted (#612).
func (f *fake) DeleteLink(_ context.Context, id string) error {
	if f.linkErr != nil {
		return f.linkErr
	}
	f.unlinked = append(f.unlinked, id)
	return nil
}
