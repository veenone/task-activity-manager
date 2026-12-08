package reviewsession_test

import (
	"reflect"
	"sort"
	"strings"
	"testing"

	"agile-suite/xtm/internal/reviewsession"
	"agile-suite/xtm/internal/testrepo"
)

func allowAll(string, string, string) (string, error) { return "", nil }

func inPlan(t *testing.T, repo *testrepo.Repository, key string) bool {
	t.Helper()
	plans, err := repo.ListContainersForTest("p1", key)
	if err != nil {
		t.Fatalf("containers for %s: %v", key, err)
	}
	for _, p := range plans {
		if p.Key == "QA-TP-1" {
			return true
		}
	}
	return false
}

func TestCloseJournalsEveryDecision(t *testing.T) {
	svc, repo := newService(t)
	s := newSession(t, svc)
	_, _ = svc.AddTests("p1", s.ID, []string{"QA-1", "QA-2"})
	_ = svc.Start("p1", s.ID)
	_, _ = svc.Decide("p1", s.ID, "QA-1", reviewsession.Decision{Decision: "approve", Remarks: "clear steps"})
	_, _ = svc.Decide("p1", s.ID, "QA-2", reviewsession.Decision{Decision: "rework", Remarks: "steps missing"})

	res, err := svc.Close("p1", s.ID, allowAll)
	if err != nil {
		t.Fatalf("close: %v", err)
	}
	if !reflect.DeepEqual(res.Applied, []string{"QA-1", "QA-2"}) || len(res.Skipped) != 0 {
		t.Fatalf("result = %+v", res)
	}

	qa1, err := repo.GetTest("p1", "QA-1")
	if err != nil {
		t.Fatalf("get QA-1: %v", err)
	}
	if qa1.Status != "Ready" {
		t.Errorf("QA-1 status = %q", qa1.Status)
	}
	labels := append([]string(nil), qa1.Labels...)
	sort.Strings(labels)
	if !reflect.DeepEqual(labels, []string{"reviewed", "smoke"}) {
		t.Errorf("QA-1 labels = %v", qa1.Labels)
	}
	if !reflect.DeepEqual(qa1.FixVersions, []string{"1.5.0", "1.6.0"}) {
		t.Errorf("QA-1 fix versions = %v", qa1.FixVersions)
	}
	review, err := repo.GetTestReview("p1", "QA-1")
	if err != nil || review.Verdict != "approved" || review.Note != "clear steps" || review.Reviewer != "lead" {
		t.Errorf("QA-1 review = %+v, err %v", review, err)
	}
	if !inPlan(t, repo, "QA-1") {
		t.Error("QA-1 was not added to the target plan")
	}
	if inPlan(t, repo, "QA-2") {
		t.Error("QA-2 went into the plan on a rework decision")
	}

	qa2, _ := repo.GetTest("p1", "QA-2")
	if qa2.Status != "In Progress" || !reflect.DeepEqual(qa2.Labels, []string{"needs-rework"}) || len(qa2.FixVersions) != 0 {
		t.Errorf("QA-2 = status %q labels %v fix %v", qa2.Status, qa2.Labels, qa2.FixVersions)
	}
	if review, _ := repo.GetTestReview("p1", "QA-2"); review.Verdict != "rejected" || review.Note != "steps missing" {
		t.Errorf("QA-2 review = %+v", review)
	}

	closed, err := svc.Get("p1", s.ID)
	if err != nil || closed.State != "closed" || closed.ClosedAt == "" {
		t.Fatalf("closed session = %+v, err %v", closed, err)
	}
	for _, it := range closed.Items {
		if it.AppliedAt == "" || it.ApplyError != "" {
			t.Errorf("item %s applied_at %q error %q", it.TestKey, it.AppliedAt, it.ApplyError)
		}
	}
}

