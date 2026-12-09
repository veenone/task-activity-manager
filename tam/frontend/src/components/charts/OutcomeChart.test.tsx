import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReportSeries } from "../../api";
import { OutcomeChart } from "./OutcomeChart";
import { drawn, marks, resetCharts } from "./drawnSpec";

function series(over: Partial<ReportSeries> = {}): ReportSeries {
  return {
    sprintId: 11, sprintName: "Sprint 11", unit: "points", unitReason: "",
    committed: 34, added: 5, removed: 2, completed: 29, carriedOver: 10, days: [], truncated: [], issues: [],
    ...over,
  };
}

// bars is each bar G2 was handed with the amount written at its end.
function bars(): string[] {
  const [interval] = marks("interval");
  const text = interval.labels?.[0].text ?? (() => "");
  return (interval.data as { label: string }[]).map((d) => `${d.label}: ${text(d)}`);
}

beforeEach(resetCharts);

describe("OutcomeChart", () => {
  it("hands G2 five horizontal bars with each amount stated at the bar's end", () => {
    render(<OutcomeChart series={series()} />);
    expect(bars()).toEqual([
      "Committed: 34 points", "Added: 5 points", "Removed: 2 points", "Completed: 29 points", "Carried over: 10 points",
    ]);
    expect(drawn().coordinate).toEqual({ transform: [{ type: "transpose" }] });
    const rows = within(screen.getByRole("table", { name: /outcome/i })).getAllByRole("row");
    expect(rows).toHaveLength(6);
    expect(rows[1]).toHaveTextContent("Committed");
    expect(rows[1]).toHaveTextContent("34 points");
    expect(rows[5]).toHaveTextContent("Carried over");
  });

  it("calls the last bar Remaining while the sprint is still running", () => {
    render(<OutcomeChart series={series()} live />);
    expect(screen.getByRole("table")).toHaveTextContent("Remaining");
    expect(screen.getByRole("table")).not.toHaveTextContent("Carried over");
    expect(bars()[4]).toBe("Remaining: 10 points");
  });

  it("draws zero-sized bars for a sprint with nothing in it rather than failing to scale", () => {
    const empty = series({ committed: 0, added: 0, removed: 0, completed: 0, carriedOver: 0 });
    render(<OutcomeChart series={empty} />);
    expect(bars()).toHaveLength(5);
    expect(drawn().scale.y.domain).toEqual([0, 1]);
    expect(screen.getByRole("img", { name: "Sprint outcome" })).toBeInTheDocument();
  });

  it("reads a bar on focus and on hover", async () => {
    const user = userEvent.setup();
    const { container } = render(<OutcomeChart series={series({ unit: "cards" })} />);
    await user.tab();
    expect(screen.getByRole("status")).toHaveTextContent("Committed: 34 cards.");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("status")).toHaveTextContent("Added: 5 cards.");
    await user.hover(container.querySelectorAll(".chart-hit")[3]);
    expect(screen.getByRole("status")).toHaveTextContent("Completed: 29 cards.");
  });
});
