package reviewsession_test

import (
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"agile-suite/xtm/internal/reviewsession"
	"agile-suite/xtm/internal/store"
	"agile-suite/xtm/internal/testrepo"
)

// newService opens a fresh store with three synced tests and one Test Plan.
// QA-3 is in a status the sessions below never accept.
func newService(t *testing.T) (*reviewsession.Service, *testrepo.Repository) {
	t.Helper()
	st, err := store.Open(filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	t.Cleanup(func() { _ = st.Close() })
	repo := testrepo.NewRepository(st)
	if err := repo.UpsertTests("p1", []testrepo.TestCase{
		{Key: "QA-1", ID: "1", Summary: "Login works", Status: "Open", Labels: []string{"smoke"}, FixVersions: []string{"1.5.0"}},
		{Key: "QA-2", ID: "2", Summary: "Logout works", Status: "To Do"},
		{Key: "QA-3", ID: "3", Summary: "Export works", Status: "Done"},
	}); err != nil {
		t.Fatalf("seed tests: %v", err)
	}
	if err := repo.UpsertContainers("p1", []testrepo.Container{{Key: "QA-TP-1", Kind: "testplan", Summary: "Release plan"}}); err != nil {
		t.Fatalf("seed plan: %v", err)
	}
	return reviewsession.New(st, repo), repo
}

func newSession(t *testing.T, svc *reviewsession.Service) reviewsession.Session {
	t.Helper()
	s, err := svc.Create("p1", reviewsession.Session{
		Title:              "Sprint 12 review",
		Facilitator:        "lead",
		EligibleStatuses:   []string{"Open", "To Do"},
		TargetPlan:         "QA-TP-1",
		ApproveStatus:      "Ready",
		ApproveLabels:      []string{"reviewed"},
		ApproveFixVersions: []string{"1.6.0"},
		ReworkStatus:       "In Progress",
		ReworkLabel:        "needs-rework",
	})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	return s
}

func TestCreateNeedsATitle(t *testing.T) {
	svc, _ := newService(t)
	if _, err := svc.Create("p1", reviewsession.Session{Title: "  "}); err == nil {
		t.Fatal("created a session without a title")
	}
}

func TestDefaultsComeFromTheLatestSession(t *testing.T) {
	svc, _ := newService(t)
	empty, err := svc.Defaults("p1")
	if err != nil || len(empty.EligibleStatuses) != 0 || empty.ApproveStatus != "" {
		t.Fatalf("defaults with no session = %+v, err %v", empty, err)
	}
	newSession(t, svc)
	got, err := svc.Defaults("p1")
	if err != nil {
		t.Fatalf("defaults: %v", err)
	}
	if got.Title != "" || got.ID != "" {
		t.Errorf("defaults carry the old title or id: %+v", got)
	}
	if !reflect.DeepEqual(got.EligibleStatuses, []string{"Open", "To Do"}) || got.TargetPlan != "QA-TP-1" ||
		got.ReworkLabel != "needs-rework" || !reflect.DeepEqual(got.ApproveFixVersions, []string{"1.6.0"}) {
		t.Errorf("defaults = %+v", got)
	}
	if other, _ := svc.Defaults("p2"); len(other.EligibleStatuses) != 0 {
		t.Errorf("another profile's defaults leaked: %+v", other)
	}
}

func TestAddTestsRefusesIneligibleAndUnknownTests(t *testing.T) {
	svc, _ := newService(t)
	s := newSession(t, svc)
	res, err := svc.AddTests("p1", s.ID, []string{"QA-1", "QA-3", "QA-404", "QA-2", "QA-1"})
	if err != nil {
		t.Fatalf("add: %v", err)
	}
	if !reflect.DeepEqual(res.Added, []string{"QA-1", "QA-2"}) {
		t.Errorf("added = %v", res.Added)
	}
	reasons := map[string]string{}
	for _, r := range res.Refused {
		reasons[r.Key] = r.Reason
	}
	if !strings.Contains(reasons["QA-3"], "Done") || reasons["QA-404"] == "" || len(reasons) != 2 {
		t.Errorf("refused = %+v", res.Refused)
	}
	got, err := svc.Get("p1", s.ID)
	if err != nil || len(got.Items) != 2 {
		t.Fatalf("items = %+v, err %v", got.Items, err)
	}
	if got.Items[0].TestKey != "QA-1" || got.Items[0].Summary != "Login works" || got.Items[0].Status != "Open" {
		t.Errorf("snapshot = %+v", got.Items[0])
	}
}

func TestDecideFillsTheSessionDefaults(t *testing.T) {
	svc, _ := newService(t)
	s := newSession(t, svc)
	_, _ = svc.AddTests("p1", s.ID, []string{"QA-1", "QA-2"})
	if _, err := svc.Decide("p1", s.ID, "QA-1", reviewsession.Decision{Decision: "approve"}); err == nil {
		t.Fatal("decided in a draft session")
	}
	if err := svc.Start("p1", s.ID); err != nil {
		t.Fatalf("start: %v", err)
	}
	approved, err := svc.Decide("p1", s.ID, "QA-1", reviewsession.Decision{Decision: "approve", Remarks: "clear steps"})
	if err != nil {
		t.Fatalf("approve: %v", err)
	}
	if approved.TargetStatus != "Ready" || !reflect.DeepEqual(approved.Labels, []string{"reviewed"}) ||
		!reflect.DeepEqual(approved.FixVersions, []string{"1.6.0"}) || approved.Remarks != "clear steps" || approved.DecidedAt == "" {
		t.Errorf("approved = %+v", approved)
	}
	rework, err := svc.Decide("p1", s.ID, "QA-2", reviewsession.Decision{Decision: "rework", Labels: []string{}})
	if err != nil {
		t.Fatalf("rework: %v", err)
	}
	if rework.TargetStatus != "In Progress" || len(rework.Labels) != 0 || len(rework.FixVersions) != 0 {
		t.Errorf("rework with labels cleared = %+v", rework)
	}
	if _, err := svc.Decide("p1", s.ID, "QA-2", reviewsession.Decision{Decision: "maybe"}); err == nil {
		t.Error("accepted an unknown decision")
	}
}
