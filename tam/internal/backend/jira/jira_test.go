package jira_test

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"

	corejira "agile-suite/core/jira"
	"agile-suite/tam/internal/backend"
	jirabackend "agile-suite/tam/internal/backend/jira"
)

// fakeJira answers the four endpoints the backend touches and records the
// search requests it saw.
type fakeJira struct {
	fieldCalls int32
	searches   []string
	rawSearch  []string // the raw query string of every /rest/api/2/search request, in order
	searchBody string   // when set, the body /rest/api/2/search answers with instead of the default page
	fields     string   // the /rest/api/2/field body
	writes     []string // "METHOD path body" for every PUT and POST
	createKey  string   // key the POST /issue answers with
	createFail bool     // POST /issue answers 400
	writeFail  string   // when set, the 400 body every write answers with
	linkTypes  string   // the /rest/api/2/issueLinkType body
	worklogs   string   // the GET /issue/{key}/worklog body
	searchFail string   // when set, the 400 body /rest/api/2/search answers with

	// The comment endpoint. commentTotal is how many comments the issue has;
	// the fake generates them, newest first, since that is what
	// orderBy=-created asks for. commentRaw, when set, is answered verbatim
	// instead, for the shapes a generator would not produce. commentFailFrom
	// is the startAt at which the endpoint starts answering 500, and
	// commentStarts records the startAt of every request, in order.
	commentTotal    int
	commentRaw      string
	commentClamp    int // the maxResults the instance really serves, 0 for whatever was asked
	commentFailFrom int
	commentStarts   []int
	detailQuery     string // the query string of the last GET /issue/PLAT-412

	// The editmeta endpoint. editMeta is the body it answers with, empty
	// meaning a screen carrying everything TAM edits; editMetaFail makes it
	// answer 403, the shape of an instance that will not say what the screen
	// holds.
	editMeta     string
	editMetaFail bool
	// editMetaCalls counts the reads, for the tests that pin when the
	// screen is asked for at all.
	editMetaCalls int32

	// The per-type create metadata, for the create-screen checks. Each is
	// the body that endpoint answers with, empty meaning the fake's own
	// default. perTypeEpicID, when set, is the id TKT gives its Epic type,
	// which is what makes the per-type endpoint answerable for an epic at
	// all: without it the backend falls back to the classic call, which is
	// not the create screen.
	perTypeStory  string
	perTypeEpic   string
	perTypeEpicID string
}

// sixFieldScreen is what a real Data Center answered for every issue type of
// one project, story and sub-task alike: six fields, with neither Story
// Points nor the Epic Link among them, although Story Points reads fine on
// the issue and exists in the instance's field list.
const sixFieldScreen = `{"fields":{
	"summary":{"required":true,"name":"Summary","operations":["set"],"schema":{"type":"string","system":"summary"}},
	"priority":{"required":false,"name":"Priority","operations":["set"],"schema":{"type":"priority","system":"priority"}},
	"reporter":{"required":true,"name":"Reporter","operations":["set"],"schema":{"type":"user","system":"reporter"}},
	"description":{"required":false,"name":"Description","operations":["set"],"schema":{"type":"string","system":"description"}},
	"labels":{"required":false,"name":"Labels","operations":["add","set","remove"],"schema":{"type":"array","items":"string","system":"labels"}},
	"assignee":{"required":false,"name":"Assignee","operations":["set"],"schema":{"type":"user","system":"assignee"}}
}}`

// unsettableScreen lists every field TAM edits, but Story Points may only be
// read and the Epic Link only added to and removed from. Neither takes the
// set a TAM edit sends. Summary carries no operations array at all, the way
// an older Data Center payload can: absent is not empty, and it stays
// editable.
const unsettableScreen = `{"fields":{
	"summary":{"required":true,"name":"Summary","schema":{"type":"string","system":"summary"}},
	"priority":{"required":false,"name":"Priority","operations":["set"],"schema":{"type":"priority","system":"priority"}},
	"description":{"required":false,"name":"Description","operations":["set"],"schema":{"type":"string","system":"description"}},
	"labels":{"required":false,"name":"Labels","operations":["add","set","remove"],"schema":{"type":"array","items":"string","system":"labels"}},
	"assignee":{"required":false,"name":"Assignee","operations":["set"],"schema":{"type":"user","system":"assignee"}},
	"customfield_10016":{"required":false,"name":"Story Points","operations":[],"schema":{"type":"number"}},
	"customfield_10014":{"required":false,"name":"Epic Link","operations":["add","remove"],"schema":{"type":"any","custom":"com.pyxis.greenhopper.jira:gh-epic-link"}}
}}`

// fullScreen carries every field TAM edits, including the two custom ones
// this fake's field list discovers.
const fullScreen = `{"fields":{
	"summary":{"required":true,"name":"Summary","operations":["set"],"schema":{"type":"string","system":"summary"}},
	"priority":{"required":false,"name":"Priority","operations":["set"],"schema":{"type":"priority","system":"priority"}},
	"description":{"required":false,"name":"Description","operations":["set"],"schema":{"type":"string","system":"description"}},
	"labels":{"required":false,"name":"Labels","operations":["add","set","remove"],"schema":{"type":"array","items":"string","system":"labels"}},
	"assignee":{"required":false,"name":"Assignee","operations":["set"],"schema":{"type":"user","system":"assignee"}},
	"customfield_10016":{"required":false,"name":"Story Points","operations":["set"],"schema":{"type":"number"}},
	"customfield_10014":{"required":false,"name":"Epic Link","operations":["set"],"schema":{"type":"any","custom":"com.pyxis.greenhopper.jira:gh-epic-link"}}
}}`

// comments answers /rest/api/2/issue/{key}/comment. Comment n has id n and
// body "comment n", with comment 1 the oldest, so a newest-first page
// starting at startAt runs from total-startAt downwards.
func (f *fakeJira) comments(w http.ResponseWriter, r *http.Request) {
	startAt, _ := strconv.Atoi(r.URL.Query().Get("startAt"))
	f.commentStarts = append(f.commentStarts, startAt)
	if f.commentRaw != "" {
		_, _ = w.Write([]byte(f.commentRaw))
		return
	}
	if f.commentFailFrom > 0 && startAt >= f.commentFailFrom {
		w.WriteHeader(http.StatusInternalServerError)
		_, _ = w.Write([]byte(`{"errorMessages":["comments are unavailable"]}`))
		return
	}
	maxResults, _ := strconv.Atoi(r.URL.Query().Get("maxResults"))
	if f.commentClamp > 0 && f.commentClamp < maxResults {
		maxResults = f.commentClamp
	}
	rows := []string{}
	for n := f.commentTotal - startAt; n > 0 && len(rows) < maxResults; n-- {
		rows = append(rows, fmt.Sprintf(
			`{"id":"%d","body":"comment %d","created":"2026-09-13T10:14:00.000+0000","updated":"2026-09-13T10:14:00.000+0000","author":{"name":"ranand","displayName":"R. Anand"}}`, n, n))
	}
	_, _ = fmt.Fprintf(w, `{"startAt":%d,"maxResults":%d,"total":%d,"comments":[%s]}`,
		startAt, maxResults, f.commentTotal, strings.Join(rows, ","))
}

