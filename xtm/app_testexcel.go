package main

import (
	"fmt"
	"os"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"agile-suite/xtm/internal/testrepo"
)

// Bindings for the test workbooks: the container export (#656, #657) and the
// import template built from the current tests (#658). The workbooks are built
// in testrepo; these only ask where to save and write the file.

// cachedOrFetchedSteps is the step source the workbooks read through: the
// cache, or Xray when a Test's steps were never opened, as the detail panel
// does on first open.
func (a *App) cachedOrFetchedSteps(profileID, testKey string) ([]testrepo.Step, error) {
	return a.GetTestSteps(profileID, testKey, false)
}

// ExportContainerTests writes every Test in a Test Plan or Test Set, with its
// steps, to a user-chosen XLSX file. Returns the saved path, or "" when the
// user cancels.
func (a *App) ExportContainerTests(profileID, containerKey string) (string, error) {
	if err := a.requireStore(); err != nil {
		return "", err
	}
	path, err := a.askSavePath("Export tests to Excel",
		exportFilename(sanitizeFilename(containerKey)+"-tests.xlsx"),
		runtime.FileFilter{DisplayName: "Excel", Pattern: "*.xlsx"})
	if err != nil || path == "" {
		return "", err
	}
	data, err := a.repo.ExportContainerTests(profileID, containerKey, a.cachedOrFetchedSteps)
	if err != nil {
		return "", err
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return "", fmt.Errorf("write export: %w", err)
	}
	return path, nil
}

// ExportImportTemplateFromTests writes the grid's tests (the checked keys, or
// every test matching q when none are checked) with their keys and steps, in
// the import layout, to a user-chosen XLSX file. Returns the saved path, or ""
// when the user cancels.
func (a *App) ExportImportTemplateFromTests(profileID string, q testrepo.Query, keys []string) (string, error) {
	if err := a.requireStore(); err != nil {
		return "", err
	}
	path, err := a.askSavePath("Save import template", exportFilename("tests-import-template.xlsx"),
		runtime.FileFilter{DisplayName: "Excel", Pattern: "*.xlsx"})
	if err != nil || path == "" {
		return "", err
	}
	data, err := a.repo.BuildImportTemplate(profileID, q, keys, a.cachedOrFetchedSteps)
	if err != nil {
		return "", err
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return "", fmt.Errorf("write template: %w", err)
	}
	return path, nil
}
