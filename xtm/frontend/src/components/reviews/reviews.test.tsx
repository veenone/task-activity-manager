import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReviewSession } from "../../api";
import { emptySession } from "../../api/reviews";

const api = vi.hoisted(() => ({
  ListReviewSessions: vi.fn(),
  GetReviewSession: vi.fn(),
  ReviewSessionDefaults: vi.fn(),
  CreateReviewSession: vi.fn(),
  UpdateReviewSession: vi.fn(),
  AddTestsToReviewSession: vi.fn(),
  RemoveTestFromReviewSession: vi.fn(),
  StartReviewSession: vi.fn(),
  DeleteReviewSession: vi.fn(),
  DecideReviewItem: vi.fn(),
  CloseReviewSession: vi.fn(),
  ExportReviewSessions: vi.fn(),
  PublishReviewSession: vi.fn(),
  PublishReviewIndex: vi.fn(),
  ListStatuses: vi.fn(async () => ["Open", "Ready", "In Progress"]),
  ListContainers: vi.fn(async () => [{ key: "QA-TP-1", summary: "Release plan" }]),
}));
vi.mock("../../api", async () => ({
  ...api,
  emptySession: (await import("../../api/reviews")).emptySession,
  errMsg: (e: unknown) => String(e),
}));
vi.mock("../../contexts/ProfileContext", () => ({ useProfile: () => ({ activeId: "p1" }) }));
vi.mock("../../features", () => ({ useCapabilities: () => ({ containerKinds: ["testplan"] }) }));
vi.mock("../TestDetail", () => ({ TestDetail: ({ testKey }: { testKey: string }) => <aside>Detail of {testKey}</aside> }));
const confirm = vi.fn(async () => true);
vi.mock("../useConfirm", () => ({ useConfirm: () => ({ confirm }) }));
const prompt = vi.fn(async () => "Test reviews Q4" as string | null);
vi.mock("../usePrompt", () => ({ usePrompt: () => ({ prompt }) }));

import { ReviewsView } from "./ReviewsView";
import { AddToReviewModal } from "./AddToReviewModal";

const item = (key: string, decision = "") => ({
  testKey: key,
  rank: 1,
  summary: `${key} summary`,
  status: "Open",
  decision,
  targetStatus: "",
  labels: [],
  fixVersions: [],
  remarks: "",
  decidedAt: "",
  appliedAt: "",
  applyError: "",
});

const running: ReviewSession = {
  ...emptySession,
  id: "s1",
  title: "Sprint 12 review",
  state: "running",
  facilitator: "lead",
  approveStatus: "Ready",
  approveLabels: ["reviewed"],
  approveFixVersions: ["1.6.0"],
  reworkStatus: "In Progress",
  reworkLabel: "needs-rework",
  itemCount: 2,
  items: [item("QA-1"), item("QA-2")] as ReviewSession["items"],
};

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockClear());
  confirm.mockClear();
  prompt.mockClear();
  api.ListReviewSessions.mockResolvedValue([
    running,
    { ...running, id: "s0", title: "Last week", state: "closed", items: [] },
  ]);
  api.GetReviewSession.mockResolvedValue(running);
  api.DecideReviewItem.mockResolvedValue(item("QA-1", "approve"));
  api.CloseReviewSession.mockResolvedValue({ applied: ["QA-1"], skipped: [] });
});

async function openRunning() {
  render(<ReviewsView jiraUrl="" onChanged={() => {}} />);
  await userEvent.click(await screen.findByRole("button", { name: /Sprint 12 review/ }));
  return screen.findByRole("region", { name: "Decision on QA-1" });
}

describe("ReviewsView", () => {
  it("lists the history with each session's state", async () => {
    render(<ReviewsView jiraUrl="" onChanged={() => {}} />);
    const list = await screen.findByRole("complementary", { name: "Review sessions" });
    expect(await within(list).findByText("Last week")).toBeTruthy();
    expect(within(list).getByText("Closed")).toBeTruthy();
    expect(within(list).getByText("Running")).toBeTruthy();
  });

  it("exports the checked sessions", async () => {
    api.ExportReviewSessions.mockResolvedValue("/tmp/review-sessions.xlsx");
    render(<ReviewsView jiraUrl="" onChanged={() => {}} />);
    await userEvent.click(await screen.findByRole("checkbox", { name: "Include Last week in the export" }));
    await userEvent.click(screen.getByRole("button", { name: "Export to Excel (1)" }));
    expect(api.ExportReviewSessions).toHaveBeenCalledWith("p1", ["s0"]);
    expect(await screen.findByText("Saved to /tmp/review-sessions.xlsx")).toBeTruthy();
  });

  it("fills an approve decision from the session defaults and saves it", async () => {
    const panel = await openRunning();
    await userEvent.click(within(panel).getByRole("radio", { name: "Approve" }));
    expect((within(panel).getByRole("textbox", { name: "Add fix versions" }) as HTMLInputElement).value).toBe("1.6.0");
    await userEvent.type(within(panel).getByRole("textbox", { name: "Remarks" }), "clear steps");
    await userEvent.click(within(panel).getByRole("button", { name: "Save and next" }));
    expect(api.DecideReviewItem).toHaveBeenCalledWith("p1", "s1", "QA-1", {
      decision: "approve",
      targetStatus: "Ready",
      labels: ["reviewed"],
      fixVersions: ["1.6.0"],
      remarks: "clear steps",
    });
    expect(await screen.findByRole("region", { name: "Decision on QA-2" })).toBeTruthy();
  });

  it("closes the session only after the confirmation", async () => {
    await openRunning();
    confirm.mockResolvedValueOnce(false);
    await userEvent.click(screen.getByRole("button", { name: "Close session…" }));
    expect(api.CloseReviewSession).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Close session…" }));
    expect(api.CloseReviewSession).toHaveBeenCalledWith("p1", "s1");
  });

  it("shows why a closed session's item was not queued", async () => {
    api.GetReviewSession.mockResolvedValue({
      ...running,
      state: "closed",
      items: [
        { ...item("QA-1", "approve"), appliedAt: "2026-12-09T10:00:00Z" },
        { ...item("QA-2", "approve"), applyError: "status changed from Open to Blocked since it was scoped" },
      ],
    });
    render(<ReviewsView jiraUrl="" onChanged={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: /Sprint 12 review/ }));
    const record = await screen.findByRole("region", { name: "Review record" });
    expect(within(record).getByText("Queued")).toBeTruthy();
    expect(within(record).getByText(/changed from Open to Blocked/)).toBeTruthy();
    expect(within(record).queryByRole("button", { name: "Close session…" })).toBeNull();
  });
});

