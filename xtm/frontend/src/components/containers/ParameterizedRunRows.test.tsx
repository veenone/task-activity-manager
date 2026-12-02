import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../api";
import type { ParameterizedRun } from "../../api";
import { ParameterizedRunIndicator, ParameterizedRunPendingStatus, ParameterizedRunRows } from "./ParameterizedRunRows";

vi.mock("../../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api")>()),
  GetParameterizedRun: vi.fn(),
  SetIterationStatus: vi.fn(),
  SetIterationStepStatus: vi.fn(),
}));

const run: ParameterizedRun = {
  id: "run-1",
  executionKey: "EXEC-1",
  testKey: "QA-1",
  datasetSourceKind: "test",
  datasetSourceKey: "QA-1",
  status: "FAIL",
  iterations: [
    {
      id: "iteration-1",
      uncommitted: false,
      rank: 0,
      status: "PASS",
      parameters: [
        { name: "USER", value: "alice" },
        { name: "REGION", value: "eu" },
      ],
      steps: [
        {
          id: "result-1",
          uncommitted: false,
          definitionId: "step-1",
          rank: 0,
          status: "PASS",
          action: "Sign in as alice",
          data: "Region eu",
          expected: "Dashboard",
        },
      ],
    },
    {
      id: "iteration-2",
      uncommitted: false,
      rank: 1,
      status: "FAIL",
      parameters: [
        { name: "USER", value: "bob" },
        { name: "REGION", value: "us" },
      ],
      steps: [],
    },
    {
      id: "iteration-3",
      uncommitted: false,
      rank: 2,
      status: "TO" + "DO",
      parameters: [
        { name: "USER", value: "carol" },
        { name: "REGION", value: "ap" },
      ],
      steps: [],
    },
  ],
};

function view(canWrite: boolean, data: ParameterizedRun = run) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  vi.mocked(api.GetParameterizedRun).mockResolvedValue(structuredClone(data) as never);
  render(
    <QueryClientProvider client={client}>
      <table>
        <tbody>
          <tr>
            <td>
              <ParameterizedRunRows profileId="p1" execKey="EXEC-1" testKey="QA-1" expanded canWrite={canWrite} />
            </td>
          </tr>
        </tbody>
      </table>
    </QueryClientProvider>,
  );
  return client;
}

