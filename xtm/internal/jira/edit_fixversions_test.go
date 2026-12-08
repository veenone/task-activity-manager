package jira

import (
	"reflect"
	"testing"
)

// A review session's approve outcome sets a test's fix versions (#697). The
// local column holds them as a JSON array, so that is what the pending row
// carries and what reaches this mapping.
func TestFieldsForJiraFixVersions(t *testing.T) {
	got := FieldsForJira(map[string]string{"fix_versions": `["1.6.0","1.7.0"]`})
	want := []map[string]string{{"name": "1.6.0"}, {"name": "1.7.0"}}
	if !reflect.DeepEqual(got["fixVersions"], want) {
		t.Fatalf("fixVersions %#v", got["fixVersions"])
	}
	cleared := FieldsForJira(map[string]string{"fix_versions": ""})
	if v, ok := cleared["fixVersions"]; !ok || !reflect.DeepEqual(v, []map[string]string{}) {
		t.Fatalf("an empty value must clear: %#v (present %v)", v, ok)
	}
}
