import { describe, expect, it } from "vitest";
import type { Issue, SprintDetail } from "../api";
import { sprintsDocument } from "./sprintsDocument";

const sprint = (over: Partial<SprintDetail>): SprintDetail =>
  ({
    id: 14, boardId: 1, name: "Sprint 14", state: "active", startDate: "2026-11-02T09:00:00Z", endDate: "2026-11-13T17:00:00Z",
    goal: "Ship checkout", issues: [], total: 0, done: 0, points: 0, donePoints: 0, membershipCached: true, notSynced: 0, truncated: false, ...over,
  }) as SprintDetail;
const issue = (key: string, points: number | null): Issue =>
  ({ key, type: "story", summary: `${key} summary`, status: "In Progress", assignee: "R. Anand", storyPoints: points }) as Issue;

describe("sprintsDocument", () => {
  it("has nothing to say for no sprints", () => {
    expect(sprintsDocument("Sprints", [])).toBeNull();
  });

  it("leaves out the board's unassigned work, which is not a sprint", () => {
    const doc = sprintsDocument("Sprints", [sprint({}), sprint({ id: 0, name: "Board backlog", state: "unassigned" })])!;
    expect(doc.sections.map((s) => s.heading)).toEqual(["Sprint 14"]);
  });

  it("gives a sprint's dates, goal, state, points and its issues", () => {
    const doc = sprintsDocument("Sprints", [
      sprint({ total: 6, done: 2, points: 21, donePoints: 8, issues: [issue("PLAT-1", 5), issue("PLAT-2", null)] }),
    ])!;
    const [s] = doc.sections;
    expect(s.lines).toEqual([
      "State: Active",
      "Dates: 2026-11-02 to 2026-11-13",
      "Goal: Ship checkout",
      "Committed 21 points, 8 done. 2 of 6 issues done.",
    ]);
    expect(s.table.columns).toEqual(["Key", "Type", "Summary", "Status", "Assignee", "Points"]);
    expect(s.table.rows).toEqual([
      ["PLAT-1", "Story", "PLAT-1 summary", "In Progress", "R. Anand", "5"],
      ["PLAT-2", "Story", "PLAT-2 summary", "In Progress", "R. Anand", ""],
    ]);
  });

  it("says what a committed figure is, and when the list is shorter than the sprint", () => {
    const doc = sprintsDocument("Sprints", [sprint({ total: 40, issues: [issue("PLAT-1", 1)], truncated: true, notSynced: 3 })])!;
    const notes = doc.sections[0].notes.join(" ");
    expect(notes).toContain("not what it held when it started");
    expect(notes).toContain("lists 1 of 40 issues");
    expect(notes).toContain("3 issues TAM has not synced");
  });

  it("words a sprint with no goal, no dates and no issues", () => {
    const [s] = sprintsDocument("Sprints", [sprint({ goal: "", startDate: "", endDate: "", state: "future" })])!.sections;
    expect(s.lines.slice(0, 3)).toEqual(["State: Future", "Dates: No dates", "No goal set."]);
    expect(s.table.columns).toEqual([]);
  });
});
