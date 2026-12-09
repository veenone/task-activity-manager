package reviewsession_test

import (
	"strings"
	"testing"

	"agile-suite/xtm/internal/reviewsession"
)

func newSeries(t *testing.T, svc *reviewsession.Service, filter string) reviewsession.Series {
	t.Helper()
	s, err := svc.CreateSeries("p1", reviewsession.Series{
		Title: "Sprint review", Cadence: "every sprint", Filter: filter, Facilitator: "lead",
		EligibleStatuses: []string{"Open", "To Do"}, TargetPlan: "QA-TP-1", ApproveStatus: "Ready",
		ApproveLabels: []string{"reviewed"}, ReworkStatus: "In Progress", ReworkLabel: "needs-rework",
	})
	if err != nil {
		t.Fatalf("create series: %v", err)
	}
	return s
}

func TestSeriesRejectsABlankTitleAndABrokenFilter(t *testing.T) {
	svc, _ := newService(t)
	if _, err := svc.CreateSeries("p1", reviewsession.Series{Title: " "}); err == nil {
		t.Error("created a series without a title")
	}
	if _, err := svc.CreateSeries("p1", reviewsession.Series{Title: "x", Filter: "{not json"}); err == nil {
		t.Error("created a series with a filter that is not JSON")
	}
}

func TestStartFromSeriesFillsTheScopeFromTheFilter(t *testing.T) {
	svc, _ := newService(t)
	series := newSeries(t, svc, `{"status":"Open"}`)
	sess, res, err := svc.StartFromSeries("p1", series.ID, "")
	if err != nil {
		t.Fatal(err)
	}
	if len(sess.Items) != 1 || sess.Items[0].TestKey != "QA-1" || len(res.Refused) != 0 {
		t.Errorf("items = %+v, refused = %+v", sess.Items, res.Refused)
	}
	if sess.SeriesID != series.ID || sess.TargetPlan != "QA-TP-1" || sess.ApproveStatus != "Ready" ||
		sess.ReworkLabel != "needs-rework" || sess.Facilitator != "lead" || sess.State != reviewsession.StateDraft {
		t.Errorf("session = %+v", sess)
	}
	if !strings.HasPrefix(sess.Title, "Sprint review ") {
		t.Errorf("default title = %q", sess.Title)
	}
	named, _, _ := svc.StartFromSeries("p1", series.ID, "Sprint 14")
	if named.Title != "Sprint 14" {
		t.Errorf("title = %q", named.Title)
	}
}

func TestStartFromSeriesRefusesTestsTheSeriesDoesNotReview(t *testing.T) {
	svc, _ := newService(t)
	series := newSeries(t, svc, `{}`) // every test, including QA-3 which is Done
	sess, res, err := svc.StartFromSeries("p1", series.ID, "All")
	if err != nil {
		t.Fatal(err)
	}
	if len(sess.Items) != 2 || len(res.Refused) != 1 || res.Refused[0].Key != "QA-3" {
		t.Errorf("items = %d, refused = %+v", len(sess.Items), res.Refused)
	}
}

func TestSeriesShowsEachSessionsDecisionCounts(t *testing.T) {
	svc, _ := newService(t)
	series := newSeries(t, svc, `{}`)
	first, _, _ := svc.StartFromSeries("p1", series.ID, "Sprint 1")
	// Closing the first queues status changes, which would make the same tests
	// ineligible for the second, so both are scoped before it closes.
	second, _, _ := svc.StartFromSeries("p1", series.ID, "Sprint 2")
	_ = svc.Start("p1", first.ID)
	_, _ = svc.Decide("p1", first.ID, "QA-1", reviewsession.Decision{Decision: reviewsession.DecisionApprove})
	_, _ = svc.Decide("p1", first.ID, "QA-2", reviewsession.Decision{Decision: reviewsession.DecisionRework})
	if _, err := svc.Close("p1", first.ID, allowAll); err != nil {
		t.Fatal(err)
	}
	_ = svc.Start("p1", second.ID)
	_, _ = svc.Decide("p1", second.ID, "QA-1", reviewsession.Decision{Decision: reviewsession.DecisionDefer})
	// An ad hoc session belongs to no series.
	newSession(t, svc)

	got, err := svc.GetSeries("p1", series.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Sessions) != 2 || got.Sessions[0].Title != "Sprint 1" || got.Sessions[1].Title != "Sprint 2" {
		t.Fatalf("sessions = %+v", got.Sessions)
	}
	a, b := got.Sessions[0], got.Sessions[1]
	if a.Items != 2 || a.Approved != 1 || a.Rework != 1 || a.Deferred != 0 || a.Undecided != 0 {
		t.Errorf("first = %+v", a)
	}
	if b.Items != 2 || b.Approved != 0 || b.Deferred != 1 || b.Undecided != 1 {
		t.Errorf("second = %+v", b)
	}
	list, _ := svc.ListSeries("p1")
	if len(list) != 1 || list[0].SessionCount != 2 {
		t.Errorf("list = %+v", list)
	}
}

func TestChangingASeriesLeavesItsSessionsAlone(t *testing.T) {
	svc, _ := newService(t)
	series := newSeries(t, svc, `{}`)
	sess, _, _ := svc.StartFromSeries("p1", series.ID, "Sprint 1")
	series.ApproveStatus = "Done"
	if err := svc.UpdateSeries("p1", series); err != nil {
		t.Fatal(err)
	}
	if got, _ := svc.Get("p1", sess.ID); got.ApproveStatus != "Ready" {
		t.Errorf("session approve status = %q", got.ApproveStatus)
	}
	next, _, _ := svc.StartFromSeries("p1", series.ID, "Sprint 2")
	if next.ApproveStatus != "Done" {
		t.Errorf("new session approve status = %q", next.ApproveStatus)
	}
}

func TestDeletingASeriesKeepsItsSessions(t *testing.T) {
	svc, _ := newService(t)
	series := newSeries(t, svc, `{}`)
	sess, _, _ := svc.StartFromSeries("p1", series.ID, "Sprint 1")
	if err := svc.DeleteSeries("p1", series.ID); err != nil {
		t.Fatal(err)
	}
	got, err := svc.Get("p1", sess.ID)
	if err != nil || got.SeriesID != "" {
		t.Errorf("session after delete = %+v, %v", got, err)
	}
	if _, err := svc.GetSeries("p1", series.ID); err == nil {
		t.Error("series still readable after delete")
	}
	if _, _, err := svc.StartFromSeries("p1", series.ID, "x"); err == nil {
		t.Error("started a session from a deleted series")
	}
}
