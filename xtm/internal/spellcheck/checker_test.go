package spellcheck

import "testing"

func testChecker() *Checker {
	dict := map[string]struct{}{
		"the": {}, "user": {}, "can": {}, "reset": {}, "password": {},
		"receive": {}, "separate": {}, "authentication": {}, "and": {}, "given": {},
	}
	return NewChecker(dict, []string{"euicc", "pkcs"})
}

func TestCheckTextFlagsUnknownWords(t *testing.T) {
	c := testChecker()
	got := c.CheckText("summary", "The user can recieve a passwrd")
	if len(got) != 2 {
		t.Fatalf("findings = %d (%+v), want 2", len(got), got)
	}
	if got[0].Word != "recieve" || got[0].Field != "summary" {
		t.Errorf("first finding = %+v, want word=recieve field=summary", got[0])
	}
	// Offset must point at the exact byte position of the word.
	text := "The user can recieve a passwrd"
	if text[got[0].Offset:got[0].Offset+got[0].Length] != "recieve" {
		t.Errorf("offset/length %d/%d does not slice to 'recieve'", got[0].Offset, got[0].Length)
	}
}

func TestCheckTextSkipsNoise(t *testing.T) {
	c := testChecker()
	// ALL-CAPS acronym, Jira key, URL, digit-word, camelCase, snake_case,
	// short word, and an allow-listed domain term must all be skipped.
	text := "PKCS RSP DEMO-TC-12 http://x.co v2 camelCase snake_case an euICC"
	got := c.CheckText("description", text)
	for _, f := range got {
		t.Errorf("unexpected finding for noise token: %q", f.Word)
	}
}

func TestCheckTextKnownWordsClean(t *testing.T) {
	c := testChecker()
	if got := c.CheckText("summary", "The user can reset password"); len(got) != 0 {
		t.Fatalf("clean text produced findings: %+v", got)
	}
}

func TestSuggestionsRankClosest(t *testing.T) {
	c := testChecker()
	got := c.CheckText("summary", "recieve")
	if len(got) != 1 {
		t.Fatalf("findings = %d, want 1", len(got))
	}
	if len(got[0].Suggestions) == 0 || got[0].Suggestions[0] != "receive" {
		t.Errorf("suggestions = %v, want first = receive", got[0].Suggestions)
	}
}

func TestSuggestionsCappedAtThree(t *testing.T) {
	c := testChecker()
	got := c.CheckText("summary", "passwrd")
	if len(got) != 1 {
		t.Fatalf("findings = %d, want 1", len(got))
	}
	if len(got[0].Suggestions) > 3 {
		t.Errorf("suggestions = %v, want <= 3", got[0].Suggestions)
	}
}

// A ${NAME} placeholder is a dataset parameter's name, not prose: the name
// is the author's, so it is not in any dictionary (#267).
func TestCheckTextSkipsDatasetPlaceholders(t *testing.T) {
	c := testChecker()
	text := "The user can reset ${hostnme} and ${ passwrd } and recieve it"
	got := c.CheckText("description", text)
	if len(got) != 1 || got[0].Word != "recieve" {
		t.Fatalf("findings = %+v, want only recieve", got)
	}
	// Offsets still point into the original text after a skipped span.
	if text[got[0].Offset:got[0].Offset+got[0].Length] != "recieve" {
		t.Errorf("offset %d does not slice to recieve", got[0].Offset)
	}
}

func TestCheckTextStillChecksAnUnclosedPlaceholder(t *testing.T) {
	c := testChecker()
	got := c.CheckText("description", "the ${passwrd and the user")
	if len(got) != 1 || got[0].Word != "passwrd" {
		t.Fatalf("findings = %+v, want passwrd flagged: nothing closes the span", got)
	}
}
