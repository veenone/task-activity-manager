import { describe, expect, it } from "vitest";
import type { TraceGraph } from "../../api";
import { buildTrace, chainOf, gapsOnly, focusOn } from "./traceModel";

// PRD-1 (epic E-1) is covered by QA-1, which passed in TE-1, and QA-2, which
// failed there; TE-1 is a sub-task execution of story S-1 and TE-2 holds it.
// PRD-2 is uncovered; QA-3 covers PRD-3 and never ran.
const graph: TraceGraph = {
  nodes: [
    { id: "req:PRD-1", kind: "requirement", key: "PRD-1", summary: "Login", status: "FAILED", epic: "E-1" },
    { id: "req:PRD-2", kind: "requirement", key: "PRD-2", summary: "Logout", status: "UNCOVERED", epic: "" },
    { id: "req:PRD-3", kind: "requirement", key: "PRD-3", summary: "Reset", status: "NOTRUN", epic: "" },
    { id: "test:QA-1", kind: "test", key: "QA-1", summary: "Log in", status: "PASS", epic: "" },
    { id: "test:QA-2", kind: "test", key: "QA-2", summary: "Bad password", status: "FAIL", epic: "" },
    { id: "test:QA-3", kind: "test", key: "QA-3", summary: "Reset link", status: "", epic: "" },
    { id: "exec:TE-1", kind: "execution", key: "TE-1", summary: "Cycle 1", status: "Open", epic: "" },
    { id: "exec:TE-2", kind: "execution", key: "TE-2", summary: "Release", status: "Open", epic: "" },
    { id: "story:S-1", kind: "story", key: "S-1", summary: "Story one", status: "", epic: "" },
  ],
  edges: [
    { source: "req:PRD-1", target: "test:QA-1", kind: "covers", status: "" },
    { source: "req:PRD-1", target: "test:QA-2", kind: "covers", status: "" },
    { source: "req:PRD-3", target: "test:QA-3", kind: "covers", status: "" },
    { source: "test:QA-1", target: "exec:TE-1", kind: "ran", status: "PASS" },
    { source: "test:QA-2", target: "exec:TE-1", kind: "ran", status: "FAIL" },
    { source: "exec:TE-1", target: "story:S-1", kind: "subtask", status: "" },
    { source: "exec:TE-1", target: "exec:TE-2", kind: "holds", status: "" },
  ],
};

const byId = (t: ReturnType<typeof buildTrace>) => new Map(t.nodes.map((n) => [n.id, n]));

describe("buildTrace", () => {
  it("puts each kind in its column, a holder one right of what it holds", () => {
    const t = buildTrace(graph);
    const n = byId(t);
    expect(["req:PRD-1", "test:QA-1", "exec:TE-1", "exec:TE-2", "story:S-1"].map((id) => n.get(id)?.column)).toEqual([0, 1, 2, 3, 3]);
    expect(t.columns).toEqual(["Requirement", "Test", "Execution", "Held by"]);
  });

  it("adds a dashed No test and Not run placeholder for each gap", () => {
    const t = buildTrace(graph);
    const n = byId(t);
    expect(n.get("gap:notest:PRD-2")).toMatchObject({ label: "No test", column: 1, dashed: true });
    expect(n.get("gap:notrun:QA-3")).toMatchObject({ label: "Not run", column: 2, dashed: true });
    expect(t.edges.map((e) => e.id)).toEqual(expect.arrayContaining(["req:PRD-2>gap:notest:PRD-2", "test:QA-3>gap:notrun:QA-3"]));
    // A covered requirement and a test that ran get no placeholder.
    expect(n.has("gap:notest:PRD-1") || n.has("gap:notrun:QA-1")).toBe(false);
  });

  it("says each node's result in words and counts the runs under an execution or story", () => {
    const n = byId(buildTrace(graph));
    expect(n.get("req:PRD-2")).toMatchObject({ word: "Uncovered", dashed: true });
    expect(n.get("test:QA-3")).toMatchObject({ word: "Not run", dashed: true });
    expect(n.get("test:QA-2")?.word).toBe("Fail");
    expect(n.get("exec:TE-2")?.word).toBe("2 runs, 1 failed");
    expect(n.get("story:S-1")?.word).toBe("2 runs, 1 failed");
  });

  it("places every node and keeps an epic's requirements together", () => {
    const t = buildTrace(graph);
    expect(t.nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y))).toBe(true);
    expect(byId(t).get("req:PRD-1")?.combo).toBe("epic:E-1");
    // Requirements under an epic come first; those with none follow.
    expect(byId(t).get("req:PRD-1")?.y).toBeLessThan(byId(t).get("req:PRD-2")?.y ?? 0);
    expect(t.combos).toEqual([{ id: "epic:E-1", label: "E-1", tone: "baseline" }]);
  });

  it("draws the Held by column empty, not broken, when nothing holds an execution", () => {
    const flat: TraceGraph = { nodes: graph.nodes.filter((n) => n.id !== "exec:TE-2" && n.kind !== "story"), edges: graph.edges.filter((e) => e.kind === "covers" || e.kind === "ran") };
    const t = buildTrace(flat);
    expect(t.columns).toEqual(["Requirement", "Test", "Execution", "Held by"]);
    expect(t.nodes.some((n) => n.column === 3)).toBe(false);
  });
});

describe("chainOf", () => {
  it("lights everything upstream and downstream of a node, not its siblings", () => {
    const t = buildTrace(graph);
    const lit = chainOf(t, "test:QA-2");
    expect([...lit].sort()).toEqual(["exec:TE-1", "exec:TE-2", "req:PRD-1", "story:S-1", "test:QA-2"]);
  });
});

describe("gapsOnly", () => {
  it("keeps the gaps' chains and the failed runs' chains and hides the rest", () => {
    const t = buildTrace(graph);
    const shown = gapsOnly(t);
    expect(shown.has("gap:notest:PRD-2") && shown.has("req:PRD-2")).toBe(true);
    expect(shown.has("gap:notrun:QA-3") && shown.has("req:PRD-3")).toBe(true);
    expect(shown.has("test:QA-2") && shown.has("exec:TE-2")).toBe(true);
    expect(shown.has("test:QA-1")).toBe(false);
  });
});

describe("focusOn", () => {
  it("narrows the graph to a requirement's chain and lays it out again", () => {
    const t = focusOn(graph, "req:PRD-3");
    expect(t.nodes.map((n) => n.id).sort()).toEqual(["gap:notrun:QA-3", "req:PRD-3", "test:QA-3"]);
    expect(byId(t).get("req:PRD-3")?.y).toBe(0);
  });
});
