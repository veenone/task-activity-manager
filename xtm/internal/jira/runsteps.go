package jira

import (
	"cmp"
	"context"
	"encoding/json"
	"fmt"
	"net/url"
	"slices"
)

// RunStep is one step of a manual Test Run as Xray reports it.
type RunStep struct {
	ID       string
	Index    int
	Action   string
	Data     string
	Expected string
	Status   string
	Comment  string
}

// GetRunSteps reads the steps of a Test's run in an execution, with each step's
// result and comment (#661), ordered by position. A Test with no run, or a run
// with no steps (a data-driven one has them per iteration), answers empty.
func (c *Client) GetRunSteps(ctx context.Context, execKey, testKey string) ([]RunStep, error) {
	if isDemoURL(c.baseURL) {
		return nil, nil
	}
	runID, missing, err := c.testRunID(ctx, testRunPath(execKey, testKey))
	if err != nil {
		return nil, fmt.Errorf("look up the run of %s in %s: %w", testKey, execKey, err)
	}
	if missing {
		return nil, nil
	}
	type raw struct {
		Raw string `json:"raw"`
	}
	var body []struct {
		ID      json.Number `json:"id"`
		Index   int         `json:"index"`
		Step    raw         `json:"step"`
		Data    raw         `json:"data"`
		Result  raw         `json:"result"`
		Status  string      `json:"status"`
		Comment raw         `json:"comment"`
	}
	if err := c.get(ctx, "/rest/raven/1.0/api/testrun/"+url.PathEscape(runID)+"/step", &body); err != nil {
		return nil, fmt.Errorf("read the steps of %s in %s: %w", testKey, execKey, err)
	}
	steps := make([]RunStep, len(body))
	for i, s := range body {
		steps[i] = RunStep{ID: s.ID.String(), Index: s.Index, Action: s.Step.Raw, Data: s.Data.Raw,
			Expected: s.Result.Raw, Status: s.Status, Comment: s.Comment.Raw}
	}
	slices.SortStableFunc(steps, func(a, b RunStep) int { return cmp.Compare(a.Index, b.Index) })
	return steps, nil
}
