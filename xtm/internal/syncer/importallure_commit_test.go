package syncer_test

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"slices"
	"strings"
	"sync"
	"testing"

	"agile-suite/xtm/internal/backend/xray"
	"agile-suite/xtm/internal/jira"
	"agile-suite/xtm/internal/syncer"
	"agile-suite/xtm/internal/testrepo"
)

// An allure-code file imported into XTM reaches Jira on commit: each test is
// created, and its steps and requirement link use the key Jira assigned.
func TestCommitImportedAllureFile(t *testing.T) {
	repo := datasetRepo(t)
	data, err := os.ReadFile("../testrepo/testdata/allure/server.csv")
	if err != nil {
		t.Fatal(err)
	}
	recs, err := testrepo.ParseRecords(data, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := repo.ImportTests("p1", "SHOP", recs, testrepo.ImportMapping{
		Summary: "Summary", Folder: "Test Repo", Requirements: "Requirement", Existing: "skip",
		Action: "Action", Data: "Data", Expected: "Result",
	}, false, false, nil); err != nil {
		t.Fatal(err)
	}

	var mu sync.Mutex
	created, steps, links := 0, 0, []string{}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		body, _ := io.ReadAll(r.Body)
		if strings.Contains(r.URL.Path+string(body), "NEW-") {
			t.Errorf("%s %s used a temporary key: %s", r.Method, r.URL.Path, body)
		}
		switch {
		case r.URL.Path == "/rest/api/2/issuetype":
			_, _ = w.Write([]byte(`[{"id":"5","name":"Test"}]`))
		case r.URL.Path == "/rest/api/2/issue" && r.Method == http.MethodPost:
			created++
			_, _ = fmt.Fprintf(w, `{"key":"SHOP-%d"}`, 100+created)
		case r.URL.Path == "/rest/api/2/issueLink" && r.Method == http.MethodPost:
			links = append(links, string(body))
			w.WriteHeader(http.StatusCreated)
		case strings.HasPrefix(r.URL.Path, "/rest/api/2/issue/"):
			_, _ = w.Write([]byte(`{"id":"1","fields":{"updated":""}}`))
		case strings.Contains(r.URL.Path, "/step") && r.Method != http.MethodGet:
			steps++
			_, _ = fmt.Fprintf(w, `{"id":%d}`, steps)
		default:
			_, _ = w.Write([]byte(`{}`))
		}
	}))
	defer srv.Close()

	res, err := syncer.New(xray.New(jira.NewClient(srv.URL, "t")), repo).
		CommitChanges(context.Background(), "p1", "SHOP")
	if err != nil {
		t.Fatal(err)
	}
	if created != 5 || len(res.Created) != 5 {
		t.Fatalf("created %d issues, reported %d, want 5 (failed %+v)", created, len(res.Created), res.Failed)
	}
	if want := []syncer.CommitCount{{Kind: "test", Count: 5}, {Kind: "new folder", Count: 2}}; !slices.Equal(res.Counts, want) {
		t.Errorf("counts = %v, want %v", res.Counts, want)
	}
	if steps != 10 {
		t.Errorf("%d steps written, want 10", steps)
	}
	if len(links) != 4 {
		t.Errorf("%d requirement links, want 4: %v", len(links), links)
	}
	for _, l := range links {
		if !json.Valid([]byte(l)) || !strings.Contains(l, `"SHOP-10`) {
			t.Errorf("link body %s", l)
		}
	}

	// The export for allure-code (#787) finds every test under its new key.
	data, exp, err := repo.BuildAllureExport("p1", testrepo.Query{}, nil, repo.ListTestSteps)
	if err != nil {
		t.Fatal(err)
	}
	if exp.Tests != 5 || exp.Pending != 0 || exp.Changed != 0 || strings.Contains(string(data), "NEW-") {
		t.Errorf("export after commit = %+v, want 5 tests with keys and no changes", exp)
	}
}
