package main

import (
	"fmt"
	"os"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"agile-suite/xtm/internal/backend"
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

// ExportAllureTests writes the grid's tests that came from allure-code (of the
// checked keys, or of every test matching q when none are checked) to a
// user-chosen CSV file in allure-code's layout, with their Jira keys (#787).
// The result's Path is "" when the user cancels.
func (a *App) ExportAllureTests(profileID string, q testrepo.Query, keys []string) (testrepo.AllureExport, error) {
	if err := a.requireStore(); err != nil {
		return testrepo.AllureExport{}, err
	}
	data, res, err := a.repo.BuildAllureExport(profileID, q, keys, a.cachedOrFetchedSteps)
	if err != nil {
		return testrepo.AllureExport{}, err
	}
	path, err := a.askSavePath("Export for allure-code", exportFilename("allure-code-xray.csv"),
		runtime.FileFilter{DisplayName: "CSV", Pattern: "*.csv"})
	if err != nil || path == "" {
		return testrepo.AllureExport{}, err
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return testrepo.AllureExport{}, fmt.Errorf("write export: %w", err)
	}
	res.Path = path
	return res, nil
}

// ExecutionExport is what exporting a Test Execution reports: the saved path,
// "" when the user cancelled, and the tests whose results could not be read.
type ExecutionExport struct {
	Path    string   `json:"path"`
	Missing []string `json:"missing"`
}

// ExportExecutionResults writes a Test Execution's tests with their run and step
// results to a user-chosen XLSX file (#661). It emits "export:progress" after
// each test, since uncached step results cost a call each.
func (a *App) ExportExecutionResults(profileID, execKey string) (ExecutionExport, error) {
	if err := a.requireStore(); err != nil {
		return ExecutionExport{}, err
	}
	path, err := a.askSavePath("Export execution to Excel",
		exportFilename(sanitizeFilename(execKey)+"-results.xlsx"),
		runtime.FileFilter{DisplayName: "Excel", Pattern: "*.xlsx"})
	if err != nil || path == "" {
		return ExecutionExport{}, err
	}
	data, missing, err := a.repo.ExportExecutionResults(profileID, execKey, a.cachedOrFetchedSteps, a.cachedOrFetchedRunSteps,
		func(done, total int) {
			a.emitEvent(a.ctx, "export:progress", map[string]int{"done": done, "total": total})
		})
	if err != nil {
		return ExecutionExport{}, err
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return ExecutionExport{}, fmt.Errorf("write export: %w", err)
	}
	return ExecutionExport{Path: path, Missing: missing}, nil
}

// cachedOrFetchedRunSteps is a testrepo.RunResultSource: the cached step
// results, which carry any uncommitted pick, else the backend's.
func (a *App) cachedOrFetchedRunSteps(profileID, execKey, testKey string) ([]backend.RunStepResult, error) {
	if cached, found, err := a.repo.RunStepResults(profileID, execKey, testKey); err != nil || found {
		return cached, err
	}
	b, err := a.backendFor(profileID)
	if err != nil {
		return nil, err
	}
	if b.Capabilities().SupportsRunStepResults {
		return a.GetRunStepResults(profileID, execKey, testKey, true)
	}
	if reader, ok := b.(backend.RunStepReader); ok {
		return reader.ReadRunSteps(a.ctx, execKey, testKey)
	}
	return nil, backend.ErrUnsupported
}