func (f *fakeJira) handler(t *testing.T) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.URL.Path == "/rest/api/2/myself":
			_, _ = w.Write([]byte(`{"name":"jdoe","displayName":"J. Doe"}`))
		case r.URL.Path == "/rest/api/2/field":
			atomic.AddInt32(&f.fieldCalls, 1)
			_, _ = w.Write([]byte(f.fields))
		case r.URL.Path == "/rest/api/2/search":
			// expand is only ever added to the query when a caller passes a
			// non-empty slice; the sync path always passes nil, so this
			// guard catches it directly if a later change threads a
			// changelog expansion through the sync path anyway.
			if _, has := r.URL.Query()["expand"]; has {
				t.Errorf("the issue sync's search must never carry expand: %s", r.URL.RawQuery)
			}
			f.rawSearch = append(f.rawSearch, r.URL.RawQuery)
			f.searches = append(f.searches, r.URL.Query().Get("jql")+" | fields="+r.URL.Query().Get("fields"))
			if f.searchFail != "" {
				w.WriteHeader(http.StatusBadRequest)
				_, _ = w.Write([]byte(f.searchFail))
				break
			}
			if f.searchBody != "" {
				_, _ = w.Write([]byte(f.searchBody))
				break
			}
			// PLAT-412 has a description and PLAT-388 has none, which Jira
			// answers as null: the two shapes the field arrives in once the
			// sync asks for it.
			_, _ = w.Write([]byte(`{"total":2,"issues":[
				{"id":"1","key":"PLAT-412","fields":{"summary":"Promo","description":"Apply the code at the payment step.","status":{"name":"In Progress"},"issuetype":{"name":"Story"},"project":{"key":"PLAT"},"labels":[],"customfield_10020":[{"id":12,"name":"Sprint 12"}],"customfield_10016":5,"timeoriginalestimate":28800,"timeestimate":7200,"timespent":21600,"aggregatetimeoriginalestimate":144000,"aggregatetimeestimate":100800,"aggregatetimespent":43200}},
				{"id":"2","key":"PLAT-388","fields":{"summary":"Single use","description":null,"status":{"name":"Approved"},"issuetype":{"name":"Business Requirement"},"project":{"key":"PLAT"},"labels":["promo"]}}
			]}`))
		case r.URL.Path == "/rest/api/2/issueLinkType" && r.Method == http.MethodGet:
			_, _ = w.Write([]byte(f.linkTypes))
		case strings.HasSuffix(r.URL.Path, "/worklog") && r.Method == http.MethodGet:
			_, _ = w.Write([]byte(f.worklogs))
		case r.Method == http.MethodPut || r.Method == http.MethodPost || r.Method == http.MethodDelete:
			body, _ := io.ReadAll(r.Body)
			f.writes = append(f.writes, r.Method+" "+r.URL.Path+" "+string(body))
			if f.writeFail != "" {
				w.WriteHeader(http.StatusBadRequest)
				_, _ = w.Write([]byte(f.writeFail))
				return
			}
			if r.URL.Path == "/rest/api/2/issue" {
				if f.createFail {
					w.WriteHeader(http.StatusBadRequest)
					_, _ = w.Write([]byte(`{"errorMessages":[],"errors":{"customfield_10050":"Severity is required."}}`))
					return
				}
				_, _ = w.Write([]byte(`{"id":"9001","key":"` + f.createKey + `"}`))
				return
			}
			w.WriteHeader(http.StatusNoContent)
		case strings.HasPrefix(r.URL.Path, "/rest/api/2/issue/createmeta/"):
			f.searches = append(f.searches, "createmeta-type "+r.URL.Path)
			switch r.URL.Path {
			case "/rest/api/2/issue/createmeta/TKT/issuetypes/" + f.perTypeEpicID:
				if f.perTypeEpicID == "" {
					w.WriteHeader(http.StatusNotFound)
					_, _ = w.Write([]byte(`{"errorMessages":["not found"]}`))
					return
				}
				_, _ = w.Write([]byte(f.perTypeEpic))
			case "/rest/api/2/issue/createmeta/TKT/issuetypes/10001":
				if f.perTypeStory != "" {
					_, _ = w.Write([]byte(f.perTypeStory))
					return
				}
				_, _ = w.Write([]byte(`{"startAt":0,"maxResults":50,"total":8,"isLast":true,"values":[
					{"fieldId":"summary","name":"Summary","required":true,"schema":{"type":"string","system":"summary"}},
					{"fieldId":"issuetype","name":"Issue Type","required":true,"schema":{"type":"issuetype","system":"issuetype"}},
					{"fieldId":"customfield_10014","name":"Epic Link","required":false,"schema":{"type":"any","custom":"com.pyxis.greenhopper.jira:gh-epic-link"}},
					{"fieldId":"customfield_10500","name":"Parent","required":false,"schema":{"type":"issuelink","system":"parent"}},
					{"fieldId":"customfield_10020","name":"Sprint","required":false,"schema":{"type":"array","items":"string","custom":"com.pyxis.greenhopper.jira:gh-sprint"}},
					{"fieldId":"customfield_10050","name":"Severity","required":true,"schema":{"type":"option"},"allowedValues":[{"id":"1","value":"Minor"},{"id":"3","value":"Critical"}]},
					{"fieldId":"customfield_10300","name":"Acceptance criteria","required":false,"schema":{"type":"string","custom":"com.atlassian.jira.plugin.system.customfieldtypes:textarea"}},
					{"fieldId":"attachment","name":"Attachment","required":false,"schema":{"type":"array","items":"attachment","system":"attachment"}}
				]}`))
			case "/rest/api/2/issue/createmeta/TKT/issuetypes/10003":
				_, _ = w.Write([]byte(`{"startAt":0,"maxResults":50,"total":3,"isLast":true,"values":[
					{"fieldId":"parent","name":"Parent","required":true,"schema":{"type":"issuelink","system":"parent"}},
					{"fieldId":"summary","name":"Summary","required":true,"schema":{"type":"string","system":"summary"}},
					{"fieldId":"customfield_10300","name":"Acceptance criteria","required":false,"schema":{"type":"string","custom":"com.atlassian.jira.plugin.system.customfieldtypes:textarea"}}
				]}`))
			default:
				// An instance before 8.4, or a type id this fake does not know:
				// the backend falls back to the classic call.
				w.WriteHeader(http.StatusNotFound)
				_, _ = w.Write([]byte(`{"errorMessages":["not found"]}`))
			}
		case r.URL.Path == "/rest/api/2/project/DOWN":
			// A project whose type list cannot be read.
			w.WriteHeader(http.StatusServiceUnavailable)
			_, _ = w.Write([]byte(`{"errorMessages":["down"]}`))
		case r.URL.Path == "/rest/api/2/project/TKT":
			epic := ""
			if f.perTypeEpicID != "" {
				epic = `,{"id":"` + f.perTypeEpicID + `","name":"Epic"}`
			}
			_, _ = w.Write([]byte(`{"issueTypes":[{"id":"10001","name":"Story"},{"id":"10003","name":"Technical task","subtask":true}` + epic + `]}`))
		case r.URL.Path == "/rest/api/2/issue/createmeta":
			f.searches = append(f.searches, "createmeta "+r.URL.RawQuery)
			if r.URL.Query().Get("projectKeys") == "TKT" {
				_, _ = w.Write([]byte(`{"projects":[{"key":"TKT","issuetypes":[{"id":"10001","name":"Story","fields":{
					"summary":{"required":true,"name":"Summary","schema":{"type":"string"}},
					"customfield_10253":{"required":false,"name":"Team","schema":{"type":"string"}}
				}}]}]}`))
				return
			}
			if r.URL.Query().Get("issuetypeNames") == "Epic" {
				_, _ = w.Write([]byte(`{"projects":[{"key":"PLAT","issuetypes":[{"name":"Epic","fields":{
					"summary":{"required":true,"name":"Summary","schema":{"type":"string"}},
					"project":{"required":true,"name":"Project","schema":{"type":"project"}},
					"issuetype":{"required":true,"name":"Issue Type","schema":{"type":"issuetype"}},
					"customfield_10011":{"required":true,"name":"Epic Name","schema":{"type":"string"}}
				}}]}]}`))
				return
			}
			_, _ = w.Write([]byte(`{"projects":[{"key":"PLAT","issuetypes":[{"name":"Bug","fields":{
				"summary":{"required":true,"name":"Summary","schema":{"type":"string"}},
				"project":{"required":true,"name":"Project","schema":{"type":"project"}},
				"issuetype":{"required":true,"name":"Issue Type","schema":{"type":"issuetype"}},
				"customfield_10016":{"required":true,"name":"Story Points","schema":{"type":"number"}},
				"customfield_10050":{"required":true,"name":"Severity","schema":{"type":"option"},"allowedValues":[{"id":"1","value":"Minor"},{"id":"3","value":"Critical"}]},
				"components":{"required":true,"name":"Component/s","schema":{"type":"array","items":"component"},"allowedValues":[{"id":"100","name":"Checkout"},{"id":"101","name":"Payments"}]},
				"customfield_10070":{"required":true,"name":"Release Note","schema":{"type":"option"}},
				"customfield_10071":{"required":true,"name":"Keywords","schema":{"type":"array","items":"string"}},
				"environment":{"required":false,"name":"Environment","schema":{"type":"string"}}
			}}]}]}`))
		case strings.HasPrefix(r.URL.Path, "/rest/api/2/issue/") && strings.HasSuffix(r.URL.Path, "/editmeta"):
			atomic.AddInt32(&f.editMetaCalls, 1)
			if f.editMetaFail {
				w.WriteHeader(http.StatusForbidden)
				_, _ = w.Write([]byte(`{"errorMessages":["no permission"]}`))
				return
			}
			body := f.editMeta
			if body == "" {
				body = fullScreen
			}
			_, _ = w.Write([]byte(body))
		case strings.HasPrefix(r.URL.Path, "/rest/api/2/issue/") && strings.HasSuffix(r.URL.Path, "/comment"):
			f.comments(w, r)
		case r.URL.Path == "/rest/api/2/issue/PLAT-412/transitions":
			f.searches = append(f.searches, "transitions "+r.URL.RawQuery)
			_, _ = w.Write([]byte(transitionsBody))
		case strings.HasPrefix(r.URL.Path, "/rest/api/2/issue/PLAT-412"):
			f.detailQuery = r.URL.RawQuery
			_, _ = w.Write([]byte(`{"id":"1","key":"PLAT-412","fields":{"description":"As a shopper","issuelinks":[{"type":{"name":"Tested By"},"inwardIssue":{"key":"XT-1018","fields":{"summary":"Applies discount","issuetype":{"name":"Test"}}}}],"customfield_10016":5}}`))
		case r.URL.Path == "/rest/api/2/user/assignable/search":
			f.searches = append(f.searches, "users "+r.URL.RawQuery)
			_, _ = w.Write([]byte(`[
				{"name":"ranand","displayName":"R. Anand","active":true},
				{"name":"gone","displayName":"Left The Company","active":false},
				{"name":"nodisplay","displayName":"","active":true}
			]`))
		case r.URL.Path == "/rest/api/2/priority":
			_, _ = w.Write([]byte(`[{"name":"Highest"},{"name":"High"},{"name":""},{"name":"Low"}]`))
		case r.URL.Path == "/rest/api/2/project/TODOP":
			// A project whose task level is called "Todo", the shape seen on
			// a real instance.
			_, _ = w.Write([]byte(`{"issueTypes":[{"id":"10000","name":"Todo"},{"id":"18","name":"Story"},{"id":"19","name":"Technical task","subtask":true}]}`))
		case strings.HasPrefix(r.URL.Path, "/rest/agile/1.0/"):
			f.agile(w, r)
		case r.URL.Path == "/rest/api/2/project/OPS":
			_, _ = w.Write([]byte(`{"issueTypes":[{"id":"1","name":"Task","iconUrl":"https://jira/secure/viewavatar?avatarId=1"},{"id":"11","name":"Test","iconUrl":"https://jira/download/resources/com.xpandit.plugins.xray:xray-issue-type-resources/images/test.png"}]}`))
		case r.URL.Path == "/rest/api/2/project/PLAT":
			_, _ = w.Write([]byte(`{"issueTypes":[{"id":"1","name":"Task","iconUrl":"https://jira/secure/viewavatar?avatarId=1"},{"id":"4","name":"Improvement","iconUrl":"https://jira/secure/viewavatar?avatarId=4"},{"id":"7","name":"Business Requirement","iconUrl":"https://jira/secure/viewavatar?avatarId=7"},{"id":"11","name":"Test","iconUrl":"https://jira/download/resources/com.xpandit.plugins.xray:xray-issue-type-resources/images/test.png"},{"id":"19","name":"Technical task","subtask":true,"iconUrl":"https://jira/secure/viewavatar?avatarId=19"}]}`))
		default:
			t.Errorf("unexpected request %s", r.URL.Path)
			w.WriteHeader(http.StatusNotFound)
		}
	})
}

