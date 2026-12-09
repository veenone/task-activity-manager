import type { ReportImage } from "../api";
import { chartPicture } from "@agile-suite/core/src/g2/ChartCanvas";
import { chartAltLine, chartUndrawableLine } from "./reportText";

// chartImage turns the charts on screen into the pictures the report's outputs
// carry. Each chart is drawn by G2 through core's ChartCanvas, which draws it
// again off screen in the light palette for its picture (#703): a user reading
// TAM in dark mode must not publish a dark chart onto a white Confluence page.
// This module only finds the charts, names their pictures and files each under
// the section of the document it belongs to.

// ChartKey is the section of the document a picture belongs to. The three
// charts declare their own through data-chart, so a picture is placed by the
// chart that drew it rather than by matching a caption.
export type ChartKey = "outcome" | "burndown" | "burndownTime" | "velocity";

// ChartImages is every picture collected, by the section it belongs to. A
// section can own several: the velocity chart splits into one panel per unit
// when a board changed how it estimates.
export type ChartImages = Partial<Record<ChartKey, ReportImage[]>>;

// chartImages is every chart drawn inside root as a PNG. A chart with nothing
// to draw renders its sentence and no chart, which is how a report with no
// days carries no picture and no empty frame. A chart that will not turn into
// a picture refuses the export, named, rather than leaving a section bare.
export async function chartImages(root: HTMLElement | null): Promise<ChartImages> {
  const out: ChartImages = {};
  if (!root) return out;
  let n = 0;
  for (const figure of root.querySelectorAll<HTMLElement>("[data-chart]")) {
    const picture = chartPicture(figure);
    if (!picture) continue;
    const title = figure.querySelector(".chart-title")?.textContent?.trim() ?? "";
    const data = await picture.catch(() => "");
    if (!data) throw new Error(chartUndrawableLine(title));
    const key = figure.dataset.chart as ChartKey;
    const image: ReportImage = { name: `chart-${++n}.png`, alt: chartAltLine(title), data };
    out[key] = [...(out[key] ?? []), image];
  }
  return out;
}
