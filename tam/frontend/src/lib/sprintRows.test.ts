// The Sprints tree's row model, which is also the keyboard's walk and the
// order a shift gesture checks cards in.
import { describe, expect, it } from "vitest";
import type { Issue, SprintDetail } from "../api";
import { issueOrder, rowIdOf, visibleRows } from "./sprintRows";

function issue(key: string, assignee: string, over: Partial<Issue> = {}): Issue {
  return {
    key, id: key, project: "PLAT", type: "task", summary: key, status: "To Do", statusId: "1",
    assignee, reporter: "", priority: "", labels: [], sprintId: "12", sprintName: "Sprint 12",
    parentKey: "", storyPoints: 1, rank: "", created: "", updated: "",
    ...over,
  };
}

const SPRINT: SprintDetail = {
  id: 12, boardId: 1, name: "Sprint 12", state: "active", startDate: "", endDate: "", goal: "",
  // Board order, with two people's cards interleaved and a subtask owned by
  // someone other than its parent.
  issues: [
    issue("PLAT-1", "M. Ortiz"),
    issue("PLAT-2", "R. Anand"),
    issue("PLAT-3", "R. Anand", { type: "subtask", parentKey: "PLAT-1" }),
    issue("PLAT-4", "M. Ortiz"),
  ],
  total: 4, done: 0, points: 4, donePoints: 0, membershipCached: true, notSynced: 0, truncated: false,
};

describe("visibleRows", () => {
  it("keeps the board's order with each subtask under its parent, rather than regrouping by assignee", () => {
    const rows = visibleRows([SPRINT], new Set([rowIdOf(SPRINT)]), new Set());
    expect(rows.map((r) => r.id)).toEqual(["sprint:12", "PLAT-1", "PLAT-3", "PLAT-2", "PLAT-4"]);
    expect(rows.find((r) => r.id === "PLAT-3")?.parentKey).toBe("PLAT-1");
  });

  it("draws only the sprint row while the sprint is closed", () => {
    expect(visibleRows([SPRINT], new Set(), new Set()).map((r) => r.id)).toEqual(["sprint:12"]);
  });
});

describe("issueOrder", () => {
  it("is the drawn order, so a shift run covers the cards between the two on screen", () => {
    expect(issueOrder([SPRINT]).get("sprint:12")).toEqual(["PLAT-1", "PLAT-3", "PLAT-2", "PLAT-4"]);
    expect(issueOrder([SPRINT], new Set(["PLAT-1"])).get("sprint:12")).toEqual(["PLAT-1", "PLAT-2", "PLAT-4"]);
  });
});