// agile answers the Agile 1.0 paths the boards backend reads: one project
// with a scrum board, a kanban board, and a board type TAM does not draw.
func (f *fakeJira) agile(w http.ResponseWriter, r *http.Request) {
	switch r.URL.Path {
	case "/rest/agile/1.0/board":
		_, _ = w.Write([]byte(`{"isLast":true,"values":[
			{"id":1,"name":"PLAT Scrum","type":"scrum"},
			{"id":2,"name":"PLAT Kanban","type":"kanban"},
			{"id":3,"name":"PLAT Plans","type":"simple"}
		]}`))
	case "/rest/agile/1.0/board/1/configuration":
		// In Progress carries a limit pair, Backlog a nonsensical negative
		// one, and the other two none at all, which is the ordinary case.
		_, _ = w.Write([]byte(`{"id":1,"columnConfig":{"constraintType":"issueCountExclSubs","columns":[
			{"name":"Backlog","statuses":[],"max":-3},
			{"name":"To Do","statuses":[{"id":"1"}]},
			{"name":"In Progress","statuses":[{"id":"3"},{"id":"4"}],"min":1,"max":4},
			{"name":"Done","statuses":[{"id":"5"}]}
		]}}`))
	case "/rest/agile/1.0/board/1/sprint":
		// originBoardId is board 7, not the board being read: the mapping
		// must take the board from the request, not from the payload.
		_, _ = w.Write([]byte(`{"isLast":true,"values":[
			{"id":11,"name":"Sprint 11","state":"closed","originBoardId":7,"startDate":"2026-08-04T09:00:00.000Z","endDate":"2026-08-18T09:00:00.000Z","completeDate":"2026-08-21T10:00:00.000Z","goal":"Ship the promo code flow"},
			{"id":12,"name":"Sprint 12","state":"active","originBoardId":7,"startDate":"2026-08-18T09:00:00.000Z","endDate":"2026-09-01T09:00:00.000Z","completeDate":null,"goal":""}
		]}`))
	case "/rest/agile/1.0/board/2/sprint":
		// Jira's way of saying a kanban board has no sprints.
		w.WriteHeader(http.StatusBadRequest)
		_, _ = w.Write([]byte(`{"errorMessages":["The board does not support sprints"]}`))
	case "/rest/agile/1.0/board/1/issue":
		_, _ = w.Write([]byte(`{"startAt":0,"maxResults":50,"total":3,"issues":[
			{"key":"PLAT-412"},{"key":"PLAT-409"},{"key":"OPS-7"}
		]}`))
	case "/rest/agile/1.0/board/1/sprint/12/issue":
		_, _ = w.Write([]byte(`{"startAt":0,"maxResults":50,"total":1,"issues":[{"key":"PLAT-412"}]}`))
	default:
		w.WriteHeader(http.StatusNotFound)
		_, _ = w.Write([]byte(`{"errorMessages":["no such board"]}`))
	}
}

