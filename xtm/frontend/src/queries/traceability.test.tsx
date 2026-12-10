import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  useTraceabilityStats,
  useTraceabilityReqOptions,
  useTraceGraph,
  useTraceabilityPlanContainers,
  useTraceabilityExecContainers,
  useTraceabilityExecutions,
  useTraceabilityBugs,
} from "./traceability";
import * as api from "../api";

vi.mock("../api", () => ({
  GetStatistics: vi.fn(),
  ListRequirementsWithCoverage: vi.fn(),
  GetTraceGraph: vi.fn(),
  ListContainers: vi.fn(),
  GetExecutionsForPlans: vi.fn(),
  ListBugsWithTests: vi.fn(),
  errMsg: (e: unknown) => (e instanceof Error ? e.message : String(e)),
}));

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  };
}

describe("useTraceabilityStats", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loads the unfiltered stats", async () => {
    (api.GetStatistics as ReturnType<typeof vi.fn>).mockResolvedValue({
      total: 5,
    });
    const { result } = renderHook(() => useTraceabilityStats("p1"), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.GetStatistics).toHaveBeenCalledWith("p1", "", "", "");
  });

  it("does not fetch without a profile", () => {
    const { result } = renderHook(() => useTraceabilityStats(""), {
      wrapper: makeWrapper(),
    });
    expect(result.current.fetchStatus).toBe("idle");
    expect(api.GetStatistics).not.toHaveBeenCalled();
  });
});

describe("useTraceabilityReqOptions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loads the requirement options", async () => {
    (
      api.ListRequirementsWithCoverage as ReturnType<typeof vi.fn>
    ).mockResolvedValue([{ key: "REQ-1" }]);
    const { result } = renderHook(() => useTraceabilityReqOptions("p1"), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
  });
});

describe("useTraceGraph", () => {
  beforeEach(() => vi.clearAllMocks());

  const filter = {
    requirements: ["REQ-1"],
    plans: ["PLAN-1"],
    executions: ["EXEC-1"],
    parents: ["S-1"],
    crossProjectOnly: true,
    crossMembers: false,
  };

  it("passes every filter through to the graph", async () => {
    (api.GetTraceGraph as ReturnType<typeof vi.fn>).mockResolvedValue({ nodes: [{ id: "req:REQ-1" }], edges: [] });
    const { result } = renderHook(() => useTraceGraph("p1", filter), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.GetTraceGraph).toHaveBeenCalledWith("p1", filter);
    expect(result.current.data?.nodes[0].id).toBe("req:REQ-1");
  });

  it("does not fetch without a profile", () => {
    const { result } = renderHook(() => useTraceGraph("", filter), { wrapper: makeWrapper() });
    expect(result.current.fetchStatus).toBe("idle");
    expect(api.GetTraceGraph).not.toHaveBeenCalled();
  });
});
describe("useTraceabilityPlanContainers / ExecContainers", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loads test plans and test executions by kind", async () => {
    (api.ListContainers as ReturnType<typeof vi.fn>).mockResolvedValue([
      { key: "PLAN-1" },
    ]);
    const plans = renderHook(() => useTraceabilityPlanContainers("p1"), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(plans.result.current.isSuccess).toBe(true));
    expect(api.ListContainers).toHaveBeenCalledWith("p1", "testplan");

    const execs = renderHook(() => useTraceabilityExecContainers("p1"), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(execs.result.current.isSuccess).toBe(true));
    expect(api.ListContainers).toHaveBeenCalledWith("p1", "testexec");
  });
});

describe("useTraceabilityExecutions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("passes the plan selection", async () => {
    (api.GetExecutionsForPlans as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    const { result } = renderHook(
      () => useTraceabilityExecutions("p1", ["PLAN-1"]),
      { wrapper: makeWrapper() },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.GetExecutionsForPlans).toHaveBeenCalledWith("p1", ["PLAN-1"]);
  });
});

describe("useTraceabilityBugs", () => {
  beforeEach(() => vi.clearAllMocks());

  it("fetches only while the cross-project toggle is on", async () => {
    (api.ListBugsWithTests as ReturnType<typeof vi.fn>).mockResolvedValue([{}]);
    const { result } = renderHook(() => useTraceabilityBugs("p1", true), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
  });

  it("does not fetch when cross-project is off", () => {
    const { result } = renderHook(() => useTraceabilityBugs("p1", false), {
      wrapper: makeWrapper(),
    });
    expect(result.current.fetchStatus).toBe("idle");
    expect(api.ListBugsWithTests).not.toHaveBeenCalled();
  });
});
