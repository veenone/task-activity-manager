import { useMemo } from "react";
import type { ReportSeries } from "../../api";
import ChartCanvas, { type ChartPoint, type ChartSpec } from "@agile-suite/core/src/g2/ChartCanvas";
import type { G2Spec } from "@agile-suite/core/src/g2/engine";
import { band, niceTicks } from "@agile-suite/core";
import { reportFigures, type ReportFigure } from "../../lib/reportFigures";
import { amount, outcomeLine } from "../../lib/reportText";
import { outcomeTable } from "../../lib/reportTables";
import { ChartFrame } from "./frame";
import { baseAxis, inset, text, valueScale } from "@agile-suite/core/src/g2/style";
import { BAR_PADDING, LABEL_OFFSET, OUTCOME_MARGIN, OUTCOME_ROW, TICKS } from "./geometry";

// OutcomeChart is the five review figures as horizontal bars, each with
// its amount written at the bar's end. It draws the same list the metric
// tiles print, from reportFigures, so the two never name a figure two
// ways. Committed is a floor and removed sees only what came back; the
// caveat line the view prints under the charts says so.

const TITLE = "Sprint outcome";

export function OutcomeChart({ series, live = false, busy }: { series: ReportSeries; live?: boolean; busy?: boolean }) {
  const table = outcomeTable(series, live);
  return (
    <ChartFrame title={TITLE} exported="outcome" table={table} busy={busy}>
      {(width, titleId) => <Bars series={series} live={live} width={width} titleId={titleId} />}
    </ChartFrame>
  );
}

function Bars({ series, live, width, titleId }: { series: ReportSeries; live: boolean; width: number; titleId: string }) {
  const { spec, hits, height } = useMemo(() => outcome(series, live, width), [series, live, width]);
  return <ChartCanvas spec={spec} width={width} height={height} labelledBy={titleId} points={hits} />;
}

// outcome is what G2 draws, how tall, and where each figure's hit target
// goes: across the plot on its row. The bars are an interval on a transposed
// band scale, so a row is a band and its length is the value.
function outcome(series: ReportSeries, live: boolean, width: number): { spec: ChartSpec; hits: ChartPoint[]; height: number } {
  const figures = reportFigures(series, live);
  const height = OUTCOME_MARGIN.top + figures.length * OUTCOME_ROW + OUTCOME_MARGIN.bottom;
  const plotRight = width - OUTCOME_MARGIN.right;
  const ticks = niceTicks(Math.max(0, ...figures.map((f) => f.value)), TICKS);
  const rows = band(figures.length, figures.length * OUTCOME_ROW, BAR_PADDING);

  const spec: ChartSpec = (token) =>
    ({
      type: "view",
      ...inset(OUTCOME_MARGIN),
      coordinate: { transform: [{ type: "transpose" }] },
      scale: { x: { type: "band", padding: BAR_PADDING }, y: valueScale(ticks) },
      axis: { x: baseAxis(token, { labelFill: token("--text") }), y: false },
      legend: false,
      children: [
        {
          type: "interval",
          data: figures,
          encode: { x: "label", y: "value" },
          style: { fill: (f: ReportFigure) => token(`--chart-${f.key}`), fillOpacity: 1 },
          labels: [
            {
              text: (f: ReportFigure) => amount(f.value, series.unit),
              position: "right",
              dx: LABEL_OFFSET,
              textAlign: "start",
              ...text(token, "--text"),
            },
          ],
        },
      ],
    }) as G2Spec;

  const hits = figures.map((f, i) => ({
    label: outcomeLine(f.label, f.value, series.unit),
    x: OUTCOME_MARGIN.left,
    y: OUTCOME_MARGIN.top + rows.x(i),
    width: plotRight - OUTCOME_MARGIN.left,
    height: rows.width,
  }));
  return { spec, hits, height };
}