func newBackend(t *testing.T, fields string) (*jirabackend.Backend, *fakeJira) {
	t.Helper()
	f := &fakeJira{fields: fields, linkTypes: `{"issueLinkTypes":[{"id":"10000","name":"Blocks","inward":"is blocked by","outward":"blocks"},{"id":"10003","name":"Relates","inward":"relates to","outward":"relates to"}]}`}
	srv := httptest.NewServer(f.handler(t))
	t.Cleanup(srv.Close)
	c := corejira.NewClientWithHTTP(srv.URL, "tok", srv.Client())
	return jirabackend.New(c, "Business Requirement"), f
}

// transitionsBody is what a Data Center workflow answers with: two
// transitions reaching Done, the lower id of them carrying the resolution
// screen almost every such workflow puts there, and one guarded by a custom
// field nobody can fill in from here.
const transitionsBody = `{"transitions":[
	{"id":"11","name":"Back to To Do","to":{"id":"1","name":"To Do"},"fields":{}},
	{"id":"31","name":"Done","to":{"id":"5","name":"Done"},"fields":{
		"resolution":{"name":"Resolution","required":true,"allowedValues":[{"id":"10000","name":"Done"},{"id":"10001","name":"Won't Do"}]}
	}},
	{"id":"21","name":"Start Progress","to":{"id":"3","name":"In Progress"},"fields":{
		"assignee":{"name":"Assignee","required":false}
	}},
	{"id":"41","name":"Close","to":{"id":"5","name":"Done"},"fields":{}},
	{"id":"51","name":"Sign off","to":{"id":"6","name":"Signed off"},"fields":{
		"customfield_11400":{"name":"Sign-off","required":true}
	}}
]}`

const twoFields = `[{"id":"customfield_10020","name":"Sprint","custom":true},{"id":"customfield_10016","name":"Story Points","custom":true}]`

// duplicatePointsFields is an instance with two fields called Story Points.
// Discovery refuses to guess between them (5a05384), which leaves the id
// empty for a reason that is not absence.
const duplicatePointsFields = `[{"id":"customfield_10020","name":"Sprint","custom":true},{"id":"customfield_10016","name":"Story Points","custom":true},{"id":"customfield_11900","name":"Story Points","custom":true},{"id":"customfield_10014","name":"Epic Link","custom":true}]`

const threeFields = `[{"id":"customfield_10020","name":"Sprint","custom":true},{"id":"customfield_10016","name":"Story Points","custom":true},{"id":"customfield_10014","name":"Epic Link","custom":true}]`

const fourFields = `[{"id":"customfield_10020","name":"Sprint","custom":true},{"id":"customfield_10016","name":"Story Points","custom":true},{"id":"customfield_10014","name":"Epic Link","custom":true},{"id":"customfield_10011","name":"Epic Name","custom":true}]`

