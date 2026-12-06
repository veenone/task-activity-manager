import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { DialogProvider, ProfileProvider, createQueryClient, useProfile } from "@agile-suite/core";
import * as api from "../api";
import type { Issue, LoggedWork, WorklogRow } from "../api";
import { profileBackend } from "../profileBackend";
import { dayLabel } from "../lib/worklogWeek";
import { WorklogView } from "./WorklogView";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return {
    ...actual,
    ListProfiles: vi.fn(),
    GetSettings: vi.fn(),
    SetTheme: vi.fn(),
    SetDefaultProfile: vi.fn(),
    GetProfileSetting: vi.fn(),
    SetProfileSetting: vi.fn(),
    WorklogWeek: vi.fn(),
    LogWork: vi.fn(),
    CheckWorkDuration: vi.fn(),
    DiscardPendingChange: vi.fn(),
    EditWorklog: vi.fn(),
    DeleteWorklog: vi.fn(),
    EditPendingWorklog: vi.fn(),
    GetPermissions: vi.fn(),
  };
});

function row(key: string, summary: string, over: Partial<WorklogRow> = {}): WorklogRow {
  const issue: Issue = {
    key, id: key, project: "PLAT", type: "task", summary, status: "In Progress", statusCategory: "indeterminate",
    assignee: "Demo User", assigneeName: "demo", reporter: "", priority: "", labels: [], sprintId: "", sprintName: "",
    parentKey: "", storyPoints: null, rank: "", created: "", updated: "",
  };
  return { issue, assigned: true, cached: true, ...over };
}

function logged(key: string, started: string, timeSpent: string, secs: number, pendingId = 0): LoggedWork {
  return {
    key, summary: "",
    log: { id: pendingId ? "" : `${key}-${started}`, author: "demo", authorName: "Demo User", started: `${started}:00.000+0700`, timeSpent, seconds: secs, comment: "", pending: !!pendingId, pendingId },
  };
}

// Today is Wednesday 18 November. Monday reached eight hours, Tuesday came in
// at five and a half, and today has two hours the journal still holds.
const rows = [
  row("PLAT-412", "Retry failed card payments"),
  row("PLAT-398", "Refund webhook drops duplicate events"),
  row("PLAT-431", "Cart totals wrong with mixed currencies"),
  row("OPS-88", "On-call handover notes", { assigned: false, cached: false }),
];
const all = [
  logged("PLAT-412", "2026-11-16T09:00", "4h", 14400),
  logged("PLAT-398", "2026-11-16T13:00", "4h", 14400),
  logged("PLAT-412", "2026-11-17T09:00", "3h", 10800),
  logged("PLAT-398", "2026-11-17T12:00", "2h", 7200),
  logged("OPS-88", "2026-11-17T14:00", "30m", 1800),
  logged("PLAT-412", "2026-11-18T09:00", "2h", 7200, 5),
];

function Loader() {
  const { reload } = useProfile<api.Profile, api.Settings>();
  React.useEffect(() => { void reload(); }, [reload]);
  return null;
}

function renderView() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <DialogProvider>
        <ProfileProvider backend={profileBackend}>
          <Loader />
          <WorklogView />
        </ProfileProvider>
      </DialogProvider>
    </QueryClientProvider>,
  );
}

const cellName = (key: string, day: string, what: string) => `${key}, ${dayLabel(day)}, ${what}`;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 18, 10, 0));
  vi.mocked(api.ListProfiles).mockResolvedValue([
    { id: "p1", name: "Acme Platform", jiraUrl: "demo", projectKey: "PLAT", backend: "jira", createdAt: "" },
  ]);
  vi.mocked(api.GetSettings).mockResolvedValue({ defaultProfileId: "p1", theme: "light" });
  vi.mocked(api.GetProfileSetting).mockResolvedValue("");
  vi.mocked(api.SetProfileSetting).mockResolvedValue();
  vi.mocked(api.LogWork).mockResolvedValue();
  vi.mocked(api.EditWorklog).mockResolvedValue();
  vi.mocked(api.DeleteWorklog).mockResolvedValue();
  vi.mocked(api.EditPendingWorklog).mockResolvedValue();
  vi.mocked(api.GetPermissions).mockResolvedValue({ project: "PLAT", byProject: {}, names: {} });
  vi.mocked(api.CheckWorkDuration).mockResolvedValue();
  vi.mocked(api.WorklogWeek).mockImplementation(async (_p, from, to) => ({
    rows,
    entries: all.filter((e) => e.log.started.slice(0, 10) >= from && e.log.started.slice(0, 10) <= to),
  }));
});

