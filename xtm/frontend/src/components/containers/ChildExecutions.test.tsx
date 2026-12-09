import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ChildExecutions } from "./ChildExecutions";
import { ChildRunRows } from "./ChildRunRows";
import type { ChildExecRun, Container } from "../../api";

const api = vi.hoisted(() => ({
  linkType: vi.fn(async () => "Hierarchy"),
  children: vi.fn(async () => [
    {
      key: "QA-2",
      summary: "Android run",
      status: "Open",
      rollup: { passed: 3, failed: 1, notRun: 0, executing: 0, aborted: 0, blocked: 0, total: 4, execCount: 1 },
    },
  ]),
  add: vi.fn(async () => ({ changed: [], skipped: [], refused: [{ key: "QA-3", reason: "QA-3 already holds QA-1, so adding it here would make a loop" }] })),
  remove: vi.fn(async () => ({ changed: ["QA-2"], skipped: [], refused: [] })),
}));

vi.mock("../../api", () => ({
  GetExecChildLinkType: api.linkType,
  ListExecChildren: api.children,
  AddExecChildren: api.add,
  RemoveExecChildren: api.remove,
  GetRunRollup: vi.fn(async () => null),
  errMsg: (e: unknown) => String(e),
}));

const execs = ["QA-1", "QA-2", "QA-3"].map((key) => ({ key, kind: "testexec", summary: `${key} run` }) as Container);

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  api.add.mockClear();
  api.remove.mockClear();
});

describe("ChildExecutions", () => {
  it("lists each child with its results and opens it on click", async () => {
    const onOpen = vi.fn();
    wrap(<ChildExecutions profileId="p1" parentKey="QA-1" execs={execs} onOpen={onOpen} onChanged={() => {}} />);
    const key = await screen.findByRole("button", { name: "QA-2" });
    expect(screen.getByText("Android run")).toBeInTheDocument();
    expect(screen.getByTitle("FAIL: 1")).toBeInTheDocument();
    expect(screen.getByTitle("PASS: 3")).toBeInTheDocument();
    await userEvent.click(key);
    expect(onOpen).toHaveBeenCalledWith("QA-2");
  });

  it("queues an add from the picker and shows why one was refused", async () => {
    const user = userEvent.setup();
    wrap(<ChildExecutions profileId="p1" parentKey="QA-1" execs={execs} onOpen={() => {}} onChanged={() => {}} />);
    await user.click(await screen.findByRole("button", { name: /add child execution/i }));
    // The parent and its current child are not offered.
    expect(screen.queryByLabelText("QA-1: QA-1 run")).toBeNull();
    await user.click(screen.getByLabelText("QA-3: QA-3 run"));
    await user.click(screen.getByRole("button", { name: /^add 1$/i }));
    await waitFor(() => expect(api.add).toHaveBeenCalledWith("p1", "QA-1", ["QA-3"]));
    expect(await screen.findByText(/would make a loop/)).toBeInTheDocument();
  });

  it("queues a removal", async () => {
    wrap(<ChildExecutions profileId="p1" parentKey="QA-1" execs={execs} onOpen={() => {}} onChanged={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Remove QA-2 from this execution" }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith("p1", "QA-1", ["QA-2"]));
  });
});

describe("ChildRunRows", () => {
  it("shows each child run read-only with the execution it belongs to", async () => {
    const onOpen = vi.fn();
    const runs = [
      { execKey: "QA-2", execSummary: "Android run", testKey: "T-7", summary: "Login", status: "Approved", runStatus: "FAIL", defects: [], comment: "flaky", fixVersions: [] } as unknown as ChildExecRun,
    ];
    render(
      <table>
        <tbody>
          <ChildRunRows runs={runs} activeFixVersion="" onOpen={onOpen} />
        </tbody>
      </table>,
    );
    const row = screen.getByText("T-7").closest("tr")!;
    expect(within(row).getByText("FAIL")).toBeInTheDocument();
    expect(within(row).queryByRole("combobox")).toBeNull();
    await userEvent.click(within(row).getByRole("button", { name: /QA-2/ }));
    expect(onOpen).toHaveBeenCalledWith("QA-2");
  });
});
