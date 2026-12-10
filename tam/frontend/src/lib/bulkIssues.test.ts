import { describe, expect, it } from "vitest";
import { parseBulk } from "./bulkIssues";

const TYPES = [
  { value: "task", label: "Task" },
  { value: "story", label: "Story" },
  { value: "epic", label: "Epic" },
  { value: "bug", label: "Bug" },
];

function parse(text: string, sprintName = "") {
  return parseBulk(text, { types: TYPES, defaultType: "task", sprintName });
}

describe("parseBulk", () => {
  it("makes one item per line and an indented line the sub-task of the line above", () => {
    const r = parse("Write spec\n  Draft outline\n  Review\nShip it\n\tTag release\n");
    expect(r.errors).toEqual([]);
    expect(r.items).toEqual([
      { type: "task", summary: "Write spec", parent: -1, line: 1 },
      { type: "subtask", summary: "Draft outline", parent: 0, line: 2 },
      { type: "subtask", summary: "Review", parent: 0, line: 3 },
      { type: "task", summary: "Ship it", parent: -1, line: 4 },
      { type: "subtask", summary: "Tag release", parent: 3, line: 5 },
    ]);
    expect([r.issues, r.subtasks]).toEqual([2, 3]);
  });

  it("skips blank lines, keeps their numbers, and strips a bullet", () => {
    const r = parse("\n- First\n\n  * Child\n");
    expect(r.items.map((i) => [i.summary, i.parent, i.line])).toEqual([["First", -1, 2], ["Child", 0, 4]]);
  });

  it("reads a [type] prefix by id or label without regard to case", () => {
    const r = parse("[Bug] Crash on save\n[story] Login\n[TASK] Plain");
    expect(r.items.map((i) => i.type)).toEqual(["bug", "story", "task"]);
    expect(r.items.map((i) => i.summary)).toEqual(["Crash on save", "Login", "Plain"]);
  });

  it("names the line of an unknown type", () => {
    const r = parse("Fine\n[chore] Mow lawn");
    expect(r.errors).toEqual([{ line: 2, message: 'unknown type "chore"' }]);
  });

  it("refuses a first line that is indented, nesting past one level and a type on a sub-task", () => {
    expect(parse("  Orphan").errors).toEqual([{ line: 1, message: "a sub-task needs an issue above it" }]);
    expect(parse("A\n  B\n    C").errors).toEqual([{ line: 3, message: "sub-tasks cannot have sub-tasks" }]);
    expect(parse("A\n  [bug] B").errors).toEqual([{ line: 2, message: "a sub-task has no type of its own" }]);
  });

  it("refuses a sub-task under an epic and an empty summary", () => {
    expect(parse("[epic] Big\n  Child").errors).toEqual([{ line: 2, message: "an epic cannot have sub-tasks" }]);
    expect(parse("[bug]").errors).toEqual([{ line: 1, message: "needs a summary" }]);
  });

  it("puts the sprint's name where {sprint} is, and asks for a sprint when there is none", () => {
    expect(parse("Plan {sprint}\n  Retro for {sprint}", "Sprint 12").items.map((i) => i.summary)).toEqual([
      "Plan Sprint 12",
      "Retro for Sprint 12",
    ]);
    expect(parse("Plan {sprint}").errors).toEqual([{ line: 1, message: "{sprint} needs a sprint; choose one" }]);
  });

  it("counts nothing for empty text", () => {
    expect(parse("  \n\n")).toMatchObject({ items: [], errors: [], issues: 0, subtasks: 0 });
  });
});
