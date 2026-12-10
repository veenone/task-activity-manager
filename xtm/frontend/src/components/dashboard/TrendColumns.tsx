import { useMemo } from "react";
import ChartCanvas, { type ChartPoint, type ChartSpec } from "@agile-suite/core/src/g2/ChartCanvas";
import type { G2Spec } from "@agile-suite/core/src/g2/engine";
import { baseAxis, inset, text, valueScale } from "@agile-suite/core/src/g2/style";
import { band, niceTicks } from "@agile-suite/core";
import type { Bucket } from "../../api";
import { BAR_PADDING, LABEL_OFFSET, TICKS, TREND_HEIGHT, TREND_MARGIN } from "./geometry";

// TrendColumns draws the tests updated per month as columns, each with its
// count over it, the way TAM's velocity chart draws a sprint. A bucket's
// label is the month as 2026-03; the axis writes it as 26-03 to fit.

export function TrendColumns({ buckets, width, titleId }: { buckets: Bucket[]; width: number; titleId: string }) {
  const { spec, hits } = useMemo(() => columns(buckets, width), [buckets, width]);
  return <ChartCanvas spec={spec} width={width} height={TREND_HEIGHT} labelledBy={titleId} points={hits} />;
}

function columns(buckets: Bucket[], width: number): { spec: ChartSpec; hits: ChartPoint[] } {
  const plotRight = width - TREND_MARGIN.right;
  const plotBottom = TREND_HEIGHT - TREND_MARGIN.bottom;
  const bands = band(buckets.length, plotRight - TREND_MARGIN.left, BAR_PADDING);
  const ticks = niceTicks(Math.max(0, ...buckets.map((b) => b.count)), TICKS);

  const spec: ChartSpec = (token) =>
    ({
      type: "view",
      margin: 0,
      ...inset(TREND_MARGIN),
      scale: { x: { type: "band", padding: BAR_PADDING }, y: valueScale(ticks) },
      axis: { x: baseAxis(token, { labelFormatter: (m: string) => m.slice(2) }), y: false },
      legend: false,
      children: [
        {
          type: "interval",
          data: buckets,
          encode: { x: "label", y: "count" },
          style: { fill: token("--chart-remaining"), fillOpacity: 1 },
          labels: [
            {
              text: (b: Bucket) => b.count.toLocaleString(),
              position: "top",
              dy: -LABEL_OFFSET,
              textBaseline: "bottom",
              ...text(token, "--text"),
            },
          ],
        },
      ],
    }) as G2Spec;

  const hits = buckets.map((b, i) => ({
    label: `${b.label}: ${b.count.toLocaleString()} tests updated.`,
    x: TREND_MARGIN.left + bands.x(i),
    y: TREND_MARGIN.top,
    width: bands.width,
    height: plotBottom - TREND_MARGIN.top,
  }));
  return { spec, hits };
}
