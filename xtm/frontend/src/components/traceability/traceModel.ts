import { placeColumns, RUN_KINDS, runKind, type CanvasCombo } from "@agile-suite/core";
import type { TraceGraph } from "../../api";

// What the traceability view draws (#711), worked out without a canvas:
// the columns, the gap placeholders, each box's words and place, and the
// chains selection and the Gaps only filter light. TraceabilityView draws it.

export const COLUMN_GAP = 260;
export const ROW_GAP = 60;
export const NODE_WIDTH = 200;

export type TraceKind = "requirement" | "test" | "execution" | "story" | "gap";
export type TraceBox = {
  id: string;
  kind: TraceKind;
  key: string;
  summary: string;
  // label is what the box says first: the key, or a placeholder's name.
  label: string;
  // word is the result in words beside the key: coverage, run, or a rollup.
  word: string;
  // status is the run status the border takes, when there is one.
  status?: string;
  dashed: boolean;
  column: number;
  x: number;
  y: number;
  combo?: string;
};
export type TraceLine = { id: string; source: string; target: string; kind: string; status: string };
export type Trace = { nodes: TraceBox[]; edges: TraceLine[]; combos: CanvasCombo[]; columns: string[] };

const COVERAGE: Record<string, { word: string; status: string }> = {
  PASSED: { word: "Passed", status: "PASS" },
  FAILED: { word: "Failed", status: "FAIL" },
  NOTRUN: { word: "Not run", status: "TODO" },
  UNCOVERED: { word: "Uncovered", status: "FAIL" },
};
const COLUMN_NAMES = ["Requirement", "Test", "Execution"];
const byKey = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

// links indexes the lines by the node at either end.
function links(edges: TraceLine[]) {
  const into = new Map<string, TraceLine[]>();
  const from = new Map<string, TraceLine[]>();
  for (const e of edges) {
    if (!into.has(e.target)) into.set(e.target, []);
    if (!from.has(e.source)) from.set(e.source, []);
    into.get(e.target)?.push(e);
    from.get(e.source)?.push(e);
  }
  return { into, from };
}

// walk collects id and every node reached by following lines one way.
function walk(id: string, next: Map<string, TraceLine[]>, end: "source" | "target", into = new Set<string>()) {
  const queue = [id];
  while (queue.length) {
    const at = queue.pop() as string;
    if (into.has(at)) continue;
    into.add(at);
    for (const e of next.get(at) ?? []) queue.push(e[end]);
  }
  return into;
}

