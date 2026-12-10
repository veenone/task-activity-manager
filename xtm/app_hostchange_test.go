package main

import "testing"

// #714: a token follows its server. An edit to another host keeps the stored
// token only when the user ticked the option.
func TestUpdateProfileOnAnotherHostNeedsANewTokenOrTheKeepOption(t *testing.T) {
	a, id := newTestAppWithKiwiProfile(t)
	creds := a.creds.(*memCredentialStore)
	p, _ := a.profiles.Get(id)
	edit := func(url, token string, keep bool) error {
		_, err := a.UpdateProfile(id, p.Name, url, p.ProjectKey, "", "", "", "", token, "", false, "kiwi", keep)
		return err
	}
	if err := edit("https://kiwi.example.com/tcms", "", false); err != nil {
		t.Fatalf("same host: %v", err)
	}
	if err := edit("https://kiwi-mirror.example.com", "", false); err == nil {
		t.Fatal("another host with neither a token nor the keep option was saved")
	}
	if got, _ := a.profiles.Get(id); got.JiraURL != "https://kiwi.example.com/tcms" {
		t.Errorf("a refused edit changed the URL to %q", got.JiraURL)
	}
	if err := edit("https://kiwi-mirror.example.com", "n:ew", false); err != nil || creds.data[id] != "n:ew" {
		t.Fatalf("new token: %v, stored %q", err, creds.data[id])
	}
	if err := edit("https://kiwi-second.example.com", "", true); err != nil || creds.data[id] != "n:ew" {
		t.Fatalf("keep option: %v, stored %q", err, creds.data[id])
	}
}

func TestSaveBugConnectionOnAnotherHostNeedsANewTokenOrTheKeepOption(t *testing.T) {
	a, id := newTestAppWithKiwiProfile(t)
	c, err := a.SaveBugConnection(id, "https://jira.example.com", "DEF", "Bug", "bug-pat", "", false, false)
	if err != nil {
		t.Fatal(err)
	}
	creds := a.creds.(*memCredentialStore)
	if _, err := a.SaveBugConnection(id, "https://jira.example.com/jira", "DEF", "Bug", "", "", false, false); err != nil {
		t.Fatalf("same host: %v", err)
	}
	if _, err := a.SaveBugConnection(id, "https://jira-mirror.example.com", "DEF", "Bug", "", "", false, false); err == nil {
		t.Fatal("another host with neither a token nor the keep option was saved")
	}
	if got, _ := a.connections.ByRole(id, bugConnectionRole); got.URL != "https://jira.example.com/jira" {
		t.Errorf("a refused save changed the URL to %q", got.URL)
	}
	if _, err := a.SaveBugConnection(id, "https://jira-mirror.example.com", "DEF", "Bug", "new-pat", "", false, false); err != nil || creds.data[c.ID] != "new-pat" {
		t.Fatalf("new token: %v, stored %q", err, creds.data[c.ID])
	}
	if _, err := a.SaveBugConnection(id, "https://jira-second.example.com", "DEF", "Bug", "", "", false, true); err != nil || creds.data[c.ID] != "new-pat" {
		t.Fatalf("keep option: %v, stored %q", err, creds.data[c.ID])
	}
}

func TestCreateProfileCopyOnAnotherHostKeepsTheSourceTokenWhenAsked(t *testing.T) {
	a, id := newTestAppWithKiwiProfile(t)
	got, err := a.CreateProfileCopy("Mirror", "https://kiwi-mirror.example.com", "SNMP", "", "", "", "", "", "", false, "kiwi", id, true)
	if err != nil {
		t.Fatal(err)
	}
	if tok := a.creds.(*memCredentialStore).data[got.ID]; tok != "u:p" {
		t.Errorf("token = %q, want the source's", tok)
	}
}

func TestUpdateConnectionOnAnotherHostNeedsANewTokenOrTheKeepOption(t *testing.T) {
	a := newTestApp(t)
	c, err := a.AddConnection("w1", "Target", "xray", "https://jira.example.com", "QA", "", "", "", "", "tok-1", "", false, "both")
	if err != nil {
		t.Fatal(err)
	}
	edit := func(url, token string, keep bool) error {
		_, err := a.UpdateConnection(c.ID, "Target", "xray", url, "QA", "", "", "", "", token, "", false, "both", keep)
		return err
	}
	if err := edit("https://jira.example.com/jira", "", false); err != nil {
		t.Fatalf("same host: %v", err)
	}
	if err := edit("https://mirror.example.com", "", false); err == nil {
		t.Fatal("another host with neither a token nor the keep option was saved")
	}
	if err := edit("https://mirror.example.com", "", true); err != nil {
		t.Fatalf("keep option: %v", err)
	}
	if tok, _ := a.creds.Load(c.ID); tok != "tok-1" {
		t.Errorf("token = %q, want the kept one", tok)
	}
	if err := edit("https://second.example.com", "tok-2", false); err != nil {
		t.Fatalf("new token: %v", err)
	}
}
