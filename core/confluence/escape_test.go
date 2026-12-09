package confluence_test

import (
	"testing"

	"agile-suite/core/confluence"
)

func TestEscapeMakesTextSafeForTheStorageFormat(t *testing.T) {
	got := confluence.Escape("a <b> & \"c\"\x01\x1f\tend\n")
	if want := "a &lt;b&gt; &amp; &#34;c&#34;\tend\n"; got != want {
		t.Errorf("Escape = %q, want %q", got, want)
	}
}
