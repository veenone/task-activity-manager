package jira

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

// The response is the shape the Xray Server/DC documentation gives for
// GET /rest/raven/1.0/api/testrun/{id}/step ("Test Runs - REST").
func TestGetRunStepsReadsStatusAndCommentOfEachStep(t *testing.T) {
	resolveRun := testRunIDHandler(t, "42")
	var gotPath string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if resolveRun(w, r) {
			return
		}
		gotPath = r.URL.Path
		_, _ = w.Write([]byte(`[
		 {"id":730,"index":2,"step":{"raw":"Submit"},"data":{"raw":"user"},"result":{"raw":"Logged in"},
		  "status":"FAIL","comment":{"raw":"500 error","rendered":"<p>500 error</p>"}},
		 {"id":729,"index":1,"step":{"raw":"Open"},"data":{"rendered":""},"result":{"raw":"Form"},"status":"PASS"}
		]`))
	}))
	defer srv.Close()

	got, err := newTestClient(srv).GetRunSteps(context.Background(), "QA-TE-1", "QA-1")
	if err != nil {
		t.Fatalf("GetRunSteps: %v", err)
	}
	if gotPath != "/rest/raven/1.0/api/testrun/42/step" {
		t.Errorf("path = %q", gotPath)
	}
	want := []RunStep{
		{ID: "729", Index: 1, Action: "Open", Expected: "Form", Status: "PASS"},
		{ID: "730", Index: 2, Action: "Submit", Data: "user", Expected: "Logged in", Status: "FAIL", Comment: "500 error"},
	}
	if len(got) != 2 || got[0] != want[0] || got[1] != want[1] {
		t.Errorf("steps = %+v, want %+v", got, want)
	}
}

func TestGetRunStepsOfATestWithNoRunIsEmpty(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNotFound)
	}))
	defer srv.Close()
	got, err := newTestClient(srv).GetRunSteps(context.Background(), "QA-TE-1", "QA-1")
	if err != nil || len(got) != 0 {
		t.Fatalf("got %+v, %v", got, err)
	}
}
