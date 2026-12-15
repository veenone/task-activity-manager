// Tests for the Worklog view's tally action (#773).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WorklogTally, tallyLines } from "./WorklogTally";

const h = vi.hoisted(() => ({
  tally: vi.fn(),
  confirm: vi.fn(),
  notice: vi.fn(async () => {}),
  invalidate: vi.fn(),
}));
vi.mock("../api", () => ({ TallyWorklogPages: h.tally }));
vi.mock("@agile-suite/core", () => ({
  errMsg: (e: unknown) => (e instanceof Error ? e.message : String(e)),
  useConfirm: () => ({ confirm: h.confirm }),
  useNotice: () => ({ notice: h.notice }),
}));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: h.invalidate }) }));

const done = { onPage: 3, inJira: 1, added: 1, failed: ["PROJ-2 2026-12-10 2h: issue does not exist"], pageSeconds: 18000, jiraSeconds: 10800 };

describe("WorklogTally", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.confirm.mockResolvedValue(true);
    h.tally.mockResolvedValue(done);
  });

  it("writes nothing until the reader agrees", async () => {
    h.confirm.mockResolvedValue(false);
    render(<WorklogTally profileId="p1" />);
    await userEvent.click(screen.getByRole("button", { name: "Tally with Jira" }));
    expect(h.tally).not.toHaveBeenCalled();
  });

  it("reports both totals and what Jira refused", async () => {
    render(<WorklogTally profileId="p1" />);
    await userEvent.click(screen.getByRole("button", { name: "Tally with Jira" }));
    expect(h.tally).toHaveBeenCalledWith("p1");
    expect(h.notice).toHaveBeenCalledWith({
      title: "Jira is 2h short of the pages",
      message: "3 entries on the pages (5h). 1 already in Jira, 1 added, 1 refused. Jira now holds 3h of them. Refused: PROJ-2 2026-12-10 2h: issue does not exist. Sync to read the added entries.",
      tone: "error",
    });
  });

  it("says the two agree when nothing is left over", () => {
    expect(tallyLines({ ...done, inJira: 3, added: 0, failed: [], jiraSeconds: 18000 })).toEqual({
      title: "The pages and Jira agree",
      message: "3 entries on the pages (5h). 3 already in Jira, 0 added, 0 refused. Jira now holds 5h of them.",
      tone: "info",
    });
  });

  it("shows why the tally could not run", async () => {
    h.tally.mockRejectedValue(new Error("Jira's worklog feature is still off"));
    render(<WorklogTally profileId="p1" />);
    await userEvent.click(screen.getByRole("button", { name: "Tally with Jira" }));
    expect(h.notice).toHaveBeenCalledWith({ title: "Could not tally the worklog pages", message: "Jira's worklog feature is still off", tone: "error" });
  });
});