func TestSearchBuildsTheScopeAndMapsDiscoveredFields(t *testing.T) {
	b, f := newBackend(t, twoFields)
	ctx := context.Background()
	if b.IsDemo() {
		t.Fatal("IsDemo = true")
	}
	u, err := b.TestConnection(ctx)
	if err != nil || u.DisplayName != "J. Doe" {
		t.Fatalf("connection = %+v, %v", u, err)
	}
	page, total, err := b.SearchIssuesPage(ctx, []string{"PLAT"}, "labels = promo", "2026-09-05T10:42:00Z", 0, 50)
	if err != nil {
		t.Fatalf("search: %v", err)
	}
	if total != 2 || len(page) != 2 {
		t.Fatalf("total %d rows %d", total, len(page))
	}
	// The scope names only what it keeps out: Xray's Test, recognised by the
	// plugin icon the project serves for it. Everything else the project has
	// is in, including the types TAM has no concept of (#68).
	wantJQL := `project = "PLAT" AND issuetype not in ("Test") AND (labels = promo) AND updated >= "2026-09-05 09:42" ORDER BY key ASC`
	if len(f.searches) != 1 || !strings.HasPrefix(f.searches[0], wantJQL+" | fields=") {
		t.Errorf("search request = %q", f.searches)
	}
	if !strings.Contains(f.searches[0], "customfield_10020") || !strings.Contains(f.searches[0], "customfield_10016") {
		t.Errorf("discovered ids not requested: %q", f.searches[0])
	}
	if page[0].SprintID != "12" || page[0].StoryPoints == nil || *page[0].StoryPoints != 5 || page[0].Type != "story" {
		t.Errorf("row 0 = %+v", page[0])
	}
	if page[1].Type != "requirement" {
		t.Errorf("row 1 type = %q, want requirement (the profile's name)", page[1].Type)
	}
	if _, _, err := b.SearchIssuesPage(ctx, []string{"PLAT"}, "", "", 0, 50); err != nil {
		t.Fatal(err)
	}
	if n := atomic.LoadInt32(&f.fieldCalls); n != 1 {
		t.Errorf("/rest/api/2/field fetched %d times across two searches, want 1", n)
	}
}

func TestTheSyncsSearchAsksForNoChangelog(t *testing.T) {
	b, f := newBackend(t, twoFields)
	if _, _, err := b.SearchIssuesPage(context.Background(), []string{"PLAT"}, "", "", 0, 50); err != nil {
		t.Fatalf("search: %v", err)
	}
	if len(f.searches) != 1 {
		t.Fatalf("searches = %v", f.searches)
	}
	if strings.Contains(f.rawSearch[0], "expand=") {
		t.Errorf("search query = %q, must not carry expand", f.rawSearch[0])
	}
}

func TestMissingCustomFieldsLeaveColumnsEmpty(t *testing.T) {
	b, _ := newBackend(t, `[{"id":"summary","name":"Summary","custom":false}]`)
	page, _, err := b.SearchIssuesPage(context.Background(), []string{"PLAT"}, "", "", 0, 50)
	if err != nil {
		t.Fatalf("search with no custom fields must not fail: %v", err)
	}
	if page[0].SprintID != "" || page[0].StoryPoints != nil || page[0].Rank != "" {
		t.Errorf("row = %+v, want empty custom columns", page[0])
	}
}

func TestGetIssueDetailAndIssueTypes(t *testing.T) {
	b, _ := newBackend(t, twoFields)
	ctx := context.Background()
	d, err := b.GetIssueDetail(ctx, "PLAT-412")
	if err != nil {
		t.Fatalf("detail: %v", err)
	}
	if d.Key != "PLAT-412" || d.Description != "As a shopper" || len(d.Links) != 1 || d.Links[0].Key != "XT-1018" {
		t.Errorf("detail = %+v", d)
	}
	if d.Fields["customfield_10016"] != 5.0 {
		t.Errorf("custom fields = %+v", d.Fields)
	}
	types, err := b.IssueTypes(ctx, "PLAT")
	if err != nil || len(types) != 4 || types[2].Name != "Business Requirement" {
		t.Errorf("types = %+v, %v", types, err)
	}
}

func TestBoardsDropTheTypesTamCannotDraw(t *testing.T) {
	b, _ := newBackend(t, twoFields)
	boards, err := b.Boards(context.Background(), "PLAT")
	if err != nil {
		t.Fatalf("boards: %v", err)
	}
	if len(boards) != 2 {
		t.Fatalf("boards = %+v, want the scrum and the kanban one only", boards)
	}
	if boards[0].ID != 1 || boards[0].Name != "PLAT Scrum" || boards[0].Type != backend.BoardTypeScrum {
		t.Errorf("board 0 = %+v", boards[0])
	}
	if boards[1].ID != 2 || boards[1].Type != backend.BoardTypeKanban {
		t.Errorf("board 1 = %+v", boards[1])
	}
}

func TestBoardColumnsFlattenTheStatusObjects(t *testing.T) {
	b, _ := newBackend(t, twoFields)
	cols, err := b.BoardColumns(context.Background(), 1)
	if err != nil {
		t.Fatalf("columns: %v", err)
	}
	if len(cols) != 4 {
		t.Fatalf("columns = %+v, want 4", cols)
	}
	if cols[0].Name != "Backlog" || len(cols[0].StatusIDs) != 0 {
		t.Errorf("a column with no statuses keeps an empty list: %+v", cols[0])
	}
	if cols[2].Name != "In Progress" || len(cols[2].StatusIDs) != 2 || cols[2].StatusIDs[0] != "3" || cols[2].StatusIDs[1] != "4" {
		t.Errorf("column 2 = %+v", cols[2])
	}
}

func TestBoardSprintsTakeTheBoardFromTheRequestAndKanbanHasNone(t *testing.T) {
	b, _ := newBackend(t, twoFields)
	ctx := context.Background()
	sprints, err := b.BoardSprints(ctx, 1)
	if err != nil {
		t.Fatalf("sprints: %v", err)
	}
	if len(sprints) != 2 {
		t.Fatalf("sprints = %+v, want 2", sprints)
	}
	for _, s := range sprints {
		if s.BoardID != 1 {
			t.Errorf("sprint %d filed under board %d, want the board that was read (originBoardId is 7)", s.ID, s.BoardID)
		}
	}
	if sprints[0].State != "closed" || sprints[1].State != "active" || sprints[1].Name != "Sprint 12" {
		t.Errorf("sprints = %+v", sprints)
	}
	if sprints[1].StartDate == "" || sprints[1].EndDate == "" {
		t.Errorf("sprint dates dropped: %+v", sprints[1])
	}
	none, err := b.BoardSprints(ctx, 2)
	if err != nil {
		t.Fatalf("a kanban board with no sprints must not fail: %v", err)
	}
	if len(none) != 0 {
		t.Errorf("kanban sprints = %+v, want none", none)
	}
}