// buildTrace turns the graph into boxes in columns: Requirement, Test,
// Execution, then a Held by column per level of nesting. A holder sits one
// column right of the deepest execution under it, since runs live on the
// leaf execution. An uncovered requirement gets a "No test" placeholder and a
// Test in no execution a "Not run" one, both dashed.
export function buildTrace(g: TraceGraph): Trace {
  const edges: TraceLine[] = g.edges.map((e) => ({ ...e, id: `${e.source}>${e.target}` }));
  const outgoing = new Set(edges.map((e) => e.source));
  const boxes: Omit<TraceBox, "x" | "y" | "column">[] = [];
  for (const n of g.nodes) {
    const kind = n.kind as TraceKind;
    if (kind === "requirement") {
      const cov = COVERAGE[n.status] ?? { word: n.status, status: "" };
      boxes.push({ id: n.id, kind, key: n.key, summary: n.summary, label: n.key, word: cov.word, status: cov.status, dashed: n.status === "UNCOVERED", combo: n.epic ? `epic:${n.epic}` : undefined });
      if (!outgoing.has(n.id)) {
        const gap = `gap:notest:${n.key}`;
        boxes.push({ id: gap, kind: "gap", key: "", summary: "", label: "No test", word: "", dashed: true });
        edges.push({ id: `${n.id}>${gap}`, source: n.id, target: gap, kind: "gap", status: "" });
      }
    } else if (kind === "test") {
      const word = n.status ? (RUN_KINDS.find((k) => k.kind === runKind(n.status))?.label ?? n.status) : "Not run";
      boxes.push({ id: n.id, kind, key: n.key, summary: n.summary, label: n.key, word, status: n.status || undefined, dashed: !n.status });
      if (!outgoing.has(n.id)) {
        const gap = `gap:notrun:${n.key}`;
        boxes.push({ id: gap, kind: "gap", key: "", summary: "", label: "Not run", word: "", dashed: true });
        edges.push({ id: `${n.id}>${gap}`, source: n.id, target: gap, kind: "gap", status: "" });
      }
    } else {
      boxes.push({ id: n.id, kind, key: n.key, summary: n.summary, label: n.key, word: "", dashed: false });
    }
  }

  const { into } = links(edges);
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const column = new Map<string, number>();
  const busy = new Set<string>();
  const columnOf = (b: (typeof boxes)[number]): number => {
    const known = column.get(b.id);
    if (known !== undefined) return known;
    let c = 0;
    if (b.kind === "test") c = 1;
    else if (b.kind === "gap") c = b.label === "No test" ? 1 : 2;
    else if (b.kind === "execution" || b.kind === "story") {
      // busy stops a loop someone linked by hand in Jira.
      busy.add(b.id);
      const held = (into.get(b.id) ?? []).filter((e) => (e.kind === "holds" || e.kind === "subtask") && !busy.has(e.source));
      const ran = (into.get(b.id) ?? []).some((e) => e.kind === "ran");
      c = Math.max(ran || held.length === 0 ? 2 : 0, ...held.map((e) => columnOf(byId.get(e.source) ?? b) + 1));
      busy.delete(b.id);
    }
    column.set(b.id, c);
    return c;
  };
  for (const b of boxes) columnOf(b);

  // An execution or story says how many runs sit under it and how many failed.
  const heldInto = new Map([...into].map(([k, v]) => [k, v.filter((e) => e.kind === "holds" || e.kind === "subtask")]));
  for (const b of boxes) {
    if (b.kind !== "execution" && b.kind !== "story") continue;
    const under = walk(b.id, heldInto, "source");
    const runs = [...under].flatMap((id) => (into.get(id) ?? []).filter((e) => e.kind === "ran"));
    const failed = runs.filter((e) => runKind(e.status) === "fail").length;
    b.word = plural(runs.length, "run") + (failed ? `, ${failed} failed` : "");
  }

  const order = [...boxes].sort((a, b) => {
    const ca = column.get(a.id) ?? 0;
    const cb = column.get(b.id) ?? 0;
    if (ca !== cb) return ca - cb;
    // The requirement column runs in epic order; requirements with no epic last.
    if (ca === 0) return Number(!a.combo) - Number(!b.combo) || byKey(a.combo ?? "", b.combo ?? "") || byKey(a.key, b.key);
    return byKey(a.key || a.id, b.key || b.id);
  });
  const placed = placeColumns(
    order.map((b) => ({ id: b.id, column: column.get(b.id) ?? 0, group: b.combo })),
    edges,
    { columnGap: COLUMN_GAP, rowGap: ROW_GAP },
  );
  const nodes = order.map((b) => ({ ...b, column: column.get(b.id) ?? 0, ...(placed.get(b.id) ?? { x: 0, y: 0 }) }));
  const deepest = Math.max(3, ...nodes.map((n) => n.column));
  const columns = Array.from({ length: deepest + 1 }, (_, i) => COLUMN_NAMES[i] ?? "Held by");
  const combos = [...new Set(nodes.flatMap((n) => (n.combo ? [n.combo] : [])))].map((id) => ({ id, label: id.slice("epic:".length), tone: "baseline" as const }));
  return { nodes, edges, combos, columns };
}

// chainOf is a node with everything upstream and downstream of it: what its
// requirement-to-holder paths pass through. A sibling sharing only a box is
// not in it.
export function chainOf(t: Trace, id: string): Set<string> {
  const { into, from } = links(t.edges);
  return new Set([...walk(id, into, "source"), ...walk(id, from, "target")]);
}

// gapsOnly is what the Gaps only filter keeps: the chain of every placeholder
// and the path of every failed run, from its requirements to its holders.
export function gapsOnly(t: Trace): Set<string> {
  const { into, from } = links(t.edges);
  const keep = new Set<string>();
  for (const n of t.nodes) if (n.kind === "gap") walk(n.id, into, "source", keep);
  for (const e of t.edges) {
    if (e.kind !== "ran" || runKind(e.status) !== "fail") continue;
    walk(e.source, into, "source", keep);
    walk(e.target, from, "target", keep);
  }
  return keep;
}

// focusOn redraws only one node's chain, laid out on its own, so one
// requirement's neighbourhood can be read in a profile too large to draw.
export function focusOn(g: TraceGraph, id: string): Trace {
  const keep = chainOf(buildTrace(g), id);
  return buildTrace({
    nodes: g.nodes.filter((n) => keep.has(n.id)),
    edges: g.edges.filter((e) => keep.has(e.source) && keep.has(e.target)),
  });
}
