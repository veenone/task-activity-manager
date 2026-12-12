package main

import (
	"testing"

	"agile-suite/core/profile"
)

func TestWorklogDestination(t *testing.T) {
	cfg := profile.ConfluenceConfig{SpaceKey: "RIT", RootPageID: "1", ReportsSpaceKey: "REP", ReportsRootPageID: "77"}
	cases := []struct {
		name, space, root, wantSpace, wantParent string
	}{
		{"both blank uses the reports destination", "", "", "REP", "77"},
		{"a worklog space puts pages at its top", "WL", "", "WL", ""},
		{"a worklog space and root", "WL", "900", "WL", "900"},
		{"only a worklog root stays in the reports space", "", "900", "REP", "900"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			gotSpace, gotParent, err := worklogDestination(cfg, c.space, c.root)
			if err != nil {
				t.Fatalf("worklogDestination: %v", err)
			}
			if gotSpace != c.wantSpace || gotParent != c.wantParent {
				t.Fatalf("got %q under %q, want %q under %q", gotSpace, gotParent, c.wantSpace, c.wantParent)
			}
		})
	}
}

func TestWorklogDestinationRefusesARootThatIsNotAPageID(t *testing.T) {
	if _, _, err := worklogDestination(profile.ConfluenceConfig{}, "WL", "90x"); err == nil {
		t.Fatal("a root with letters was accepted")
	}
}
