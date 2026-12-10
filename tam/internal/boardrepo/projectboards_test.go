package boardrepo_test

import (
	"context"
	"testing"

	"agile-suite/tam/internal/backend"
)

func TestRemoveProjectBoardsDropsOnlyThatProjectsBoards(t *testing.T) {
	r, _ := newRepo(t)
	ctx := context.Background()
	cols := []backend.BoardColumn{{Name: "To Do", StatusIDs: []string{"1"}}}
	boards := []backend.Board{
		{ID: 1, Name: "Plat board", Type: "scrum", ProjectKey: "PLAT"},
		{ID: 2, Name: "Ops board", Type: "scrum", ProjectKey: "OPS"},
		{ID: 3, Name: "Older board", Type: "scrum"},
	}
	for _, b := range boards {
		if err := r.ReplaceBoard(ctx, "p1", b, cols, nil, map[string][]string{"": {"X-1"}}); err != nil {
			t.Fatal(err)
		}
	}
	if err := r.ReplaceBoard(ctx, "p2", boards[1], cols, nil, nil); err != nil {
		t.Fatal(err)
	}
	if err := r.RemoveProjectBoards(ctx, "p1", "ops"); err != nil {
		t.Fatalf("remove: %v", err)
	}
	got, _ := r.ListBoards(ctx, "p1")
	names := map[string]bool{}
	for _, b := range got {
		names[b.Name] = true
	}
	if names["Ops board"] || !names["Plat board"] || !names["Older board"] {
		t.Fatalf("boards after removing OPS = %v", names)
	}
	if c, _ := r.Columns(ctx, "p1", 2); len(c) != 0 {
		t.Errorf("the removed board kept its columns: %+v", c)
	}
	if other, _ := r.ListBoards(ctx, "p2"); len(other) != 1 {
		t.Errorf("another profile's board went too: %+v", other)
	}
}
