package jira

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestUpdateAndDeleteWorklog(t *testing.T) {
	var got []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		got = append(got, r.Method+" "+r.URL.Path+" "+string(body))
		w.WriteHeader(http.StatusNoContent)
	}))
	defer srv.Close()
	c := NewClient(srv.URL, "t")

	// An empty comment is sent: leaving it out would keep the old one.
	if err := c.UpdateWorklog(context.Background(), "PLAT-1", "10001", "2026-09-29T01:00:00.000+0700", "2h", ""); err != nil {
		t.Fatal(err)
	}
	if err := c.DeleteWorklog(context.Background(), "PLAT-1", "10001"); err != nil {
		t.Fatal(err)
	}
	want := []string{
		`PUT /rest/api/2/issue/PLAT-1/worklog/10001 {"comment":"","started":"2026-09-29T01:00:00.000+0700","timeSpent":"2h"}`,
		"DELETE /rest/api/2/issue/PLAT-1/worklog/10001 ",
	}
	if len(got) != 2 || got[0] != want[0] || got[1] != want[1] {
		t.Fatalf("requests = %q", got)
	}
}