describe("publishing to Confluence", () => {
  const closed = { ...running, state: "closed" as const, closedAt: "2026-12-09T10:00:00Z", items: [] };

  it("publishes a closed session after the user agrees to replace an edit", async () => {
    api.GetReviewSession.mockResolvedValue(closed);
    api.PublishReviewSession.mockResolvedValueOnce({ title: "", pageId: "", ask: "Someone edited it. Publish anyway?" });
    api.PublishReviewSession.mockResolvedValueOnce({ title: "Test review: Sprint 12 review (2026-12-09)", pageId: "101", ask: "" });
    render(<ReviewsView jiraUrl="" onChanged={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: /Sprint 12 review/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Publish to Confluence" }));
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ message: "Someone edited it. Publish anyway?" }));
    expect(api.PublishReviewSession.mock.calls).toEqual([
      ["p1", "s1", false],
      ["p1", "s1", true],
    ]);
    expect(await screen.findByText("Published as Test review: Sprint 12 review (2026-12-09).")).toBeTruthy();
  });

  it("writes nothing when the user declines", async () => {
    api.GetReviewSession.mockResolvedValue(closed);
    api.PublishReviewSession.mockResolvedValue({ title: "", pageId: "", ask: "A page with that title exists. Publish over it?" });
    confirm.mockResolvedValueOnce(false);
    render(<ReviewsView jiraUrl="" onChanged={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: /Sprint 12 review/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Publish to Confluence" }));
    await vi.waitFor(() => expect(confirm).toHaveBeenCalled());
    expect(api.PublishReviewSession).toHaveBeenCalledTimes(1);
  });

  it("publishes an index page of the checked sessions", async () => {
    api.PublishReviewIndex.mockResolvedValue({ title: "Test reviews Q4", pageId: "200", ask: "" });
    render(<ReviewsView jiraUrl="" onChanged={() => {}} />);
    await userEvent.click(await screen.findByRole("checkbox", { name: "Include Last week in the export" }));
    await userEvent.click(screen.getByRole("button", { name: "Publish index…" }));
    expect(api.PublishReviewIndex).toHaveBeenCalledWith("p1", "Test reviews Q4", ["s0"], false);
    expect(await screen.findByText("Published as Test reviews Q4.")).toBeTruthy();
  });
});

describe("AddToReviewModal", () => {
  it("adds the selection to an open session and lists the refusals", async () => {
    api.AddTestsToReviewSession.mockResolvedValue({
      added: ["QA-1"],
      refused: [{ key: "QA-3", reason: "status Done is not one this session reviews (Open)" }],
    });
    render(<AddToReviewModal testKeys={["QA-1", "QA-3"]} onComplete={() => {}} onCancel={() => {}} />);
    await screen.findByRole("option", { name: "Sprint 12 review" });
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(api.AddTestsToReviewSession).toHaveBeenCalledWith("p1", "s1", ["QA-1", "QA-3"]);
    expect(await screen.findByText("Added 1 test.")).toBeTruthy();
    expect(screen.getByText(/status Done is not one/)).toBeTruthy();
  });

  it("creates a new session from the defaults when none is open", async () => {
    api.ListReviewSessions.mockResolvedValue([]);
    api.ReviewSessionDefaults.mockResolvedValue({ ...emptySession, eligibleStatuses: ["Open"] });
    api.CreateReviewSession.mockResolvedValue({ ...emptySession, id: "s9" });
    api.AddTestsToReviewSession.mockResolvedValue({ added: ["QA-1"], refused: [] });
    render(<AddToReviewModal testKeys={["QA-1"]} onComplete={() => {}} onCancel={() => {}} />);
    await userEvent.type(await screen.findByRole("textbox", { name: "Title" }), "Ad hoc");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(api.CreateReviewSession).toHaveBeenCalledWith(
      "p1",
      expect.objectContaining({ title: "Ad hoc", eligibleStatuses: ["Open"] }),
    );
    expect(api.AddTestsToReviewSession).toHaveBeenCalledWith("p1", "s9", ["QA-1"]);
  });
});
