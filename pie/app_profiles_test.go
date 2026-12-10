package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"agile-suite/core/profile"
	"agile-suite/core/settings"
	"agile-suite/core/shareddb"
	"agile-suite/core/store"
	"agile-suite/pie/internal/saved"
)

// memCreds is a credential store in memory.
type memCreds map[string]string

func (m memCreds) Save(id, secret string) error   { m[id] = secret; return nil }
func (m memCreds) Load(id string) (string, error) { return m[id], nil }
func (m memCreds) Delete(id string) error         { delete(m, id); return nil }

func profileApp(t *testing.T) (*App, memCreds) {
	t.Helper()
	db, err := store.Open(filepath.Join(t.TempDir(), "pie.db"), saved.Schema())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	creds := memCreds{}
	return &App{
		profiles: profile.NewManager(db.DB()),
		settings: settings.NewManager(db.DB()),
		queries:  saved.New(db.DB()),
		creds:    creds,
	}, creds
}

func TestUpdateProfileKeepsTheTokenAndQueriesUnlessANewTokenIsTyped(t *testing.T) {
	a, creds := profileApp(t)
	p, err := a.CreateProfile("Old Jira", "https://jira.example.com", "first")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := a.SaveQuery(p.ID, "Open bugs", "type = Bug"); err != nil {
		t.Fatal(err)
	}
	got, err := a.UpdateProfile(p.ID, " Renamed ", "https://jira.example.com", "", false)
	if err != nil {
		t.Fatal(err)
	}
	if got.Name != "Renamed" || got.JiraURL != "https://jira.example.com" {
		t.Fatalf("updated to %+v", got)
	}
	if creds[p.ID] != "first" {
		t.Fatalf("token after an edit without one = %q", creds[p.ID])
	}
	if qs, _ := a.ListQueries(p.ID); len(qs) != 1 {
		t.Fatalf("queries after an edit: %d", len(qs))
	}
	if _, err := a.UpdateProfile(p.ID, "Renamed", "https://jira2.example.com", " second ", false); err != nil {
		t.Fatal(err)
	}
	if creds[p.ID] != "second" {
		t.Fatalf("token after typing one = %q", creds[p.ID])
	}
	if _, err := a.UpdateProfile(p.ID, "", "https://jira2.example.com", "", false); err == nil {
		t.Fatal("a profile was renamed to nothing")
	}
}

func TestUpdateProfileAsksForATokenWhenNoneIsStored(t *testing.T) {
	a, _ := profileApp(t)
	p, err := a.CreateProfile("Demo", "demo", "")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := a.UpdateProfile(p.ID, "Demo", "https://jira.example.com", "", false); err == nil {
		t.Fatal("a demo profile moved to a real Jira without a token")
	}
}

func TestDefaultProfileIsStored(t *testing.T) {
	a, _ := profileApp(t)
	if err := a.SetDefaultProfile("p1"); err != nil {
		t.Fatal(err)
	}
	if got := a.DefaultProfile(); got != "p1" {
		t.Fatalf("default = %q", got)
	}
}

func TestAProfileFileCarriesNoTokenAndReadsBack(t *testing.T) {
	data, err := profileFile(
		profile.Profile{Name: "Old Jira", JiraURL: "https://jira.example.com"},
		profile.ConfluenceConfig{BaseURL: "https://wiki.example.com", SpaceKey: "QA", RootPageID: "42"},
	)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(strings.ToLower(string(data)), "token") {
		t.Fatalf("the file names a token: %s", data)
	}
	cfg, err := readProfileFile(data)
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Name != "Old Jira" || cfg.JiraURL != "https://jira.example.com" || cfg.ConfluenceSpace != "QA" || cfg.ConfluenceRootPageID != "42" {
		t.Fatalf("read back %+v", cfg)
	}
	for _, bad := range []string{`not json`, `{"name":"","jiraUrl":"https://x"}`, `{"name":"x","jiraUrl":"ftp://x"}`} {
		if _, err := readProfileFile([]byte(bad)); err == nil {
			t.Fatalf("accepted %s", bad)
		}
	}
}

