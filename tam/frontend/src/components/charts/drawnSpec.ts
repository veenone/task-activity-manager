// drawnSpec reads back what a report chart handed G2 under test, from the
// recorder test/setup.ts puts in G2's place. The chart suites assert on it,
// because jsdom has no canvas to look at.
import { Chart } from "@agile-suite/core/src/g2/fakeG2";

export interface Mark {
  type: string;
  data?: unknown[];
  encode?: Record<string, unknown>;
  labels?: { text: (d: unknown) => string }[];
  style?: Record<string, unknown>;
}

// The spec is G2's own loose shape; the suites read the parts they assert on.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Spec = any;

export function resetCharts() {
  Chart.made.length = 0;
}

// drawn is the spec of the chart drawn last.
export function drawn(): Spec {
  const chart = Chart.made[Chart.made.length - 1];
  if (!chart) throw new Error("no chart was drawn");
  return chart.spec;
}

// marks is every mark of one type across the charts drawn, in drawing order.
export function marks(type: string): Mark[] {
  return Chart.made.flatMap((c) => ((c.spec.children ?? []) as Mark[]).filter((m) => m.type === type));
}
