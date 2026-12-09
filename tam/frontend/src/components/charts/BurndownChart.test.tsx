import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReportDay } from "../../api";
import { calendarDay } from "../../lib/format";
import { BurndownChart } from "./BurndownChart";
import { drawn, marks, resetCharts } from "./drawnSpec";

// n days of a sprint that took five points on in its third day: scope steps
// up, remaining follows it, and the guide runs straight down.
function days(n: number): ReportDay[] {
  return Array.from({ length: n }, (_, i) => ({
    date: `2026-09-${String(i + 1).padStart(2, "0")}`,
    scope: 34 + (i >= 2 ? 5 : 0),
    completed: i * 4,
    remaining: 34 + (i >= 2 ? 5 : 0) - i * 4,
    ideal: Math.max(0, 34 - i * 3.4),
  }));
}

beforeEach(resetCharts);

describe("BurndownChart", () => {
  it("hands G2 the days as three lines and the remaining points, and reads the same days back as hidden table rows", () => {
    render(<BurndownChart days={days(5)} unit="points" />);
    const lines = marks("line");
    expect(lines.map((m) => m.encode?.y)).toEqual(["scope", "ideal", "remaining"]);
    expect(lines[0].encode?.shape).toBe("hv");
    expect(marks("point")[0].data).toHaveLength(5);
    expect((marks("point")[0].data as ReportDay[]).map((d) => d.remaining)).toEqual([34, 30, 31, 27, 23]);
    const table = screen.getByRole("table", { name: /Burndown/ });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(6);
    expect(rows[1]).toHaveTextContent(calendarDay("2026-09-01"));
    expect(rows[1]).toHaveTextContent("34");
    expect(rows[5]).toHaveTextContent("23");
  });

  it("writes the last remaining and scope values beside the lines", () => {
    render(<BurndownChart days={days(5)} unit="points" />);
    const [ends] = marks("text");
    expect((ends.data as { text: string }[]).map((d) => d.text)).toEqual(["23 points", "39 points"]);
  });

  it("names the chart for a screen reader from its caption", () => {
    render(<BurndownChart days={days(3)} unit="points" />);
    expect(screen.getByRole("img", { name: "Burndown" })).toBeInTheDocument();
    expect(screen.getByRole("figure", { name: "Burndown" })).toBeInTheDocument();
  });

  it("draws a single-day sprint as points, not lines", () => {
    render(<BurndownChart days={days(1)} unit="cards" />);
    expect(marks("point")[0].data).toHaveLength(1);
    expect(marks("line")).toHaveLength(0);
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(2);
  });

  it("says when there is no day to draw and draws nothing", () => {
    render(<BurndownChart days={[]} unit="points" />);
    expect(screen.getByText("No days to draw yet.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows the day's values on hover", async () => {
    const user = userEvent.setup();
    const { container } = render(<BurndownChart days={days(3)} unit="points" />);
    await user.hover(container.querySelectorAll(".chart-hit")[1]);
    expect(screen.getByRole("status")).toHaveTextContent(
      `${calendarDay("2026-09-02")}: 34 points in scope, 4 completed, 30 remaining`,
    );
    await user.unhover(container.querySelectorAll(".chart-hit")[1]);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("moves the tooltip along the days with Left and Right", async () => {
    const user = userEvent.setup();
    render(<BurndownChart days={days(3)} unit="points" />);
    await user.tab();
    expect(screen.getByRole("status")).toHaveTextContent(`${calendarDay("2026-09-01")}:`);
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("status")).toHaveTextContent(`${calendarDay("2026-09-02")}:`);
    await user.keyboard("{ArrowRight}");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("status")).toHaveTextContent(`${calendarDay("2026-09-03")}:`);
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("status")).toHaveTextContent(`${calendarDay("2026-09-02")}:`);
  });

  it("thins the x labels of a sprint over thirty days and keeps the first one", () => {
    const long = Array.from({ length: 31 }, (_, i) => ({
      ...days(1)[0],
      date: i < 30 ? `2026-09-${String(i + 1).padStart(2, "0")}` : "2026-10-01",
    }));
    render(<BurndownChart days={long} unit="points" />);
    const x = drawn().scale.x;
    const ticks = x.tickMethod() as number[];
    expect(ticks.length).toBeLessThan(31);
    expect(ticks.length).toBeGreaterThan(2);
    expect(drawn().axis.x.labelFormatter(ticks[0])).toBe(calendarDay("2026-09-01"));
  });
});
