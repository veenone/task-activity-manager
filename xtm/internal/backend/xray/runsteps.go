package xray

import (
	"context"

	"agile-suite/xtm/internal/backend"
)

var _ backend.RunStepReader = (*Adapter)(nil)

// ReadRunSteps reads a plain run's step results for an export (#661). It is not
// backend.RunStepResultManager: XTM does not write step results to Xray, so the
// Containers view must not offer to.
func (a *Adapter) ReadRunSteps(ctx context.Context, execKey, testKey string) ([]backend.RunStepResult, error) {
	if a.c == nil {
		return nil, backend.ErrUnsupported
	}
	steps, err := a.c.GetRunSteps(ctx, execKey, testKey)
	if err != nil {
		return nil, err
	}
	out := make([]backend.RunStepResult, len(steps))
	for i, s := range steps {
		out[i] = backend.RunStepResult{ID: s.ID, Rank: i, Status: s.Status, Action: s.Action,
			Data: s.Data, Expected: s.Expected, Comment: s.Comment}
	}
	return out, nil
}