func TestUpdateProfileWillNotSendTheOldTokenToANewJira(t *testing.T) {
	a, creds := profileApp(t)
	p, err := a.CreateProfile("Old Jira", "https://jira.example.com", "first")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := a.UpdateProfile(p.ID, "Old Jira", "https://elsewhere.example.com", "", false); err == nil {
		t.Fatal("the URL moved without a new token")
	}
	if got, _ := a.profiles.Get(p.ID); got.JiraURL != "https://jira.example.com" || creds[p.ID] != "first" {
		t.Fatalf("a refused edit changed the profile: %+v, token %q", got, creds[p.ID])
	}
	if _, err := a.UpdateProfile(p.ID, "Old Jira", "https://elsewhere.example.com", "", true); err != nil || creds[p.ID] != "first" {
		t.Fatalf("keep option: %v, token %q", err, creds[p.ID])
	}
	if _, err := a.UpdateProfile(p.ID, "Old Jira", "https://third.example.com", "fresh", false); err != nil || creds[p.ID] != "fresh" {
		t.Fatalf("new token: %v, token %q", err, creds[p.ID])
	}
	if _, err := a.UpdateProfile(p.ID, "Old Jira", "https://third.example.com/jira", "", false); err != nil {
		t.Fatalf("a path on the same host is not a move: %v", err)
	}
	// The same URL written differently is not a move.
	if _, err := a.UpdateProfile(p.ID, "Old Jira", "https://third.example.com/", "", false); err != nil {
		t.Fatal(err)
	}
}

func TestDeletingTheDefaultProfileClearsTheDefault(t *testing.T) {
	a, _ := profileApp(t)
	p, err := a.CreateProfile("Demo", "demo", "")
	if err != nil {
		t.Fatal(err)
	}
	if err := a.SetDefaultProfile(p.ID); err != nil {
		t.Fatal(err)
	}
	if err := a.DeleteProfile(p.ID); err != nil {
		t.Fatal(err)
	}
	if got := a.DefaultProfile(); got != "" {
		t.Fatalf("default after delete = %q", got)
	}
}

// sharedProfiles puts TAM and XTM's database beside the app and returns its
// profile manager, to seed what PIE reads.
func sharedProfiles(t *testing.T, a *App) *profile.Manager {
	t.Helper()
	a.sharedPath = filepath.Join(t.TempDir(), "profiles.db")
	db, err := shareddb.Open(a.sharedPath)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	return profile.NewManager(db.DB())
}

func TestSharedConnectionsOffersJiraProfilesAndCopiesTheirConnection(t *testing.T) {
	a, creds := profileApp(t)
	shared := sharedProfiles(t, a)
	plat, _ := shared.Create("Platform", "https://jira.example.com", "PLAT", "", "", "", "", "", false, "")
	kiwi, _ := shared.Create("Kiwi", "https://kiwi.example.com", "K", "", "", "", "", "", false, "kiwi")
	if _, err := shared.Create("Sample", "demo", "DEMO", "", "", "", "", "", false, ""); err != nil {
		t.Fatal(err)
	}
	creds[plat.ID], creds[kiwi.ID] = "pat", "user:pass"

	got, err := a.SharedConnections()
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0].ID != plat.ID || got[0].ProjectKey != "PLAT" {
		t.Fatalf("offered %+v, want only the Jira profile", got)
	}

	p, err := a.CreateProfileFromShared(" Quality ", plat.ID)
	if err != nil {
		t.Fatal(err)
	}
	if p.Name != "Quality" || p.JiraURL != "https://jira.example.com" || p.ProjectKey != "" {
		t.Fatalf("created %+v", p)
	}
	if creds[p.ID] != "pat" {
		t.Fatalf("copied token = %q", creds[p.ID])
	}
	if _, err := a.CreateProfileFromShared("Kiwi copy", kiwi.ID); err == nil {
		t.Fatal("a Kiwi password was copied as a Jira token")
	}
}

func TestCreateProfileFromSharedRefusesASourceWithoutAToken(t *testing.T) {
	a, _ := profileApp(t)
	plat, _ := sharedProfiles(t, a).Create("Platform", "https://jira.example.com", "PLAT", "", "", "", "", "", false, "")
	_, err := a.CreateProfileFromShared("Quality", plat.ID)
	if err == nil || !strings.Contains(err.Error(), "no stored token") {
		t.Fatalf("err = %v", err)
	}
	if ps, _ := a.ListProfiles(); len(ps) != 0 {
		t.Fatalf("%d profiles created from a source without a token", len(ps))
	}
}

func TestSharedConnectionsIsEmptyWithoutASharedDatabase(t *testing.T) {
	a, _ := profileApp(t)
	a.sharedPath = filepath.Join(t.TempDir(), "absent.db")
	got, err := a.SharedConnections()
	if err != nil || len(got) != 0 {
		t.Fatalf("got %+v, %v", got, err)
	}
	if _, statErr := os.Stat(a.sharedPath); statErr == nil {
		t.Fatal("reading the shared database created it")
	}
}