// TestBoardSprintsCarryTheGoalJiraSent used to be a couple of assertions
// bolted onto TestBoardSprintsTakeTheBoardFromTheRequestAndKanbanHasNone,
// describing a second behaviour under a name that only promised the first.
// It also covers the fixture's empty goal on sprint 12, which nothing used
// to check.
func TestBoardSprintsCarryTheGoalJiraSent(t *testing.T) {
	b, _ := newBackend(t, twoFields)
	sprints, err := b.BoardSprints(context.Background(), 1)
	if err != nil {
		t.Fatalf("sprints: %v", err)
	}
	if len(sprints) != 2 {
		t.Fatalf("sprints = %+v, want 2", sprints)
	}
	if sprints[0].Goal != "Ship the promo code flow" {
		t.Errorf("sprint goal dropped: %+v", sprints[0])
	}
	if sprints[1].Goal != "" {
		t.Errorf("sprint goal = %q, want empty for Jira's own empty goal", sprints[1].Goal)
	}
}

// TestBoardSprintsCarryTheCompleteDateJiraSent covers the field this task
// adds beside the goal: Jira's completeDate, which is the moment a sprint
// actually closed and routinely differs from its planned endDate.
func TestBoardSprintsCarryTheCompleteDateJiraSent(t *testing.T) {
	b, _ := newBackend(t, twoFields)
	sprints, err := b.BoardSprints(context.Background(), 1)
	if err != nil {
		t.Fatalf("sprints: %v", err)
	}
	if sprints[0].CompleteDate != "2026-08-21T10:00:00.000Z" {
		t.Errorf("sprint 11 completeDate = %q, want the closed date three days after endDate", sprints[0].CompleteDate)
	}
	if sprints[1].CompleteDate != "" {
		t.Errorf("sprint 12 completeDate = %q, want empty for a sprint still active", sprints[1].CompleteDate)
	}
}

func TestBoardIssueKeysPassThroughForTheBoardAndForOneSprint(t *testing.T) {
	b, _ := newBackend(t, twoFields)
	ctx := context.Background()
	keys, err := b.BoardIssueKeys(ctx, 1, "", "PLAT")
	if err != nil {
		t.Fatalf("board keys: %v", err)
	}
	if len(keys) != 3 || keys[0] != "PLAT-412" || keys[2] != "OPS-7" {
		t.Errorf("board keys = %v, want the board's own order including the key outside the project", keys)
	}
	keys, err = b.BoardIssueKeys(ctx, 1, "12", "PLAT")
	if err != nil {
		t.Fatalf("sprint keys: %v", err)
	}
	if len(keys) != 1 || keys[0] != "PLAT-412" {
		t.Errorf("sprint keys = %v", keys)
	}
}

func TestTransitionTakesTheLowestIdThatReachesTheTargetAndFillsTheResolution(t *testing.T) {
	b, f := newBackend(t, twoFields)
	if err := b.Transition(context.Background(), "PLAT-412", []string{"5"}); err != nil {
		t.Fatalf("transition: %v", err)
	}
	want := `POST /rest/api/2/issue/PLAT-412/transitions {"transition":{"id":"31"},"fields":{"resolution":{"id":"10000"}}}`
	if len(f.writes) != 1 || f.writes[0] != want {
		t.Errorf("wrote %v, want %s", f.writes, want)
	}
	if len(f.searches) == 0 || !strings.Contains(f.searches[0], "expand=transitions.fields") {
		t.Errorf("the transitions are read with their fields: %v", f.searches)
	}
}

func TestTransitionTakesTheProfilesResolutionWhenTheTransitionAllowsIt(t *testing.T) {
	b, f := newBackend(t, twoFields)
	b.SetTransitionResolution("won't do")
	if err := b.Transition(context.Background(), "PLAT-412", []string{"5"}); err != nil {
		t.Fatalf("transition: %v", err)
	}
	if len(f.writes) != 1 || !strings.Contains(f.writes[0], `"resolution":{"id":"10001"}`) {
		t.Errorf("wrote %v", f.writes)
	}

	// A setting the transition does not offer falls back to the first
	// allowed value rather than sending a value Jira will reject.
	b2, f2 := newBackend(t, twoFields)
	b2.SetTransitionResolution("Abandoned")
	if err := b2.Transition(context.Background(), "PLAT-412", []string{"5"}); err != nil {
		t.Fatalf("transition: %v", err)
	}
	if len(f2.writes) != 1 || !strings.Contains(f2.writes[0], `"resolution":{"id":"10000"}`) {
		t.Errorf("wrote %v", f2.writes)
	}
}

func TestATransitionThatNeedsNothingSendsNoFieldsAtAll(t *testing.T) {
	b, f := newBackend(t, twoFields)
	if err := b.Transition(context.Background(), "PLAT-412", []string{"3"}); err != nil {
		t.Fatalf("transition: %v", err)
	}
	want := `POST /rest/api/2/issue/PLAT-412/transitions {"transition":{"id":"21"}}`
	if len(f.writes) != 1 || f.writes[0] != want {
		t.Errorf("wrote %v, want %s", f.writes, want)
	}
}

func TestATransitionThatNeedsAnotherFieldIsRefusedByName(t *testing.T) {
	b, f := newBackend(t, twoFields)
	err := b.Transition(context.Background(), "PLAT-412", []string{"6"})
	if err == nil {
		t.Fatal("a transition asking for a custom field must be refused, not guessed at")
	}
	if !errors.Is(err, backend.ErrTransitionFields) {
		t.Errorf("error kind: %v", err)
	}
	for _, want := range []string{"PLAT-412", "status 6", "Sign-off (customfield_11400)", "in Jira"} {
		if !strings.Contains(err.Error(), want) {
			t.Errorf("error %q does not name %q", err, want)
		}
	}
	if len(f.writes) != 0 {
		t.Errorf("nothing was pushed: %v", f.writes)
	}
}

func TestATransitionWithNoPathNamesTheIssueTheTargetAndWhatIsReachable(t *testing.T) {
	b, f := newBackend(t, twoFields)
	err := b.Transition(context.Background(), "PLAT-412", []string{"9"})
	if !errors.Is(err, backend.ErrNoTransition) {
		t.Fatalf("error kind: %v", err)
	}
	var noPath *backend.NoTransition
	if !errors.As(err, &noPath) {
		t.Fatalf("the error carries the reachable statuses: %v", err)
	}
	if strings.Join(noPath.Reachable, ",") != "To Do,Done,In Progress,Signed off" {
		t.Errorf("reachable: %v", noPath.Reachable)
	}
	for _, want := range []string{"PLAT-412", "status 9", "In Progress"} {
		if !strings.Contains(err.Error(), want) {
			t.Errorf("error %q does not name %q", err, want)
		}
	}
	if len(f.writes) != 0 {
		t.Errorf("nothing was pushed: %v", f.writes)
	}
}

