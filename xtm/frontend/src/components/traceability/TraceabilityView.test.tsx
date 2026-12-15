import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { clearViewState } from "@agile-suite/core";
import type { TraceGraph } from "../../api";
import { TraceabilityView } from "./TraceabilityView";

const h = vi.hoisted(() => ({
  statsError: null as Error | null,
  graphError: null as Error | null,
  graph: null as unknown,
  statsRefetch: vi.fn(),
  graphRefetch: vi.fn(),
  filters: [] as unknown[],
  sankeyArgs: [] as unknown[][],
}));

vi.mock("../../api", () => ({
  ExportTraceability: vi.fn(async () => ""),
  GetProfileProjectKey: vi.fn(async () => "QA"),
  BrowserOpenURL: vi.fn(),
  errMsg: (e: unknown) => (e instanceof Error ? e.message : String(e)),
  isDemoUrl: () => false,
}));
vi.mock("../../contexts/ProfileContext", () => ({ useProfile: () => ({ activeId: "p1" }) }));
// jsdom has no canvas: the stand-in lists the boxes drawn and not faded.
vi.mock("@agile-suite/core/src/g6/G6Canvas", () => ({
  default: (p: { nodes: { id: string; faded?: boolean; tick?: boolean }[] }) => (
    <p data-testid="canvas">
      {p.nodes
        .filter((n) => !n.tick && !n.faded)
        .map((n) => n.id)
        .join(" ")}
    </p>
  ),
}));

// The Sankey measures its container, which jsdom cannot: list its node labels.
vi.mock("../SankeyChart", () => ({
  SankeyChart: (p: { data: { nodes: { label: string }[] } }) => <p data-testid="sankey">{p.data.nodes.map((n) => n.label).join(" ")}</p>,
}));

// One object per hook for the whole file, so effects keyed on query data settle.
const q = vi.hoisted(() => {
  const loaded = (data: unknown) => ({ data, error: null, refetch: () => {} });
  const sankey = { nodes: [{ id: "plan:TP-1", label: "TP-1", layer: 0, value: 2 }, { id: "status:PASS", label: "PASS", layer: 2, value: 2 }], links: [] };
  return { stats: loaded({ total: 3 }), list: loaded([]), sankey: loaded(sankey) };
});
vi.mock("../../queries/traceability", () => ({
  useTraceabilityStats: () => (h.statsError ? { data: undefined, error: h.statsError, refetch: h.statsRefetch } : q.stats),
  useTraceabilityReqOptions: () => q.list,
  useTraceGraph: (_p: string, filter: unknown) => {
    h.filters.push(filter);
    return h.graphError ? { data: undefined, error: h.graphError, refetch: h.graphRefetch } : { data: h.graph, error: null, refetch: h.graphRefetch };
  },
  usePlanExecSankey: (...args: unknown[]) => {
    h.sankeyArgs.push(args);
    return q.sankey;
  },
  useTraceabilityPlanContainers: () => q.list,
  useTraceabilityExecContainers: () => q.list,
  useTraceabilityExecutions: () => q.list,
  useTraceabilityBugs: () => q.list,
}));

const graph: TraceGraph = {
  nodes: [
    { id: "req:PRD-1", kind: "requirement", key: "PRD-1", summary: "Login", status: "FAILED", epic: "" },
    { id: "req:PRD-2", kind: "requirement", key: "PRD-2", summary: "Logout", status: "UNCOVERED", epic: "" },
    { id: "test:QA-1", kind: "test", key: "QA-1", summary: "Log in", status: "PASS", epic: "" },
    { id: "test:QA-2", kind: "test", key: "QA-2", summary: "Bad password", status: "FAIL", epic: "" },
    { id: "exec:TE-1", kind: "execution", key: "TE-1", summary: "Cycle 1", status: "", epic: "" },
    { id: "exec:TE-2", kind: "execution", key: "TE-2", summary: "Cycle 2", status: "", epic: "" },
  ],
  edges: [
    { source: "req:PRD-1", target: "test:QA-1", kind: "covers", status: "" },
    { source: "req:PRD-1", target: "test:QA-2", kind: "covers", status: "" },
    { source: "test:QA-1", target: "exec:TE-1", kind: "ran", status: "PASS" },
    { source: "test:QA-2", target: "exec:TE-2", kind: "ran", status: "FAIL" },
  ],
};

