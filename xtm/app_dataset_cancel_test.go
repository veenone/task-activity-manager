package main

import (
	"context"
	"testing"
)

func TestCancelDatasetCatalogStopsTheScanThatIsRunning(t *testing.T) {
	a := &App{}
	a.CancelDatasetCatalog() // nothing running: no-op, no panic

	ctx, done := a.datasetScan.begin(context.Background())
	a.CancelDatasetCatalog()
	if ctx.Err() == nil {
		t.Fatal("the scan was not cancelled")
	}
	done()

	again, done := a.datasetScan.begin(context.Background())
	defer done()
	a.CancelDatasetCatalog()
	if again.Err() == nil {
		t.Fatal("a second scan was not cancellable")
	}
}
