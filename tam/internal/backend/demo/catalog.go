package demo

import (
	"context"
	"slices"
	"strings"

	"agile-suite/tam/internal/backend"
)

var _ backend.CatalogBackend = (*Backend)(nil)

// ProjectVersions answers the dataset's fix versions under the profile's
// project key, with this run's version writes on them.
func (b *Backend) ProjectVersions(_ context.Context, project string) ([]backend.Version, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return slices.DeleteFunc(slices.Clone(b.versionList()), func(v backend.Version) bool {
		return project != "" && !strings.EqualFold(v.Project, project)
	}), nil
}

// ProjectComponents answers the dataset's components under the profile's
// project key, with this run's component writes on them.
func (b *Backend) ProjectComponents(_ context.Context, project string) ([]backend.Component, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return slices.DeleteFunc(slices.Clone(b.componentList()), func(c backend.Component) bool {
		return project != "" && !strings.EqualFold(c.Project, project)
	}), nil
}
