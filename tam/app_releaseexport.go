package main

import "agile-suite/tam/internal/releaseexport"

var releaseContentsExport = exportKind{dialogTitle: "Save release contents", filePrefix: "tam-release-contents"}

// ExportReleaseContents saves the grouped data prepared by the release chart.
func (a *App) ExportReleaseContents(profileID string, releases []releaseexport.Release) (string, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return "", err
	}
	data, err := releaseexport.Workbook(releases)
	if err != nil {
		return "", err
	}
	return a.writeExport(releaseContentsExport, p.Name, "xlsx", data)
}