describe("TraceabilityView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearViewState("p1");
    h.statsError = null;
    h.graphError = null;
    h.graph = graph;
    h.filters.length = 0;
    h.sankeyArgs.length = 0;
  });

  it("draws the plan to execution Sankey above the graph when Execution flow is chosen", async () => {
    render(<TraceabilityView />);
    expect(screen.queryByTestId("sankey")).toBeNull();
    await userEvent.click(screen.getByRole("checkbox", { name: "Cross-project only" }));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Flow" }), "Execution flow");
    expect(screen.getByTestId("sankey")).toHaveTextContent("TP-1 PASS");
    // It reads the same filters as the graph, and only loads while it is shown.
    expect(h.sankeyArgs[h.sankeyArgs.length - 1]).toEqual(["p1", [], [], true, true]);
    expect(h.sankeyArgs[0][4]).toBe(false);
    expect(await screen.findByTestId("canvas")).toHaveTextContent("test:QA-1");
  });

  it("says what is shown and lists every run result with its total", async () => {
    render(<TraceabilityView />);
    expect(screen.getByRole("status")).toHaveTextContent("2 requirements, 1 uncovered. 2 tests, 0 never run. 1 failed run.");
    const legend = screen.getByRole("list", { name: "Run results" });
    expect(legend).toHaveTextContent("Pass 1");
    expect(legend).toHaveTextContent("Fail 1");
    expect(await screen.findByTestId("canvas")).toHaveTextContent("gap:notest:PRD-2");
  });

  it("lights a chain chosen from the list and spells it out", async () => {
    render(<TraceabilityView />);
    const list = screen.getByRole("navigation", { name: "Traceability items" });
    await userEvent.click(within(list).getByRole("button", { name: /QA-2 Fail/ }));
    expect(await screen.findByTestId("canvas")).toHaveTextContent(/^(?=.*req:PRD-1)(?=.*exec:TE-2)(?!.*test:QA-1).*$/);
    const chain = screen.getByRole("complementary", { name: "Chain of QA-2" });
    expect(within(chain).getByText("TE-2 1 run, 1 failed")).toBeInTheDocument();
  });

  it("draws only the chosen chain on Focus on this, and everything again after", async () => {
    render(<TraceabilityView />);
    const list = screen.getByRole("navigation", { name: "Traceability items" });
    await userEvent.click(within(list).getByRole("button", { name: /PRD-2 Uncovered/ }));
    await userEvent.click(screen.getByRole("button", { name: "Focus on this" }));
    expect(await screen.findByTestId("canvas")).toHaveTextContent(/^req:PRD-2 gap:notest:PRD-2$|^gap:notest:PRD-2 req:PRD-2$/);
    await userEvent.click(screen.getByRole("button", { name: "Show everything" }));
    expect(await screen.findByTestId("canvas")).toHaveTextContent("test:QA-1");
  });

  it("hides what is not a gap or a failed run's chain under Gaps only", async () => {
    render(<TraceabilityView />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Gaps only" }));
    const canvas = await screen.findByTestId("canvas");
    expect(canvas).toHaveTextContent("gap:notest:PRD-2");
    expect(canvas).toHaveTextContent("exec:TE-2");
    expect(canvas).not.toHaveTextContent("exec:TE-1");
    // The status line counts what is shown, not the whole graph.
    expect(screen.getByRole("status")).toHaveTextContent("2 requirements, 1 uncovered. 1 test, 0 never run. 1 failed run.");
  });

  it("asks for a filter instead of drawing more boxes than it can", async () => {
    h.graph = {
      nodes: Array.from({ length: 200 }, (_, i) => ({ id: `req:R-${i}`, kind: "requirement", key: `R-${i}`, summary: "", status: "UNCOVERED", epic: "" })),
      edges: [],
    };
    render(<TraceabilityView />);
    expect(screen.getByRole("note")).toHaveTextContent("This view draws up to 300 boxes and these filters match 400.");
    expect(screen.queryByTestId("canvas")).toBeNull();
    // The list still offers every box, so Focus on this still works.
    expect(within(screen.getByRole("navigation", { name: "Traceability items" })).getAllByRole("button")).toHaveLength(400);
    // Four hundred rows take a while under jsdom on a loaded runner.
  }, 20000);

  it("passes the filters to the graph and retries it when it fails", async () => {
    h.graphError = new Error("database is locked");
    render(<TraceabilityView />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Cross-project only" }));
    expect(h.filters[h.filters.length - 1]).toMatchObject({ crossProjectOnly: true, crossMembers: true });
    expect(screen.getByRole("alert")).toHaveTextContent("database is locked");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(h.graphRefetch).toHaveBeenCalledTimes(1);
  });

  it("retries the statistics when they fail", async () => {
    h.statsError = new Error("stats failed");
    render(<TraceabilityView />);
    expect(screen.getByRole("alert")).toHaveTextContent("stats failed");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(h.statsRefetch).toHaveBeenCalledTimes(1);
  });
});
