package demo_test

import (
	"testing"

	"agile-suite/tam/internal/demo"
)

func TestAnExtraProjectsRowsAreItsOwnAndTheirIdsAreUniqueAcrossProjects(t *testing.T) {
	issues := demo.ExtraIssues("OPS")
	if len(issues) == 0 {
		t.Fatal("no issues")
	}
	versions, components := map[int]bool{}, map[int]bool{}
	for _, v := range demo.ExtraVersions("OPS") {
		versions[v.ID] = true
		if v.Project != "OPS" {
			t.Errorf("version %q is in project %q", v.Name, v.Project)
		}
	}
	for _, c := range demo.ExtraComponents("OPS") {
		components[c.ID] = true
	}
	for _, iss := range issues {
		if iss.Project != "OPS" || iss.Key[:4] != "OPS-" {
			t.Errorf("%s is not an OPS row: %+v", iss.Key, iss)
		}
		if !versions[iss.FixVersions[0]] || !components[iss.Components[0]] {
			t.Errorf("%s names a release or component OPS does not have: %+v", iss.Key, iss)
		}
	}
	for _, v := range demo.Versions("PLAT") {
		if versions[v.ID] {
			t.Errorf("release id %d is in both PLAT and OPS", v.ID)
		}
	}
	for _, c := range demo.Components("PLAT") {
		if components[c.ID] {
			t.Errorf("component id %d is in both PLAT and OPS", c.ID)
		}
	}
}