func TestCloseSkipsWhatItCannotApply(t *testing.T) {
	svc, repo := newService(t)
	s := newSession(t, svc)
	_, _ = svc.AddTests("p1", s.ID, []string{"QA-1", "QA-2"})
	_ = svc.Start("p1", s.ID)
	_, _ = svc.Decide("p1", s.ID, "QA-1", reviewsession.Decision{Decision: "approve"})
	_, _ = svc.Decide("p1", s.ID, "QA-2", reviewsession.Decision{Decision: "approve"})
	// QA-1 moved on after it was scoped; QA-2's transition needs a screen.
	if err := repo.TransitionTest("p1", "QA-1", "Blocked"); err != nil {
		t.Fatalf("move QA-1: %v", err)
	}
	before, _ := repo.ListPendingChanges("p1")
	check := func(key, from, to string) (string, error) {
		if key == "QA-2" {
			return "the transition to " + to + " asks for fields", nil
		}
		return "", nil
	}

	res, err := svc.Close("p1", s.ID, check)
	if err != nil {
		t.Fatalf("close: %v", err)
	}
	if len(res.Applied) != 0 || len(res.Skipped) != 2 {
		t.Fatalf("result = %+v", res)
	}
	reasons := map[string]string{}
	for _, r := range res.Skipped {
		reasons[r.Key] = r.Reason
	}
	if !strings.Contains(reasons["QA-1"], "Blocked") || !strings.Contains(reasons["QA-2"], "asks for fields") {
		t.Errorf("reasons = %v", reasons)
	}
	after, _ := repo.ListPendingChanges("p1")
	if len(after) != len(before) {
		t.Errorf("close journalled %d changes for skipped items", len(after)-len(before))
	}
	got, _ := svc.Get("p1", s.ID)
	if got.Items[0].ApplyError == "" || got.Items[0].AppliedAt != "" {
		t.Errorf("skipped item = %+v", got.Items[0])
	}
}

func TestDeferAndUndecidedChangeNothing(t *testing.T) {
	svc, repo := newService(t)
	s := newSession(t, svc)
	_, _ = svc.AddTests("p1", s.ID, []string{"QA-1", "QA-2"})
	_ = svc.Start("p1", s.ID)
	_, _ = svc.Decide("p1", s.ID, "QA-1", reviewsession.Decision{Decision: "defer"})
	res, err := svc.Close("p1", s.ID, allowAll)
	if err != nil || len(res.Applied) != 0 || len(res.Skipped) != 0 {
		t.Fatalf("result = %+v, err %v", res, err)
	}
	if changes, _ := repo.ListPendingChanges("p1"); len(changes) != 0 {
		t.Errorf("journalled %+v", changes)
	}
}

func TestAClosedSessionIsReadOnly(t *testing.T) {
	svc, _ := newService(t)
	s := newSession(t, svc)
	_, _ = svc.AddTests("p1", s.ID, []string{"QA-1"})
	_ = svc.Start("p1", s.ID)
	if _, err := svc.Close("p1", s.ID, allowAll); err != nil {
		t.Fatalf("close: %v", err)
	}
	if _, err := svc.Close("p1", s.ID, allowAll); err == nil {
		t.Error("closed twice")
	}
	if res, err := svc.AddTests("p1", s.ID, []string{"QA-2"}); err == nil {
		t.Errorf("added to a closed session: %+v", res)
	}
	if _, err := svc.Decide("p1", s.ID, "QA-1", reviewsession.Decision{Decision: "approve"}); err == nil {
		t.Error("decided in a closed session")
	}
	s.Title = "renamed"
	if err := svc.Update("p1", s); err == nil {
		t.Error("updated a closed session")
	}
	if err := svc.Delete("p1", s.ID); err == nil {
		t.Error("deleted a closed session")
	}
	list, err := svc.List("p1")
	if err != nil || len(list) != 1 || list[0].State != "closed" || list[0].ItemCount != 1 {
		t.Errorf("history = %+v, err %v", list, err)
	}
}
