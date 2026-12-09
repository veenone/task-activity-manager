package confluence_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"agile-suite/core/confluence"
)

var ctx = context.Background()

func pub(prev *confluence.Record) confluence.Publication {
	return confluence.Publication{App: "XTM", Space: "QA", Parent: "root", Title: "Review: Sprint 12", Body: "<p>v1</p>", Previous: prev}
}

func TestPublishCreatesThePageAndReturnsItsRecord(t *testing.T) {
	space := confluence.NewMemorySpace()
	out, rec, err := confluence.Publish(ctx, space, pub(nil), false)
	if err != nil || out.Ask != "" || rec == nil {
		t.Fatalf("out %+v rec %v err %v", out, rec, err)
	}
	page, err := space.GetPageStorage(ctx, rec.ID)
	if err != nil || page.Body != "<p>v1</p>" || page.Title != "Review: Sprint 12" || out.PageID != rec.ID || rec.Version != page.Version {
		t.Errorf("page %+v rec %+v out %+v err %v", page, rec, out, err)
	}
	if len(page.AncestorIDs) != 1 || page.AncestorIDs[0] != "root" {
		t.Errorf("parent = %v", page.AncestorIDs)
	}
}

func TestPublishUpdatesItsOwnPage(t *testing.T) {
	space := confluence.NewMemorySpace()
	_, rec, _ := confluence.Publish(ctx, space, pub(nil), false)
	next := pub(rec)
	next.Body = "<p>v2</p>"
	out, rec2, err := confluence.Publish(ctx, space, next, false)
	if err != nil || out.Ask != "" || rec2 == nil || rec2.ID != rec.ID || rec2.Version != rec.Version+1 {
		t.Fatalf("out %+v rec %+v err %v", out, rec2, err)
	}
	if page, _ := space.GetPageStorage(ctx, rec.ID); page.Body != "<p>v2</p>" {
		t.Errorf("body = %q", page.Body)
	}
}

func TestPublishAsksBeforeTakingOverAPageItDidNotWrite(t *testing.T) {
	space := confluence.NewMemorySpace()
	theirs, _ := space.CreatePage(ctx, "QA", "", "Review: Sprint 12", "<p>theirs</p>")
	out, rec, err := confluence.Publish(ctx, space, pub(nil), false)
	if err != nil || rec != nil || !strings.Contains(out.Ask, "XTM did not write it") {
		t.Fatalf("out %+v rec %v err %v", out, rec, err)
	}
	if page, _ := space.GetPageStorage(ctx, theirs.ID); page.Body != "<p>theirs</p>" {
		t.Fatal("asking wrote the page")
	}
	_, rec, err = confluence.Publish(ctx, space, pub(nil), true)
	if err != nil || rec == nil || rec.ID != theirs.ID {
		t.Fatalf("confirmed publish = %v, %v", rec, err)
	}
}

func TestPublishAsksBeforeReplacingAnEditMadeInConfluence(t *testing.T) {
	space := confluence.NewMemorySpace()
	_, rec, _ := confluence.Publish(ctx, space, pub(nil), false)
	if _, err := space.UpdatePage(ctx, rec.ID, "Review: Sprint 12", "<p>edited</p>", rec.Version+1); err != nil {
		t.Fatal(err)
	}
	out, again, err := confluence.Publish(ctx, space, pub(rec), false)
	if err != nil || again != nil || !strings.Contains(out.Ask, "since XTM published it") {
		t.Fatalf("out %+v rec %v err %v", out, again, err)
	}
	if _, again, err = confluence.Publish(ctx, space, pub(rec), true); err != nil || again == nil {
		t.Fatalf("confirmed = %v, %v", again, err)
	}
}

func TestAPageDeletedInConfluenceIsCreatedAgain(t *testing.T) {
	space := confluence.NewMemorySpace()
	out, rec, err := confluence.Publish(ctx, space, pub(&confluence.Record{ID: "gone", Version: 3}), false)
	if err != nil || out.Ask != "" || rec == nil || rec.ID == "gone" {
		t.Fatalf("out %+v rec %v err %v", out, rec, err)
	}
}

func TestAFailedWriteReturnsNoRecord(t *testing.T) {
	space := confluence.NewMemorySpace()
	space.Fail = errors.New("503")
	if _, rec, err := confluence.Publish(ctx, space, pub(nil), false); err == nil || rec != nil {
		t.Fatalf("rec %v err %v", rec, err)
	}
}