func TestCanTransitionAnswersWithoutWriting(t *testing.T) {
	b, f := newBackend(t, twoFields)
	ctx := context.Background()
	check, err := b.CanTransition(ctx, "PLAT-412", []string{"5"})
	if err != nil || !check.Allowed {
		t.Fatalf("check = %+v, %v", check, err)
	}
	check, err = b.CanTransition(ctx, "PLAT-412", []string{"9"})
	if err != nil || check.Allowed {
		t.Fatalf("check = %+v, %v", check, err)
	}
	if strings.Join(check.Reachable, ",") != "To Do,Done,In Progress,Signed off" {
		t.Errorf("reachable: %v", check.Reachable)
	}
	if len(f.writes) != 0 {
		t.Errorf("a check never writes: %v", f.writes)
	}
}

func TestTheBoardWritesPassThroughToTheAgileEndpoints(t *testing.T) {
	b, f := newBackend(t, twoFields)
	ctx := context.Background()
	if err := b.RankIssue(ctx, "PLAT-412", "PLAT-409", true); err != nil {
		t.Fatalf("rank: %v", err)
	}
	if err := b.MoveIssuesToSprint(ctx, "12", []string{"PLAT-412", "PLAT-409"}); err != nil {
		t.Fatalf("sprint: %v", err)
	}
	if err := b.MoveIssuesToSprint(ctx, "", []string{"PLAT-412"}); err != nil {
		t.Fatalf("backlog: %v", err)
	}
	if err := b.MoveIssuesToSprint(ctx, "13", nil); err != nil {
		t.Fatalf("empty batch: %v", err)
	}
	want := []string{
		`PUT /rest/agile/1.0/issue/rank {"issues":["PLAT-412"],"rankBeforeIssue":"PLAT-409"}`,
		`POST /rest/agile/1.0/sprint/12/issue {"issues":["PLAT-412","PLAT-409"]}`,
		`POST /rest/agile/1.0/backlog/issue {"issues":["PLAT-412"]}`,
	}
	if strings.Join(f.writes, " | ") != strings.Join(want, " | ") {
		t.Errorf("wrote %v", f.writes)
	}
}

func TestStartAndCompleteSprintPassThroughToTheAgileEndpoint(t *testing.T) {
	b, f := newBackend(t, twoFields)
	ctx := context.Background()
	draft := backend.SprintDraft{Name: "Sprint 12", Goal: "Ship the thing", StartDate: "2026-09-09T09:00:00.000+0000", EndDate: "2026-09-23T09:00:00.000+0000"}
	if err := b.StartSprint(ctx, 12, draft); err != nil {
		t.Fatalf("start: %v", err)
	}
	if err := b.CompleteSprint(ctx, 12); err != nil {
		t.Fatalf("complete: %v", err)
	}
	want := []string{
		`POST /rest/agile/1.0/sprint/12 {"endDate":"2026-09-23T09:00:00.000+0000","goal":"Ship the thing","name":"Sprint 12","startDate":"2026-09-09T09:00:00.000+0000","state":"active"}`,
		`POST /rest/agile/1.0/sprint/12 {"state":"closed"}`,
	}
	if strings.Join(f.writes, " | ") != strings.Join(want, " | ") {
		t.Errorf("wrote %v", f.writes)
	}
}

// commentIDs is the comment ids of a detail, in the order it holds them.
func commentIDs(d backend.IssueDetail) []string {
	out := []string{}
	for _, c := range d.Comments {
		out = append(out, c.ID)
	}
	return out
}

func TestTheDetailReadsCommentsFromTheirOwnEndpointOldestLast(t *testing.T) {
	b, f := newBackend(t, twoFields)
	f.commentTotal = 2
	d, err := b.GetIssueDetail(context.Background(), "PLAT-412")
	if err != nil {
		t.Fatalf("detail: %v", err)
	}
	// Data Center answers fields=comment with the whole list inline, however
	// long it is, which is the one thing this read must never ask for.
	if strings.Contains(f.detailQuery, "comment") {
		t.Errorf("the detail asked Jira for the comment field: %s", f.detailQuery)
	}
	if got := strings.Join(commentIDs(d), ","); got != "1,2" {
		t.Errorf("comment ids = %s, want the oldest first", got)
	}
	if d.CommentTotal != 2 || d.CommentsTruncated {
		t.Errorf("total = %d truncated = %v", d.CommentTotal, d.CommentsTruncated)
	}
	if len(f.commentStarts) != 1 || f.commentStarts[0] != 0 {
		t.Errorf("comment requests = %v, want one page", f.commentStarts)
	}
	c := d.Comments[0]
	if c.Author != "ranand" || c.AuthorName != "R. Anand" || c.Body != "comment 1" {
		t.Errorf("comment = %+v", c)
	}
}

func TestCommentsPageInHundredsUpToTheTotal(t *testing.T) {
	b, f := newBackend(t, twoFields)
	f.commentTotal = 150
	d, err := b.GetIssueDetail(context.Background(), "PLAT-412")
	if err != nil {
		t.Fatalf("detail: %v", err)
	}
	if len(d.Comments) != 150 || d.CommentTotal != 150 || d.CommentsTruncated {
		t.Fatalf("comments = %d total = %d truncated = %v", len(d.Comments), d.CommentTotal, d.CommentsTruncated)
	}
	if d.Comments[0].ID != "1" || d.Comments[149].ID != "150" {
		t.Errorf("order = %s ... %s, want oldest first", d.Comments[0].ID, d.Comments[149].ID)
	}
	if len(f.commentStarts) != 2 || f.commentStarts[0] != 0 || f.commentStarts[1] != 100 {
		t.Errorf("comment requests = %v", f.commentStarts)
	}
}

func TestCommentsStopAtFiveHundredAndKeepTheNewest(t *testing.T) {
	b, f := newBackend(t, twoFields)
	f.commentTotal = 812
	d, err := b.GetIssueDetail(context.Background(), "PLAT-412")
	if err != nil {
		t.Fatalf("detail: %v", err)
	}
	if len(d.Comments) != 500 || d.CommentTotal != 812 || !d.CommentsTruncated {
		t.Fatalf("comments = %d total = %d truncated = %v", len(d.Comments), d.CommentTotal, d.CommentsTruncated)
	}
	// The newest 500 of 812 are 313 to 812, and they are held oldest first.
	if d.Comments[0].ID != "313" || d.Comments[499].ID != "812" {
		t.Errorf("kept %s ... %s, want the newest 500", d.Comments[0].ID, d.Comments[499].ID)
	}
	for _, startAt := range f.commentStarts {
		if startAt > 400 {
			t.Errorf("comment requests = %v, none may go past 400", f.commentStarts)
		}
	}
	if len(f.commentStarts) != 5 {
		t.Errorf("comment requests = %v, want five pages", f.commentStarts)
	}
}

