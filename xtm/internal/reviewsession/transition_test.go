package reviewsession_test

import (
	"strings"
	"testing"

	"agile-suite/xtm/internal/backend"
	"agile-suite/xtm/internal/reviewsession"
)

func TestTransitionReason(t *testing.T) {
	ts := []backend.Transition{
		{Name: "Approve", To: "Ready"},
		{Name: "Reject", To: "Rejected", Fields: []backend.FieldDef{{Name: "Resolution", Required: true}}},
		{Name: "Park", To: "Parked", Fields: []backend.FieldDef{{Name: "Comment"}}},
	}
	for _, tc := range []struct{ to, want string }{
		{"Ready", ""},
		{"ready", ""},
		{"Parked", ""},
		{"Rejected", "Resolution"},
		{"Done", "no transition"},
	} {
		got := reviewsession.TransitionReason(ts, "Open", tc.to)
		if (tc.want == "") != (got == "") || !strings.Contains(got, tc.want) {
			t.Errorf("to %s: reason %q, want one containing %q", tc.to, got, tc.want)
		}
	}
}
