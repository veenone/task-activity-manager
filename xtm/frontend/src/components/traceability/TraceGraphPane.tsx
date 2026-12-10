import { lazy, Suspense, useMemo } from "react";
import type { CanvasEdge, CanvasNode } from "@agile-suite/core";
import { COLUMN_GAP, NODE_WIDTH, type Trace } from "./traceModel";

// G6 loads with the view, not with the app.
const G6Canvas = lazy(() => import("@agile-suite/core/src/g6/G6Canvas"));

// MAX_DRAWN is the most boxes the canvas draws before it asks for a filter.
// Measured on the demo profile (#711); the spec's Scaling section has the
// numbers behind it.
export const MAX_DRAWN = 300;

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// TraceGraphPane draws the shown part of the trace on G6 at the places the
// model gave it, with the column names as text above each column. Boxes off
// the selected chain fade; a filter hides boxes without moving the rest.
export function TraceGraphPane({
  trace,
  shown,
  chain,
  selected,
  onSelect,
}: {
  trace: Trace;
  shown: Set<string>;
  chain: Set<string> | null;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const nodes = useMemo<CanvasNode[]>(() => {
    const boxes = trace.nodes.filter((n) => shown.has(n.id));
    const top = Math.min(0, ...boxes.map((b) => b.y)) - 64;
    return [
      ...trace.columns.map((title, i) => ({ id: `col:${i}`, label: title, tick: true, x: i * COLUMN_GAP, y: top, width: NODE_WIDTH })),
      ...boxes.map((b) => ({
        id: b.id,
        label: b.word ? `${b.label} · ${b.word}` : b.label,
        sub: b.summary ? clip(b.summary, 48) : undefined,
        status: b.status,
        dashed: b.dashed,
        combo: b.combo,
        x: b.x,
        y: b.y,
        width: NODE_WIDTH,
        faded: !!chain && !chain.has(b.id),
      })),
    ];
  }, [trace, shown, chain]);
  const edges = useMemo<CanvasEdge[]>(
    () =>
      trace.edges
        .filter((e) => shown.has(e.source) && shown.has(e.target))
        .map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          // An execution held by another is the solid parent line; a sub-task
          // execution's story is dashed, so the two kinds of parent differ.
          type: e.kind === "holds" ? "parent" : "",
          directed: true,
          dashed: e.kind === "subtask" || e.kind === "gap",
          status: e.kind === "ran" ? e.status : undefined,
          faded: !!chain && !(chain.has(e.source) && chain.has(e.target)),
        })),
    [trace, shown, chain],
  );
  const combos = useMemo(() => trace.combos.filter((c) => nodes.some((n) => n.combo === c.id)), [trace, nodes]);
  const drawn = nodes.length - trace.columns.length;
  if (drawn > MAX_DRAWN) {
    return (
      <div className="trace-limit" role="note">
        <p>{`This view draws up to ${MAX_DRAWN} boxes and these filters match ${drawn}.`}</p>
        <p className="muted">Pick requirements, plans, executions or parents above, turn on Gaps only, or choose an item in the list and Focus on this.</p>
      </div>
    );
  }
  return (
    <Suspense fallback={<p className="muted">Loading the graph…</p>}>
      <G6Canvas
        nodes={nodes}
        edges={edges}
        combos={combos}
        focus={selected}
        layout={null}
        minimap={false}
        fit="top"
        onSelect={(id) => {
          if (!id.startsWith("col:")) onSelect(id);
        }}
        label="Traceability graph: requirements, tests, executions and what holds them"
      />
    </Suspense>
  );
}