func TestCommentPagingAdvancesByWhatCameBack(t *testing.T) {
	b, f := newBackend(t, twoFields)
	// An instance that clamps maxResults answers every page short. Advancing
	// by the size asked for would step over the rest of each page, and the
	// holes would arrive silently, since a short list only reads as
	// truncated.
	f.commentTotal, f.commentClamp = 250, 30
	d, err := b.GetIssueDetail(context.Background(), "PLAT-412")
	if err != nil {
		t.Fatalf("detail: %v", err)
	}
	if len(d.Comments) != 250 || d.CommentsTruncated {
		t.Fatalf("comments = %d truncated = %v, want all 250", len(d.Comments), d.CommentsTruncated)
	}
	for i, c := range d.Comments {
		if want := strconv.Itoa(i + 1); c.ID != want {
			t.Fatalf("comment %d has id %s, want %s: the walk left a hole", i, c.ID, want)
		}
	}

	// The cap is a count of comments, not a count of pages, so a clamped
	// instance must still stop at 500.
	b, f = newBackend(t, twoFields)
	f.commentTotal, f.commentClamp = 812, 30
	d, err = b.GetIssueDetail(context.Background(), "PLAT-412")
	if err != nil {
		t.Fatalf("detail: %v", err)
	}
	if len(d.Comments) != 500 || d.CommentTotal != 812 || !d.CommentsTruncated {
		t.Errorf("comments = %d total = %d truncated = %v, want the newest 500", len(d.Comments), d.CommentTotal, d.CommentsTruncated)
	}
	if d.Comments[0].ID != "313" || d.Comments[499].ID != "812" {
		t.Errorf("kept %s ... %s, want the newest 500", d.Comments[0].ID, d.Comments[499].ID)
	}
}

func TestAFailedCommentPageKeepsWhatWasReadAndIsNotAnError(t *testing.T) {
	b, f := newBackend(t, twoFields)
	f.commentTotal, f.commentFailFrom = 150, 100
	d, err := b.GetIssueDetail(context.Background(), "PLAT-412")
	if err != nil {
		t.Fatalf("detail: %v, comment trouble must never fail the detail", err)
	}
	if d.Description != "As a shopper" {
		t.Errorf("description = %q, the rest of the detail must still arrive", d.Description)
	}
	if len(d.Comments) != 100 || !d.CommentsTruncated {
		t.Errorf("comments = %d truncated = %v", len(d.Comments), d.CommentsTruncated)
	}
}

func TestCommentTimestampsAuthorsAndRestrictions(t *testing.T) {
	b, f := newBackend(t, twoFields)
	f.commentRaw = `{"startAt":0,"maxResults":100,"total":2,"comments":[
		{"id":"9","body":"restricted","created":"2026-09-13T10:14:00.000+0000","updated":"not a date","author":null,
		 "visibility":{"type":"role","value":"Developers"}},
		{"id":"8","body":"plain","created":"2026-09-12T08:00:00.000+0200","updated":"2026-09-12T08:00:00.000+0200",
		 "author":{"name":"msoto","displayName":"M. Soto"}}
	]}`
	d, err := b.GetIssueDetail(context.Background(), "PLAT-412")
	if err != nil {
		t.Fatalf("detail: %v", err)
	}
	if len(d.Comments) != 2 {
		t.Fatalf("comments = %+v", d.Comments)
	}
	newest := d.Comments[1]
	if newest.ID != "9" || newest.Created != "2026-09-13T10:14:00Z" {
		t.Errorf("created = %q, want it normalised to RFC 3339", newest.Created)
	}
	if newest.Updated != "not a date" {
		t.Errorf("updated = %q, an unreadable stamp is kept as it is", newest.Updated)
	}
	if newest.Author != "" || newest.AuthorName != "" {
		t.Errorf("a null author must leave both names empty: %+v", newest)
	}
	if newest.Restriction != "Developers" {
		t.Errorf("restriction = %q, a restricted comment is never shown as an ordinary one", newest.Restriction)
	}
	if d.Comments[0].Restriction != "" || d.Comments[0].Created != "2026-09-12T06:00:00Z" {
		t.Errorf("comment = %+v", d.Comments[0])
	}
}

// The limits are what a kanban board exists to watch, so BoardColumns
// carries them, and it carries the board's constraint on every column
// because that is what says whether the count they are measured against
// includes subtasks.
//
// A negative limit is dropped rather than stored. It is a limit no column
// can be inside, and a server response is input: honouring one would paint
// a column that holds nothing as over its limit.
func TestBoardColumnsCarryTheLimitsAndTheConstraint(t *testing.T) {
	b, _ := newBackend(t, twoFields)
	cols, err := b.BoardColumns(context.Background(), 1)
	if err != nil {
		t.Fatalf("columns: %v", err)
	}
	if cols[2].Min == nil || *cols[2].Min != 1 || cols[2].Max == nil || *cols[2].Max != 4 {
		t.Errorf("In Progress = min %v max %v, want 1 and 4", cols[2].Min, cols[2].Max)
	}
	if cols[1].Min != nil || cols[1].Max != nil {
		t.Errorf("To Do = min %v max %v, want a column with no limit to have none", cols[1].Min, cols[1].Max)
	}
	if cols[0].Max != nil {
		t.Errorf("Backlog max = %v, want a negative limit dropped", cols[0].Max)
	}
	for _, c := range cols {
		if c.Constraint != backend.ConstraintExclSubtasks {
			t.Errorf("column %q constraint = %q, want the board's own", c.Name, c.Constraint)
		}
	}
}

// Several projects go out as one `project in (...)` query, and the Xray types
// of each project stay out of it (#699).
func TestSearchOfSeveralProjectsIsOneInQuery(t *testing.T) {
	b, f := newBackend(t, twoFields)
	if _, _, err := b.SearchIssuesPage(context.Background(), []string{"PLAT", "OPS"}, "", "", 0, 50); err != nil {
		t.Fatalf("search: %v", err)
	}
	want := `project in ("PLAT", "OPS") AND issuetype not in ("Test") ORDER BY key ASC`
	if len(f.searches) != 1 || !strings.HasPrefix(f.searches[0], want+" | fields=") {
		t.Errorf("search request = %q, want it to start with %q", f.searches, want)
	}
}
