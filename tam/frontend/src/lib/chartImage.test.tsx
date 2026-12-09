import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { render } from "@testing-library/react";
import { Chart, PNG } from "@agile-suite/core/src/g2/fakeG2";
import type { ReportDay, ReportSeries, VelocityRow } from "../api";
import { BurndownChart } from "../components/charts/BurndownChart";
import { OutcomeChart } from "../components/charts/OutcomeChart";
import { VelocityChart } from "../components/charts/VelocityChart";
import { chartImages } from "./chartImage";
import { chartAltLine, chartUndrawableLine } from "./reportText";

const DAYS: ReportDay[] = [
  { date: "2026-09-01", scope: 34, completed: 0, remaining: 34, ideal: 34 },
  { date: "2026-09-02", scope: 34, completed: 4, remaining: 30, ideal: 17 },
];
const SERIES: ReportSeries = {
  sprintId: 11, sprintName: "Sprint 11", unit: "points", unitReason: "",
  committed: 34, added: 5, removed: 2, completed: 29, carriedOver: 10, days: DAYS, truncated: [], issues: [],
};
function velocity(sprintId: number, unit: string): VelocityRow {
  return { sprintId, sprintName: `Sprint ${sprintId}`, unit, unitReason: "", committed: 10, completed: 8, truncated: false };
}

function frame(charts: ReactNode): HTMLElement {
  return render(<div>{charts}</div>).container;
}

beforeEach(() => {
  Chart.made.length = 0;
});

describe("chartImages", () => {
  it("files each chart's picture under its section and describes it by the chart's own caption", async () => {
    const images = await chartImages(frame(<>
      <BurndownChart days={DAYS} unit="points" exported="burndown" />
      <OutcomeChart series={SERIES} />
    </>));
    expect(images).toEqual({
      burndown: [{ name: "chart-1.png", alt: chartAltLine("Burndown"), data: PNG }],
      outcome: [{ name: "chart-2.png", alt: chartAltLine("Sprint outcome"), data: PNG }],
    });
  });

  it("gives a section every panel it drew", async () => {
    const images = await chartImages(frame(<VelocityChart rows={[velocity(10, "points"), velocity(11, "cards")]} />));
    expect(images.velocity?.map((i) => i.alt)).toEqual([chartAltLine("Velocity in points"), chartAltLine("Velocity in cards")]);
  });

  it("has no picture for a chart with nothing to draw", async () => {
    expect(await chartImages(frame(<BurndownChart days={[]} unit="points" exported="burndown" />))).toEqual({});
  });

  it("has no picture at all before the report is on screen", async () => {
    expect(await chartImages(null)).toEqual({});
  });

  it("refuses the export, naming the chart, when one will not turn into a picture", async () => {
    const root = frame(<BurndownChart days={DAYS} unit="points" exported="burndown" />);
    const blank = vi.spyOn(Chart.prototype, "getContext").mockReturnValue({ canvas: null } as never);
    await expect(chartImages(root)).rejects.toThrow(chartUndrawableLine("Burndown"));
    blank.mockRestore();
  });
});
