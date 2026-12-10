import { useMemo } from "react";
import type { ReportDay } from "../../api";
import ChartCanvas, { type ChartPoint, type ChartSpec } from "@agile-suite/core/src/g2/ChartCanvas";
import type { G2Spec } from "@agile-suite/core/src/g2/engine";
import { dayIndex, labelEvery, linear, niceTicks, spread } from "@agile-suite/core";
import { calendarDay, points } from "../../lib/format";
import { amount, dayLine, emptyDaysLine } from "../../lib/reportText";
import { burndownTable } from "../../lib/reportTables";
import type { ChartKey } from "../../lib/chartImage";
import { ChartFrame } from "./frame";
import { baseAxis, inset, text, valueAxis, valueScale } from "@agile-suite/core/src/g2/style";
import {
  GUIDE_DASH, HIT_RADIUS, LABEL_OFFSET, LINE_HEIGHT, LINE_WIDTH, MARGIN, POINT_RADIUS, TICKS, VALUE_GAP,
} from "./geometry";

// BurndownChart draws the day by day line behind the sprint's totals: the
// work remaining, the guide it was meant to follow, and the scope it was
// measured against. The days are the backend's own, which stop at today
// for a running sprint, so nothing after now is drawn.
//
// A single-day sprint has nothing to join, so it draws its points and no
// line. The values at the end of each line are written beside it, so the
// picture states its numbers and colour is never the only thing that
// tells the lines apart.

const LEGEND = [
  { label: "Remaining", swatch: "remaining" },
  { label: "Ideal", swatch: "ideal" },
  { label: "Scope", swatch: "scope" },
];

// title names the chart and its table. The hours line is drawn by a second
// instance of this chart rather than by a second unit on the first: a team
// estimating in both reads two different quantities, and one axis cannot
// carry them. Only the estimates chart is exported as a picture, so the
// published report keeps the one burndown it has always carried.
export function BurndownChart({ days, unit, title = "Burndown", exported, busy }: {
  days: ReportDay[];
  unit: string;
  title?: string;
  exported?: ChartKey;
  busy?: boolean;
}) {
  const table = burndownTable(days, title);
  return (
    <ChartFrame
      title={title}
      exported={exported}
      legend={LEGEND}
      table={table}
      empty={days.length === 0 ? emptyDaysLine() : undefined}
      busy={busy}
    >
      {(width, titleId) => <Lines days={days} unit={unit} width={width} titleId={titleId} />}
    </ChartFrame>
  );
}

function Lines({ days, unit, width, titleId }: { days: ReportDay[]; unit: string; width: number; titleId: string }) {
  const { spec, hits } = useMemo(() => burndown(days, unit, width), [days, unit, width]);
  return <ChartCanvas spec={spec} width={width} height={LINE_HEIGHT} labelledBy={titleId} points={hits} />;
}

// Day is a day with its place on the x axis: its calendar distance from the
// first day, so a missing day leaves a gap rather than closing it up.
type Day = ReportDay & { at: number };
// End is a value written past the end of a line, moved by dy off its line's
// end when the two end labels would overlap.
type End = { at: number; value: number; text: string; dy: number; fill: string };

// burndown is what G2 draws and where each day's hit target goes. The hit
// targets are placed with the same domains and margins G2 is handed, so they
// land on the points it draws.
function burndown(days: ReportDay[], unit: string, width: number): { spec: ChartSpec; hits: ChartPoint[] } {
  const idx = dayIndex(days);
  const rows: Day[] = days.map((d, i) => ({ ...d, at: idx[i] }));
  const end = idx[idx.length - 1];
  const domain = [0, Math.max(end, 1)];
  const plotRight = width - MARGIN.right;
  const plotBottom = LINE_HEIGHT - MARGIN.bottom;
  const x = linear(domain as [number, number], [MARGIN.left, plotRight]);
  const most = Math.max(0, ...days.flatMap((d) => [d.scope, d.remaining, d.ideal]));
  const ticks = niceTicks(most, TICKS);
  const y = linear([0, Math.max(ticks[ticks.length - 1], 1)], [plotBottom, MARGIN.top]);
  const every = labelEvery(days.length, plotRight - MARGIN.left);
  const last = days[days.length - 1];

  // The two end labels, pushed apart when the lines end near each other.
  const [remainingY, scopeY] = spread([y(last.remaining), y(last.scope)], VALUE_GAP);
  const ends: End[] = [
    { at: end, value: last.remaining, text: amount(last.remaining, unit), dy: remainingY - y(last.remaining), fill: "--chart-remaining" },
    { at: end, value: last.scope, text: amount(last.scope, unit), dy: scopeY - y(last.scope), fill: "--chart-scope" },
  ];

  const spec: ChartSpec = (token) => {
    const line = (field: string, stroke: string, style: Record<string, unknown> = {}, shape = "line") => ({
      type: "line",
      data: rows,
      encode: { x: "at", y: field, shape },
      style: { stroke: token(stroke), lineWidth: LINE_WIDTH.guide, lineJoin: "round", lineCap: "round", ...style },
    });
    return ({
      type: "view",
      ...inset(MARGIN),
      scale: {
        x: { type: "linear", domain, nice: false, tickMethod: () => idx.filter((_, i) => i % every === 0) },
        y: valueScale(ticks),
      },
      axis: {
        x: baseAxis(token, { labelFormatter: (at: number) => calendarDay(rows.find((d) => d.at === at)?.date ?? "") }),
        y: valueAxis(token, { labelFormatter: (v: number) => points(v) }),
      },
      legend: false,
      children: [
        ...(rows.length > 1
          ? [
              // Scope is a step: it holds its value until the day it changes.
              line("scope", "--chart-scope", {}, "hv"),
              line("ideal", "--chart-ideal", { lineDash: GUIDE_DASH }),
              line("remaining", "--chart-remaining", { lineWidth: LINE_WIDTH.remaining }),
            ]
          : []),
        {
          type: "point",
          data: rows,
          encode: { x: "at", y: "remaining", shape: "circle", size: POINT_RADIUS },
          style: {
            stroke: token("--chart-remaining"),
            lineWidth: 2,
            // The last point is filled, so the reader sees where today is.
            fill: (d: Day) => token(d.at === end ? "--chart-remaining" : "--surface"),
            fillOpacity: 1,
          },
        },
        {
          type: "text",
          data: ends,
          encode: { x: "at", y: "value", text: "text" },
          style: {
            ...text(token),
            fill: (d: End) => token(d.fill),
            fontWeight: (d: End) => (d.fill === "--chart-remaining" ? 600 : 400),
            dx: LABEL_OFFSET,
            dy: (d: End) => d.dy,
            textAlign: "start",
            textBaseline: "middle",
          },
        },
      ],
    }) as G2Spec;
  };

  const hits = rows.map((d) => ({
    label: dayLine(d, unit),
    x: x(d.at) - HIT_RADIUS,
    y: y(d.remaining) - HIT_RADIUS,
    width: 2 * HIT_RADIUS,
    height: 2 * HIT_RADIUS,
    round: true,
  }));
  return { spec, hits };
}
