import { useMemo } from "react";
import ChartCanvas, { type ChartPoint, type ChartSpec } from "@agile-suite/core/src/g2/ChartCanvas";
import type { G2Spec } from "@agile-suite/core/src/g2/engine";
import { baseAxis, inset, text, valueScale } from "@agile-suite/core/src/g2/style";
import { band, niceTicks } from "@agile-suite/core";
import type { Bucket } from "../../api";
import { BAR_MARGIN, BAR_PADDING, BAR_ROW, LABEL_OFFSET, TICKS, barColour, shortName } from "./geometry";

// BucketBars draws a dashboard breakdown as horizontal bars, one row per
// bucket with its count written at the bar's end, the way TAM's sprint
// outcome chart draws its figures. Each row has a hit target over the plot
// that reads the bucket out on hover and focus.

interface Props {
  buckets: Bucket[];
  width: number;
  titleId: string;
  // noun follows each count in the sentence a bar reads out.
  noun: string;
  // outcomes colours each bar by the run result or coverage it names.
  outcomes?: boolean;
}

export function BucketBars({ buckets, width, titleId, noun, outcomes = false }: Props) {
  const { spec, hits, height } = useMemo(
    () => bars(buckets, width, noun, outcomes),
    [buckets, width, noun, outcomes],
  );
  return <ChartCanvas spec={spec} width={width} height={height} labelledBy={titleId} points={hits} />;
}

// bars is what G2 draws, how tall, and where each row's hit target goes. The
// bars are an interval on a transposed band scale, so a row is a band and its
// length is the count.
function bars(buckets: Bucket[], width: number, noun: string, outcomes: boolean) {
  const height = BAR_MARGIN.top + buckets.length * BAR_ROW + BAR_MARGIN.bottom;
  const plotRight = width - BAR_MARGIN.right;
  const ticks = niceTicks(Math.max(0, ...buckets.map((b) => b.count)), TICKS);
  const rows = band(buckets.length, buckets.length * BAR_ROW, BAR_PADDING);

  const spec: ChartSpec = (token) =>
    ({
      type: "view",
      // G2 adds a 16px margin of its own, which would shift the bars off the
      // hit targets placed in BAR_MARGIN's pixels.
      margin: 0,
      ...inset(BAR_MARGIN),
      coordinate: { transform: [{ type: "transpose" }] },
      scale: { x: { type: "band", padding: BAR_PADDING }, y: valueScale(ticks) },
      axis: { x: baseAxis(token, { labelFill: token("--text"), labelFormatter: shortName }), y: false },
      legend: false,
      children: [
        {
          type: "interval",
          data: buckets,
          encode: { x: "label", y: "count" },
          style: { fill: (b: Bucket) => token(barColour(b.label, outcomes)), fillOpacity: 1 },
          labels: [
            {
              text: (b: Bucket) => b.count.toLocaleString(),
              position: "right",
              dx: LABEL_OFFSET,
              textAlign: "start",
              ...text(token, "--text"),
            },
          ],
        },
      ],
    }) as G2Spec;

  const hits: ChartPoint[] = buckets.map((b, i) => ({
    label: `${b.label}: ${b.count.toLocaleString()} ${noun}.`,
    x: BAR_MARGIN.left,
    y: BAR_MARGIN.top + rows.x(i),
    width: plotRight - BAR_MARGIN.left,
    height: rows.width,
  }));
  return { spec, hits, height };
}
