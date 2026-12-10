import { useMemo } from "react";
import type { VelocityRow } from "../../api";
import ChartCanvas, { type ChartPoint, type ChartSpec } from "@agile-suite/core/src/g2/ChartCanvas";
import type { G2Spec } from "@agile-suite/core/src/g2/engine";
import { band, niceTicks } from "@agile-suite/core";
import { points } from "../../lib/format";
import { mixedUnitsLine, singleSprintLine, velocityLine } from "../../lib/reportText";
import { velocityTable } from "../../lib/reportTables";
import { ChartFrame } from "./frame";
import { baseAxis, inset, text, valueAxis, valueScale } from "@agile-suite/core/src/g2/style";
import { BAR_HEIGHT, BAR_PADDING, LABEL_OFFSET, MARGIN, TICKS } from "./geometry";

// VelocityChart draws the velocity rows as a committed and a completed bar
// per sprint, in the order the table beside it prints them, oldest first,
// and over the same rows: nothing here re-sorts or trims them, so the two
// can never disagree.
//
// A row's unit is its own. When the rows do not all share one, each unit
// gets a small chart of its own rather than one axis that would read a
// card as a point, and a sentence says so.

const LEGEND = [
  { label: "Committed", swatch: "committed" },
  { label: "Completed", swatch: "completed" },
];

// tabled says the same rows are in a visible table beside the chart. The
// Reports view draws both, and a hidden table there would read the six
// figures to a screen reader twice.
export function VelocityChart({ rows, busy, tabled }: { rows: VelocityRow[]; busy?: boolean; tabled?: boolean }) {
  // Nothing to draw and nothing to say: the table's own sentence covers an
  // empty board.
  if (rows.length === 0) return null;
  const units = [...new Set(rows.map((r) => r.unit))];
  if (units.length === 1) {
    return <Panel rows={rows} title="Velocity" note={rows.length === 1 ? singleSprintLine() : undefined} busy={busy} tabled={tabled} />;
  }
  return (
    <div className="chart-multiples">
      {units.map((unit) => (
        <Panel key={unit} rows={rows.filter((r) => r.unit === unit)} title={`Velocity in ${unit}`} busy={busy} tabled={tabled} />
      ))}
      <p className="muted small chart-note">{mixedUnitsLine()}</p>
    </div>
  );
}

function Panel({ rows, title, note, busy, tabled }: { rows: VelocityRow[]; title: string; note?: string; busy?: boolean; tabled?: boolean }) {
  const table = velocityTable(rows, title);
  return (
    <ChartFrame title={title} exported="velocity" legend={LEGEND} table={tabled ? undefined : table} note={note} busy={busy}>
      {(width, titleId) => <Bars rows={rows} width={width} titleId={titleId} />}
    </ChartFrame>
  );
}

function Bars({ rows, width, titleId }: { rows: VelocityRow[]; width: number; titleId: string }) {
  const { spec, hits } = useMemo(() => velocity(rows, width), [rows, width]);
  return <ChartCanvas spec={spec} width={width} height={BAR_HEIGHT} labelledBy={titleId} points={hits} />;
}

// Bar is one bar: the sprint it belongs to, by id so two sprints sharing a
// name stay two groups, and which of the pair it is.
type Bar = { sprint: string; kind: "Committed" | "Completed"; value: number };

// velocity is what G2 draws and where each sprint's hit target goes, over the
// whole band of its pair. G2's band scale with this padding places the bands
// where chartScale's band does.
function velocity(rows: VelocityRow[], width: number): { spec: ChartSpec; hits: ChartPoint[] } {
  const bars: Bar[] = rows.flatMap((r) => [
    { sprint: String(r.sprintId), kind: "Committed" as const, value: r.committed },
    { sprint: String(r.sprintId), kind: "Completed" as const, value: r.completed },
  ]);
  const names = new Map(rows.map((r) => [String(r.sprintId), r.sprintName]));
  const plotRight = width - MARGIN.right;
  const plotBottom = BAR_HEIGHT - MARGIN.bottom;
  const bands = band(rows.length, plotRight - MARGIN.left, BAR_PADDING);
  const ticks = niceTicks(Math.max(0, ...rows.flatMap((r) => [r.committed, r.completed])), TICKS);

  const spec: ChartSpec = (token) =>
    ({
      type: "view",
      ...inset(MARGIN),
      scale: {
        x: { type: "band", padding: BAR_PADDING },
        y: valueScale(ticks),
        color: { domain: ["Committed", "Completed"], range: [token("--chart-committed"), token("--chart-completed")] },
      },
      axis: {
        x: baseAxis(token, { labelFormatter: (id: string) => names.get(id) ?? id }),
        y: valueAxis(token, { labelFormatter: (v: number) => points(v) }),
      },
      legend: false,
      children: [
        {
          type: "interval",
          data: bars,
          encode: { x: "sprint", y: "value", color: "kind" },
          transform: [{ type: "dodgeX", padding: 0 }],
          style: { fillOpacity: 1 },
          labels: [
            { text: (d: Bar) => points(d.value), position: "top", dy: -LABEL_OFFSET, textBaseline: "bottom", ...text(token, "--text") },
          ],
        },
      ],
    }) as G2Spec;

  const hits = rows.map((r, i) => ({
    label: velocityLine(r),
    x: MARGIN.left + bands.x(i),
    y: MARGIN.top,
    width: bands.width,
    height: plotBottom - MARGIN.top,
  }));
  return { spec, hits };
}
