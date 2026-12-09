package reviewsession_test

import (
	"context"
	"strings"
	"testing"

	"agile-suite/core/confluence"
	"agile-suite/xtm/internal/reviewsession"
)

var bg = context.Background()

var to = reviewsession.Target{Space: "QA", Parent: "root"}

// closedSession closes a session with one approved test whose remarks hold
// markup and a control character, which the page must escape and drop.
func closedSession(t *testing.T, svc *reviewsession.Service, title, key string) reviewsession.Session {
	t.Helper()
	s, err := svc.Create("p1", reviewsession.Session{Title: title, Facilitator: "lead", ApproveStatus: "Ready"})
	if err != nil {
		t.Fatal(err)
	}
	_, _ = svc.AddTests("p1", s.ID, []string{key})
	_ = svc.Start("p1", s.ID)
	_, _ = svc.Decide("p1", s.ID, key, reviewsession.Decision{Decision: "approve", Remarks: "use <b>bold</b>\x01 steps"})
	if _, err := svc.Close("p1", s.ID, allowAll); err != nil {
		t.Fatal(err)
	}
	got, _ := svc.Get("p1", s.ID)
	return got
}

func TestPublishWritesAClosedSessionOnce(t *testing.T) {
	svc, _ := newService(t)
	space := confluence.NewMemorySpace()
	draft := newSession(t, svc)
	if _, err := svc.Publish(bg, space, to, "p1", draft.ID, false); err == nil {
		t.Fatal("published a session that is not closed")
	}

	s := closedSession(t, svc, "Sprint 12", "QA-1")
	out, err := svc.Publish(bg, space, to, "p1", s.ID, false)
	if err != nil || out.Ask != "" || out.PageID == "" {
		t.Fatalf("publish = %+v, %v", out, err)
	}
	page, _ := space.GetPageStorage(bg, out.PageID)
	if !strings.HasPrefix(page.Title, "Test review: Sprint 12 (") {
		t.Errorf("title = %q", page.Title)
	}
	for _, want := range []string{"QA-1", "Login works", "Approved", "Ready", "use &lt;b&gt;bold&lt;/b&gt; steps", "lead"} {
		if !strings.Contains(page.Body, want) {
			t.Errorf("body lacks %q:\n%s", want, page.Body)
		}
	}
	if strings.ContainsRune(page.Body, 0x01) {
		t.Error("body holds a control character Confluence refuses")
	}
	if got, _ := svc.Get("p1", s.ID); got.ConfluencePageID != out.PageID {
		t.Errorf("recorded page = %q", got.ConfluencePageID)
	}

	// An edit made in Confluence is not replaced without a yes.
	if _, err := space.UpdatePage(bg, out.PageID, page.Title, "<p>edited</p>", page.Version+1); err != nil {
		t.Fatal(err)
	}
	again, err := svc.Publish(bg, space, to, "p1", s.ID, false)
	if err != nil || again.Ask == "" {
		t.Fatalf("republish over an edit = %+v, %v", again, err)
	}
	if again, err = svc.Publish(bg, space, to, "p1", s.ID, true); err != nil || again.PageID != out.PageID {
		t.Fatalf("confirmed = %+v, %v", again, err)
	}
}

func TestPublishIndexLinksEachSessionPage(t *testing.T) {
	svc, _ := newService(t)
	space := confluence.NewMemorySpace()
	a := closedSession(t, svc, "Sprint 12", "QA-1")
	b := closedSession(t, svc, "Sprint 13", "QA-2")
	if _, err := svc.Publish(bg, space, to, "p1", a.ID, false); err != nil {
		t.Fatal(err)
	}
	_, err := svc.PublishIndex(bg, space, to, "p1", "Test reviews Q4", []string{a.ID, b.ID}, false)
	if err == nil || !strings.Contains(err.Error(), "Sprint 13") {
		t.Fatalf("index with an unpublished session: %v", err)
	}
	if _, err := svc.Publish(bg, space, to, "p1", b.ID, false); err != nil {
		t.Fatal(err)
	}
	out, err := svc.PublishIndex(bg, space, to, "p1", "Test reviews Q4", []string{a.ID, b.ID}, false)
	if err != nil || out.Ask != "" {
		t.Fatalf("index = %+v, %v", out, err)
	}
	page, _ := space.GetPageStorage(bg, out.PageID)
	if page.Title != "Test reviews Q4" || strings.Count(page.Body, "<ac:link>") != 2 ||
		!strings.Contains(page.Body, `ri:content-title="Test review: Sprint 13 (`) {
		t.Errorf("index page %q:\n%s", page.Title, page.Body)
	}
	// The index is XTM's page now, so publishing it again updates it quietly.
	if again, err := svc.PublishIndex(bg, space, to, "p1", "Test reviews Q4", []string{a.ID}, false); err != nil || again.Ask != "" || again.PageID != out.PageID {
		t.Fatalf("republish index = %+v, %v", again, err)
	}
}

func TestForgetPagesSendsTheNextPublishThroughTheTitleCheck(t *testing.T) {
	svc, _ := newService(t)
	space := confluence.NewMemorySpace()
	s := closedSession(t, svc, "Sprint 12", "QA-1")
	if _, err := svc.Publish(bg, space, to, "p1", s.ID, false); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.PublishIndex(bg, space, to, "p1", "Index", []string{s.ID}, false); err != nil {
		t.Fatal(err)
	}
	if err := svc.ForgetPages("p1"); err != nil {
		t.Fatal(err)
	}
	if got, _ := svc.Get("p1", s.ID); got.ConfluencePageID != "" {
		t.Errorf("page id kept: %q", got.ConfluencePageID)
	}
	if out, err := svc.Publish(bg, space, to, "p1", s.ID, false); err != nil || out.Ask == "" {
		t.Errorf("publish after forgetting = %+v, %v", out, err)
	}
	if out, err := svc.PublishIndex(bg, space, to, "p1", "Index", []string{}, false); err != nil || out.Ask == "" {
		t.Errorf("index after forgetting = %+v, %v", out, err)
	}
}