describe("ParameterizedRunRows", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows progress, source, parameter values and resolved steps read-only", async () => {
    view(false);
    expect(await screen.findByText("2 of 3 completed")).toBeInTheDocument();
    expect(screen.getByText("Test QA-1")).toBeInTheDocument();
    expect(screen.getByText("alice")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /iteration 1/i }));
    expect(screen.getByText("Sign in as alice")).toBeInTheDocument();
    expect(screen.getByText("Read-only results")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /iteration 1 status/i })).not.toBeInTheDocument();
  });

  // #301: the store rolls a step result up onto its iteration, and the write
  // answers with the run as stored, so the view shows the roll-up it did not
  // work out itself.
  it("takes the run the store returns after an edit, roll-ups included", async () => {
    const stored = structuredClone(run);
    stored.iterations[0].status = "FAIL";
    stored.iterations[0].uncommitted = true;
    stored.iterations[0].steps[0] = { ...stored.iterations[0].steps[0], status: "FAIL", uncommitted: true };
    vi.mocked(api.SetIterationStepStatus).mockResolvedValue(stored as never);
    const client = view(true);
    await screen.findByText("2 of 3 completed");
    await userEvent.click(screen.getByRole("button", { name: /iteration 1/i }));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: /step 1 status/i }), "FAIL");
    await waitFor(() => expect(api.SetIterationStepStatus).toHaveBeenCalledWith("p1", "EXEC-1", "QA-1", "iteration-1", "result-1", "FAIL"));
    const cached = client.getQueryData(["parameterized-run", "p1", "EXEC-1", "QA-1"]) as ParameterizedRun;
    expect(cached.iterations[0].steps[0].status).toBe("FAIL");
    expect(cached.iterations[0].status).toBe("FAIL");
  });

  // #301: the run's result is Xray's to set on Commit, so what the uncommitted
  // results roll up to is shown beside it as pending, never in its place.
  it("shows the run result the uncommitted iterations roll up to", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.mocked(api.GetParameterizedRun).mockResolvedValue({ ...structuredClone(run), pendingStatus: "PASS" } as never);
    render(
      <QueryClientProvider client={client}>
        <ParameterizedRunPendingStatus profileId="p1" execKey="EXEC-1" testKey="QA-1" />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("PASS")).toBeVisible();
    expect(screen.getByText(/after commit/i)).toBeVisible();
  });

  it("shows no pending run result when nothing is uncommitted", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.mocked(api.GetParameterizedRun).mockResolvedValue(structuredClone(run) as never);
    const { container } = render(
      <QueryClientProvider client={client}>
        <ParameterizedRunPendingStatus profileId="p1" execKey="EXEC-1" testKey="QA-1" />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(vi.mocked(api.GetParameterizedRun)).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("keeps the current result visible and reports a write failure", async () => {
    vi.mocked(api.SetIterationStatus).mockRejectedValue(new Error("write refused"));
    view(true);
    await screen.findByText("2 of 3 completed");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: /iteration 1 status/i }), "FAIL");
    expect(await screen.findByText("write refused")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /iteration 1 status/i })).toHaveValue("PASS");
  });

  it("identifies a parameterized member and shows its iteration count before expansion", async () => {
    const onLoaded = vi.fn();
    const onToggle = vi.fn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    vi.mocked(api.GetParameterizedRun).mockResolvedValue(structuredClone(run) as never);

    render(
      <QueryClientProvider client={client}>
        <ParameterizedRunIndicator profileId="p1" execKey="EXEC-1" testKey="QA-1" expanded={false} onLoaded={onLoaded} onToggle={onToggle} />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("3 iterations")).toBeVisible();
    expect(onLoaded).toHaveBeenCalledWith(3);
    await userEvent.click(
      screen.getByRole("button", {
        name: /show 3 dataset iterations for qa-1/i,
      }),
    );
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  // #362: a read that failed used to render nothing, so a run the store refused
  // looked exactly like a test with no dataset.
  it("says so when the run cannot be read", async () => {
    const onLoaded = vi.fn();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.mocked(api.GetParameterizedRun).mockRejectedValue(
      new Error("read the parameterized run of QA-1: iteration 11862 has a step with missing identity"),
    );

    render(
      <QueryClientProvider client={client}>
        <ParameterizedRunIndicator profileId="p1" execKey="EXEC-1" testKey="QA-1" expanded={false} onLoaded={onLoaded} onToggle={vi.fn()} />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("iterations unavailable")).toBeVisible();
    expect(onLoaded).not.toHaveBeenCalled();
  });

  // #366: results are journalled and pushed on Commit, so a local pick has to
  // be distinguishable from a value the backend already holds.
  it("marks a result that has not been committed", async () => {
    const withPending = structuredClone(run) as ParameterizedRun;
    withPending.iterations[0].uncommitted = true;
    withPending.iterations[0].steps[0].uncommitted = true;
    view(true, withPending);

    await screen.findByText("2 of 3 completed");
    // One for the iteration, one for its step once the panel is open.
    expect(screen.getAllByText("not committed")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: /iteration 1/i }));
    expect(screen.getAllByText("not committed")).toHaveLength(2);
  });

  // #365: nine iterations for a three-by-three dataset made marking a run that
  // went the same way everywhere nine picks, and more for the steps.
  it("applies one result to every selected iteration", async () => {
    vi.mocked(api.SetIterationStatus).mockResolvedValue(structuredClone(run) as never);
    view(true);
    await screen.findByText("2 of 3 completed");

    await userEvent.click(screen.getByRole("checkbox", { name: /select iteration 1/i }));
    await userEvent.click(screen.getByRole("checkbox", { name: /select iteration 3/i }));
    expect(screen.getByText("2 selected")).toBeVisible();

    await userEvent.selectOptions(screen.getByRole("combobox", { name: /result to apply/i }), "FAIL");
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(vi.mocked(api.SetIterationStatus).mock.calls.map((call) => [call[3], call[4]])).toEqual([
      ["iteration-1", "FAIL"],
      ["iteration-3", "FAIL"],
    ]);
    // Iteration 2 was never ticked, so it is left alone.
    expect(vi.mocked(api.SetIterationStatus).mock.calls).toHaveLength(2);
    // The selection is spent once applied.
    expect(screen.queryByText("2 selected")).not.toBeInTheDocument();
  });

  it("selects and clears every iteration at once", async () => {
    view(true);
    await screen.findByText("2 of 3 completed");

    await userEvent.click(screen.getByRole("checkbox", { name: /select every iteration/i }));
    expect(screen.getByText("3 selected")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("3 selected")).not.toBeInTheDocument();
  });

  it("applies one result to the selected steps of an iteration", async () => {
    vi.mocked(api.SetIterationStepStatus).mockResolvedValue(structuredClone(run) as never);
    view(true);
    await screen.findByText("2 of 3 completed");
    await userEvent.click(screen.getByRole("button", { name: /iteration 1/i }));

    await userEvent.click(screen.getByRole("checkbox", { name: /select step 1 of iteration 1/i }));
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /selected steps of iteration 1: result to apply/i }),
      "BLOCKED",
    );
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(vi.mocked(api.SetIterationStepStatus).mock.calls.map((call) => [call[4], call[5]])).toEqual([
      ["result-1", "BLOCKED"],
    ]);
  });

  // One refusal must not throw away the results that did apply.
  it("names the rows a bulk apply could not set and keeps the rest", async () => {
    vi.mocked(api.SetIterationStatus).mockImplementation((...args: unknown[]) =>
      args[3] === "iteration-3" ? Promise.reject(new Error("refused")) : (Promise.resolve(structuredClone(run)) as never),
    );
    view(true);
    await screen.findByText("2 of 3 completed");

    await userEvent.click(screen.getByRole("checkbox", { name: /select every iteration/i }));
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/iteration 3 \(refused\)/i);
    expect(screen.getByRole("alert")).toHaveTextContent(/the rest were applied/i);
    expect(vi.mocked(api.SetIterationStatus).mock.calls).toHaveLength(3);
  });

  it("offers no apply control until something is selected", async () => {
    view(true);
    await screen.findByText("2 of 3 completed");
    expect(screen.queryByRole("button", { name: "Apply" })).not.toBeInTheDocument();
  });

  it("offers no selection at all when results are read-only", async () => {
    view(false);
    await screen.findByText("2 of 3 completed");
    expect(screen.queryByRole("checkbox", { name: /select every iteration/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /select iteration 1/i })).not.toBeInTheDocument();
  });

  it("leaves a committed result unmarked", async () => {
    view(true);

    await screen.findByText("2 of 3 completed");
    expect(screen.queryByText("not committed")).not.toBeInTheDocument();
  });

  // A test with no dataset answers with the unsupported sentinel, and every
  // member row asks, so that answer must stay silent or every ordinary row
  // grows a warning.
  it("stays silent for a test that has no dataset", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.mocked(api.GetParameterizedRun).mockRejectedValue(new Error("backend: operation not supported"));

    const { container } = render(
      <QueryClientProvider client={client}>
        <ParameterizedRunIndicator profileId="p1" execKey="EXEC-1" testKey="QA-1" expanded={false} onLoaded={vi.fn()} onToggle={vi.fn()} />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(vi.mocked(api.GetParameterizedRun)).toHaveBeenCalled());
    expect(screen.queryByText("iterations unavailable")).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });
});
