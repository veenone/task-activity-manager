package backend

import "testing"

// One rule, shared by the Xray reader, the step to iteration roll-up and the
// run preview (#301), so the three cannot disagree on what a result means.
func TestRollUpStatus(t *testing.T) {
	for _, c := range []struct {
		in   []string
		want string
	}{
		{[]string{"PASS", "PASS"}, "PASS"},
		{[]string{"PASS", "FAIL", "ABORTED"}, "FAIL"},
		{[]string{"PASS", "EXECUTING"}, "EXECUTING"},
		{[]string{"BLOCKED", "PASS"}, "BLOCKED"},
	} {
		if got := RollUpStatus(c.in); got != c.want {
			t.Errorf("RollUpStatus(%v) = %q, want %q", c.in, got, c.want)
		}
	}
}
