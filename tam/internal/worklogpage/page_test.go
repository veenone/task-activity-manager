package worklogpage

import (
	"strings"
	"testing"
)

func TestEncodeShowsEachEntryAsATableRow(t *testing.T) {
	body, err := encode([]Entry{
		{ID: "jira-10001", Key: "PLAT-1", Summary: "Checkout flow", Started: "2026-12-10T09:00:00.000+0000", TimeSpent: "2h", Seconds: 7200, Comment: "<b>fixed</b>"},
	})
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"<table>", "<td>2026-12-10</td>", "<td>PLAT-1</td>", "<td>Checkout flow</td>", "<td>2h</td>", "<td>&lt;b&gt;fixed&lt;/b&gt;</td>"} {
		if !strings.Contains(body, want) {
			t.Fatalf("body lacks %q:\n%s", want, body)
		}
	}
	got, err := Parse(body)
	if err != nil || len(got) != 1 || got[0].Comment != "<b>fixed</b>" {
		t.Fatalf("Parse after the table = %+v, %v", got, err)
	}
}

// Before the carry stopped re-adding what it read from the page, each sync in
// page mode wrote every entry again under "jira-" plus its id. Those copies
// are not entries.
func TestParseDropsTheCopiesAnEarlierCarryLeft(t *testing.T) {
	body, err := encode([]Entry{
		{ID: "jira-10001", Key: "PLAT-1", Seconds: 3600},
		{ID: "PLAT-2-2", Key: "PLAT-2", Seconds: 7200},
		{ID: "jira-jira-10001", Key: "PLAT-1", Seconds: 3600},
		{ID: "jira-PLAT-2-2", Key: "PLAT-2", Seconds: 7200},
		{ID: "jira-jira-jira-10001", Key: "PLAT-1", Seconds: 3600},
	})
	if err != nil {
		t.Fatal(err)
	}
	got, err := Parse(body)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || got[0].ID != "jira-10001" || got[1].ID != "PLAT-2-2" {
		t.Fatalf("Parse = %+v, want the two entries without their copies", got)
	}
}
