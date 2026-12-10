import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { clearViewState } from "@agile-suite/core";
import { Chart } from "@agile-suite/core/src/g2/fakeG2";
import type { Statistics } from "../api";
import { Dashboard } from "./Dashboard";

// The dashboard's layout and charts (#705): headline figures first, panels
// grouped by the question they answer, every chart drawn through core's G2
// wrapper, and every tile and panel leading to the list behind it.

const h = vi.hoisted(() => ({
  stats: null as Statistics | null,
  calls: [] as string[][],
}));

vi.mock("../api", () => ({
  ListFolders: vi.fn(async () => []),
  ListComponents: vi.fn(async () => []),
  ListStatuses: vi.fn(async () => ["Draft", "Approved"]),
  ExportDashboard: vi.fn(async () => ""),
  errMsg: (e: unknown) => (e instanceof Error ? e.message : String(e)),
}));

vi.mock("../contexts/ProfileContext", () => ({
  useProfile: () => ({ activeId: "p1" }),
}));

vi.mock("./DuplicatesCard", () => ({
  DuplicatesCard: ({ onOpen }: { onOpen: () => void }) => (
    <button onClick={onOpen}>Open Duplicates</button>
  ),
}));

vi.mock("../queries/statistics", () => ({
  useStatistics: (...args: string[]) => {
    h.calls.push(args);
    return { data: h.stats, isFetching: false, error: null, refetch: vi.fn() };
  },
}));

function stats(over: Partial<Statistics> = {}): Statistics {
  return {
    total: 5007, pendingChanges: 3, executedTests: 204,
    testSets: 12, testPlans: 9, testExecutions: 20, testsInSet: 200, testsInPlan: 200,
    byStatus: [{ label: "Approved", count: 1668 }, { label: "Done", count: 1217 }, { label: "Open", count: 484 }],
    byPriority: [{ label: "High", count: 5001 }, { label: "Medium", count: 6 }],
    byLabel: [{ label: "regression", count: 1251 }],
    byFolder: [{ label: "Authentication", count: 1002 }],
    byComponent: [{ label: "Frontend", count: 668 }],
    updatedTrend: [{ label: "2026-10", count: 40 }, { label: "2026-11", count: 52 }],
    byRunStatus: [{ label: "PASS", count: 96 }, { label: "FAIL", count: 49 }],
    byCoverage: [{ label: "FAILED", count: 8 }, { label: "PASSED", count: 4 }, { label: "UNCOVERED", count: 2 }],
    byRequirement: [{ label: "PRD-11: Add to cart", count: 4 }],
    ...over,
  };
}

// n writes a count the way the dashboard does, in the runner's own locale.
const n = (x: number) => x.toLocaleString();

// chartData is what G2 was handed for the chart named title, read from the
// recorder: the canvas is labelled by its caption, in drawing order.
function chartData(title: string): unknown[] {
  const names = screen.getAllByRole("img").map((img) => img.getAttribute("aria-labelledby"));
  const index = names.findIndex((id) => document.getElementById(id ?? "")?.textContent === title);
  if (index < 0) throw new Error(`no chart named ${title}`);
  const live = Chart.made.filter((c) => !c.destroyed);
  const spec = live[index].spec as { children: { data: unknown[] }[] };
  return spec.children[0].data;
}

beforeEach(() => {
  Chart.made.length = 0;
  h.calls.length = 0;
  h.stats = stats();
  clearViewState("p1");
});

describe("Dashboard layout", () => {
  it("leads with the headline figures, then groups panels under Progress, Quality and Coverage", () => {
    render(<Dashboard />);
    const headline = screen.getByRole("list", { name: "Headline figures" });
    expect(within(headline).getAllByRole("button").map((b) => b.textContent)).toEqual([
      `${n(5007)} Tests`,
      `204 of ${n(5007)} Executed (4%)`,
      "4 of 14 Requirements passed",
      "3 Pending changes",
    ]);
    expect(screen.getAllByRole("heading", { level: 3 }).map((x) => x.textContent)).toEqual([
      "Progress", "Quality", "Coverage",
    ]);
    const quality = screen.getByRole("region", { name: "Quality" });
    expect(within(quality).getByRole("img", { name: "By status" })).toBeInTheDocument();
    const coverage = screen.getByRole("region", { name: "Coverage" });
    expect(within(coverage).getByRole("img", { name: "Requirement coverage" })).toBeInTheDocument();
  });

  it("draws every breakdown through the shared G2 chart with the buckets it was given", () => {
    render(<Dashboard />);
    expect(chartData("By status")).toEqual(stats().byStatus);
    expect(chartData("Execution results")).toEqual(stats().byRunStatus);
    expect(chartData("Updated by month")).toEqual(stats().updatedTrend);
    expect(screen.getAllByRole("img")).toHaveLength(9);
    // A hidden table says the same as the marks, for a reader who cannot see them.
    const table = screen.getByRole("table", { name: "By status" });
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent(`Approved${n(1668)}`);
  });

  it("reads a bar on focus and steps to the next with the arrow key", async () => {
    const user = userEvent.setup();
    render(<Dashboard />);
    const chart = screen.getByRole("img", { name: "By status" }).parentElement as HTMLElement;
    const bars = chart.querySelectorAll(".chart-hit");
    act(() => (bars[0] as SVGElement).focus());
    expect(within(chart).getByRole("status")).toHaveTextContent(`Approved: ${n(1668)} tests`);
    await user.keyboard("{ArrowRight}");
    expect(within(chart).getByRole("status")).toHaveTextContent(`Done: ${n(1217)} tests`);
  });

  it("opens the list behind every tile and panel", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<Dashboard onOpen={onOpen} />);
    const headline = screen.getByRole("list", { name: "Headline figures" });
    for (const name of [/Tests$/, /Executed/, /Requirements passed/, /Pending changes/]) {
      await user.click(within(headline).getByRole("button", { name }));
    }
    expect(onOpen.mock.calls.map((c) => c[0])).toEqual(["tests", "plans", "requirements", "pending"]);

    onOpen.mockClear();
    for (const title of ["By folder (top-level)", "By component", "Requirement coverage", "Tests per requirement"]) {
      const panel = screen.getByRole("figure", { name: title });
      await user.click(within(panel).getByRole("button", { name: /^Open/ }));
    }
    await user.click(screen.getByRole("button", { name: "Open Duplicates" }));
    expect(onOpen.mock.calls.map((c) => c[0])).toEqual(["folders", "components", "gaps", "requirements", "duplicates"]);
  });

  it("narrows every panel through the status filter", async () => {
    const user = userEvent.setup();
    render(<Dashboard />);
    await user.selectOptions(await screen.findByTitle("Limit the dashboard to a status"), "Approved");
    expect(h.calls[h.calls.length - 1]).toEqual(["p1", "", "", "Approved"]);
  });
});