afterEach(() => {
  vi.useRealTimers();
});

async function openDay(user: ReturnType<typeof userEvent.setup>, key: string, day: string, what: string) {
  await user.click(await screen.findByRole("button", { name: cellName(key, day, what) }));
  return screen.getByRole("complementary", { name: `Log work on ${dayLabel(day)}` });
}

// Correcting and removing entries from the Worklog view (#664).
describe("WorklogView, changing entries", () => {
  it("edits an entry Jira holds, sending it back as it was shown", async () => {
    const user = userEvent.setup();
    renderView();
    const panel = await openDay(user, "PLAT-412", "2026-11-17", "3h logged");
    await user.click(within(panel).getByRole("button", { name: "Edit the 3h entry on PLAT-412" }));
    const form = within(panel).getByRole("form", { name: "Edit the 3h entry on PLAT-412" });
    // Jira cannot move an entry to another issue.
    expect(within(form).queryByLabelText("Issue")).toBeNull();
    expect(within(form).getByLabelText("Started")).toHaveValue("2026-11-17T09:00");
    await user.clear(within(form).getByLabelText("Time spent"));
    await user.type(within(form).getByLabelText("Time spent"), "5h");
    await user.type(within(form).getByLabelText("Comment"), "Review");
    await user.click(within(form).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(api.EditWorklog).toHaveBeenCalledWith("p1", "PLAT-412", all[2].log, "5h", "Review", "2026-11-17T09:00"));
    expect(api.EditPendingWorklog).not.toHaveBeenCalled();
  });

  it("edits a pending entry in place, issue and all", async () => {
    const user = userEvent.setup();
    renderView();
    const panel = await openDay(user, "PLAT-412", "2026-11-18", "2h logged");
    await user.click(within(panel).getByRole("button", { name: "Edit the 2h entry on PLAT-412" }));
    const form = within(panel).getByRole("form", { name: "Edit the 2h entry on PLAT-412" });
    await user.selectOptions(within(form).getByLabelText("Issue"), "PLAT-398");
    await user.click(within(form).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(api.EditPendingWorklog).toHaveBeenCalledWith("p1", 5, "PLAT-398", "2h", "", "2026-11-18T09:00"));
  });

  it("asks before deleting, naming the entry", async () => {
    const user = userEvent.setup();
    renderView();
    const panel = await openDay(user, "PLAT-412", "2026-11-17", "3h logged");
    await user.click(within(panel).getByRole("button", { name: "Delete the 3h entry on PLAT-412" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(`3h on PLAT-412, ${dayLabel("2026-11-17")}`);
    expect(api.DeleteWorklog).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Delete entry" }));

    await waitFor(() => expect(api.DeleteWorklog).toHaveBeenCalledWith("p1", "PLAT-412", all[2].log));
  });

  it("disables both, with the reason, when the permissions are missing", async () => {
    vi.mocked(api.GetPermissions).mockResolvedValue({
      project: "PLAT",
      byProject: { PLAT: { EDIT_OWN_WORKLOGS: false, DELETE_OWN_WORKLOGS: false } },
      names: { EDIT_OWN_WORKLOGS: "Edit Own Worklogs", DELETE_OWN_WORKLOGS: "Delete Own Worklogs" },
    });
    const user = userEvent.setup();
    renderView();
    const panel = await openDay(user, "PLAT-412", "2026-11-17", "3h logged");
    const edit = within(panel).getByRole("button", { name: "Edit the 3h entry on PLAT-412" });
    await waitFor(() => expect(edit).toBeDisabled());
    expect(edit).toHaveAttribute("title", expect.stringContaining("Edit Own Worklogs"));
    expect(within(panel).getByRole("button", { name: "Delete the 3h entry on PLAT-412" })).toHaveAttribute("title", expect.stringContaining("Delete Own Worklogs"));
  });

  it("shows a pending deletion as such, to be discarded and not edited", async () => {
    const gone = logged("PLAT-431", "2026-11-17T16:00", "1h", 0, 9);
    gone.log.id = "77";
    gone.log.deleted = true;
    vi.mocked(api.WorklogWeek).mockResolvedValue({ rows, entries: [gone] });
    const user = userEvent.setup();
    renderView();
    const panel = await openDay(user, "PLAT-431", "2026-11-17", "nothing logged");

    expect(within(panel).getByText("To be deleted on Commit")).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Discard the 1h entry on PLAT-431" })).toBeEnabled();
    expect(within(panel).queryByRole("button", { name: /^(Edit|Delete) the/ })).toBeNull();
  });
});
