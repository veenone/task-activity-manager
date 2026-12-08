import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { DialogProvider, ProfileProvider, createQueryClient, useProfile } from "@agile-suite/core";
import { profileBackend } from "../profileBackend";
import * as api from "../api";
import { invalidateProfileData } from "../queries/invalidate";
import { DashboardsView } from "./DashboardsView";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return {
    ...actual,
    ListProfiles: vi.fn(),
    GetSettings: vi.fn(),
    ListDashboards: vi.fn(),
    ListJiraFilters: vi.fn(),
    ListJiraDashboards: vi.fn(),
    CreateDashboard: vi.fn(),
    AddDashboardByFilterID: vi.fn(),
    RefreshDashboard: vi.fn(),
    DeleteDashboard: vi.fn(),
    BrowserOpenURL: vi.fn(),
  };
});

const snapshot = (over: Partial<api.DashboardSnapshot> = {}): api.DashboardSnapshot => ({
  total: 12,
  points: 34,
  estimateSeconds: 28800,
  spentSeconds: 7200,
  byStatus: [{ name: "In Progress", count: 7 }, { name: "Done", count: 5 }],
  byType: [{ name: "story", count: 8 }, { name: "bug", count: 4 }],
  byAssignee: [{ name: "R. Anand", count: 9 }, { name: "Unassigned", count: 3 }],
  capped: false,
  ...over,
});

const dashboard = (over: Partial<api.Dashboard> = {}): api.Dashboard => ({
  id: "d1",
  name: "My open bugs",
  filterId: "10100",
  jql: "type = Bug AND resolution = Unresolved",
  refreshedAt: "2026-10-02T09:00:00Z",
  snapshot: snapshot(),
  ...over,
});

// The view reads the active profile, which the provider only has once it
// has loaded one. The app does that at startup; here one component does.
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
          <DashboardsView />
        </ProfileProvider>
      </DialogProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.ListProfiles).mockResolvedValue([
    { id: "p1", name: "Acme Platform", jiraUrl: "demo", projectKey: "PLAT", backend: "jira", createdAt: "" },
  ]);
  vi.mocked(api.GetSettings).mockResolvedValue({ defaultProfileId: "p1", theme: "light" });
  vi.mocked(api.ListDashboards).mockResolvedValue([dashboard()]);
  vi.mocked(api.ListJiraFilters).mockResolvedValue([
    { id: "10100", name: "My open bugs", jql: "type = Bug AND resolution = Unresolved", scope: "owned" },
    { id: "10101", name: "Platform this quarter", jql: "project in (PLAT, OPS)", scope: "shared" },
  ]);
  vi.mocked(api.ListJiraDashboards).mockResolvedValue([
    { id: "25475", name: "PR Management - IST R&D", url: "https://jira.example/secure/Dashboard.jspa?selectPageId=25475" },
  ]);
  vi.mocked(api.CreateDashboard).mockResolvedValue(dashboard({ id: "d2", name: "Platform this quarter" }));
  vi.mocked(api.AddDashboardByFilterID).mockResolvedValue(dashboard({ id: "d3", name: "Release blockers" }));
  vi.mocked(api.RefreshDashboard).mockResolvedValue(dashboard({ snapshot: snapshot({ total: 15 }) }));
  vi.mocked(api.DeleteDashboard).mockResolvedValue();
});

describe("DashboardsView", () => {
  it("draws a dashboard's figures and the rankings behind them", async () => {
    renderView();
    const panel = await screen.findByRole("region", { name: "My open bugs" });
    expect(within(panel).getByText("12")).toBeInTheDocument();
    expect(within(panel).getByText("34")).toBeInTheDocument();
    // The status ranking reads biggest first.
    const statuses = within(panel).getByRole("table", { name: /status/i });
    expect(within(statuses).getAllByRole("row")[1]).toHaveTextContent("In Progress");
    expect(within(statuses).getAllByRole("row")[1]).toHaveTextContent("7");
  });

  // A number with no date on it reads as today's, which is the one thing a
  // snapshot must not be mistaken for.
  it("says when the figures were taken", async () => {
    renderView();
    const panel = await screen.findByRole("region", { name: "My open bugs" });
    expect(within(panel).getByText(/Counted/)).toBeInTheDocument();
  });

  it("pins a saved filter as a new dashboard", async () => {
    const user = userEvent.setup();
    renderView();
    await screen.findByRole("region", { name: "My open bugs" });
    await user.selectOptions(screen.getByLabelText("Saved filter"), "10101");
    await user.click(screen.getByRole("button", { name: /Add dashboard/ }));
    await waitFor(() =>
      expect(api.CreateDashboard).toHaveBeenCalledWith("p1", "Platform this quarter", "10101", "project in (PLAT, OPS)"),
    );
  });

  it("refreshes one dashboard on its own", async () => {
    const user = userEvent.setup();
    renderView();
    const panel = await screen.findByRole("region", { name: "My open bugs" });
    await user.click(within(panel).getByRole("button", { name: /Refresh/ }));
    await waitFor(() => expect(api.RefreshDashboard).toHaveBeenCalledWith("p1", "d1"));
  });

  // The figures are the last ones read, so a failed refresh has to leave
  // them on screen and say why it could not replace them.
  it("keeps the figures and says so when a refresh cannot reach Jira", async () => {
    const user = userEvent.setup();
    vi.mocked(api.RefreshDashboard).mockRejectedValue(new Error("no route to host"));
    renderView();
    const panel = await screen.findByRole("region", { name: "My open bugs" });
    await user.click(within(panel).getByRole("button", { name: /Refresh/ }));
    expect(await screen.findByText(/no route to host/)).toBeInTheDocument();
    expect(within(panel).getByText("12")).toBeInTheDocument();
  });

  it("says what to do when the profile has no dashboards yet", async () => {
    vi.mocked(api.ListDashboards).mockResolvedValue([]);
    renderView();
    expect(await screen.findByText(/No dashboards yet/)).toBeInTheDocument();
  });

  // #527: a failed local read is not an empty list. Saying "No dashboards
  // yet" sends the reader off to re-add dashboards they still have.
  it("reports a failed read with a Retry instead of the empty state", async () => {
    const user = userEvent.setup();
    vi.mocked(api.ListDashboards).mockRejectedValue(new Error("database is locked"));
    renderView();
    expect(await screen.findByText(/database is locked/)).toHaveTextContent(
      "Could not read the dashboards: database is locked",
    );
    expect(screen.queryByText(/No dashboards yet/)).not.toBeInTheDocument();
    vi.mocked(api.ListDashboards).mockResolvedValue([dashboard()]);
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("region", { name: "My open bugs" })).toHaveTextContent("12");
  });

  it("says Add dashboard is working while it runs", async () => {
    const user = userEvent.setup();
    vi.mocked(api.CreateDashboard).mockReturnValue(new Promise(() => {}));
    renderView();
    await screen.findByRole("option", { name: "Platform this quarter" });
    await user.selectOptions(screen.getByLabelText("Saved filter"), "10101");
    await user.click(screen.getByRole("button", { name: "Add dashboard" }));
    expect(await screen.findByRole("button", { name: "Adding" })).toBeDisabled();
  });

  it("says Add by id is working while it runs", async () => {
    const user = userEvent.setup();
    vi.mocked(api.AddDashboardByFilterID).mockReturnValue(new Promise(() => {}));
    renderView();
    await screen.findByRole("region", { name: "My open bugs" });
    await user.type(screen.getByLabelText(/Filter id/), "25475");
    await user.click(screen.getByRole("button", { name: "Add by id" }));
    expect(await screen.findByRole("button", { name: "Adding" })).toBeDisabled();
  });

  it("says Refresh is working on the dashboard being counted", async () => {
    const user = userEvent.setup();
    vi.mocked(api.ListDashboards).mockResolvedValue([dashboard(), dashboard({ id: "d2", name: "Platform this quarter" })]);
    vi.mocked(api.RefreshDashboard).mockReturnValue(new Promise(() => {}));
    renderView();
    const panel = await screen.findByRole("region", { name: "My open bugs" });
    await user.click(within(panel).getByRole("button", { name: "Refresh" }));
    expect(await within(panel).findByRole("button", { name: "Refreshing" })).toBeDisabled();
    const other = screen.getByRole("region", { name: "Platform this quarter" });
    expect(within(other).getByRole("button", { name: "Refresh" })).toBeDisabled();
  });

  // A ranking that stops at six rows without saying so reads as the whole
  // count.
  it("says how many rows a cut-off ranking hides", async () => {
    const byStatus = ["To Do", "In Progress", "Review", "QA", "Blocked", "Done", "Won't Do", "Duplicate"]
      .map((name, i) => ({ name, count: 10 - i }));
    vi.mocked(api.ListDashboards).mockResolvedValue([dashboard({ snapshot: snapshot({ byStatus }) })]);
    renderView();
    const panel = await screen.findByRole("region", { name: "My open bugs" });
    const statuses = within(panel).getByRole("table", { name: /status/i });
    expect(within(statuses).getByText("2 more not shown")).toBeInTheDocument();
    expect(within(statuses).queryByText("Duplicate")).not.toBeInTheDocument();
    const types = within(panel).getByRole("table", { name: /type/i });
    expect(within(types).queryByText(/more not shown/)).not.toBeInTheDocument();
  });

  // A connection that cannot read filters is not a person who has starred
  // none, and the view must not word it as one.
  it("reports a connection that cannot read saved filters", async () => {
    vi.mocked(api.ListJiraFilters).mockRejectedValue(new Error("this connection cannot read saved filters"));
    renderView();
    expect(await screen.findByText(/cannot read saved filters/)).toBeInTheDocument();
  });

  // #346: a filter you wrote and never starred used to be missing here
  // altogether. Now that both lists are read, the picker has to say which
  // is which, or a name you do not recognise is indistinguishable from one
  // you wrote.
  it("groups the picker by the filters you own and the ones shared with you", async () => {
    renderView();
    // The select is on screen from the first render, so waiting for it
    // proves nothing. Waiting for an option proves the filters arrived.
    await screen.findByRole("option", { name: "My open bugs" });
    const picker = screen.getByRole("combobox", { name: "Saved filter" });
    const yours = within(picker).getByRole("group", { name: "Your filters" });
    expect(within(yours).getByRole("option", { name: "My open bugs" })).toBeInTheDocument();
    const theirs = within(picker).getByRole("group", { name: "Shared with you" });
    expect(within(theirs).getByRole("option", { name: "Platform this quarter" })).toBeInTheDocument();
    expect(screen.getByText(/Filters you own come first/)).toBeInTheDocument();
  });

  // A Jira with no owned-filter route leaves the scope empty, and a group
  // labelled from a scope nobody read would be a guess on screen. The list
  // stays flat, and the guidance that explains the groups goes with them.
  it("lists the filters flat when the instance cannot say which are yours", async () => {
    vi.mocked(api.ListJiraFilters).mockResolvedValue([
      { id: "10100", name: "My open bugs", jql: "type = Bug", scope: "" },
      { id: "10101", name: "Platform this quarter", jql: "project = PLAT", scope: "" },
    ]);
    renderView();
    await screen.findByRole("option", { name: "My open bugs" });
    const picker = screen.getByRole("combobox", { name: "Saved filter" });
    expect(within(picker).queryAllByRole("group")).toHaveLength(0);
    expect(screen.queryByText(/Filters you own come first/)).not.toBeInTheDocument();
  });

  // One group with nothing in it would be a heading over empty space.
  it("draws only the group that has filters in it", async () => {
    vi.mocked(api.ListJiraFilters).mockResolvedValue([
      { id: "10100", name: "My open bugs", jql: "type = Bug", scope: "owned" },
    ]);
    renderView();
    await screen.findByRole("option", { name: "My open bugs" });
    const picker = screen.getByRole("combobox", { name: "Saved filter" });
    expect(within(picker).getByRole("group", { name: "Your filters" })).toBeInTheDocument();
    expect(within(picker).queryByRole("group", { name: "Shared with you" })).not.toBeInTheDocument();
    // A line explaining the order of two groups, over one group, promises a
    // heading that is not there. This is the live Data Center case: every
    // filter a reader has starred is usually one they wrote (#348).
    expect(screen.queryByText(/Filters you own come first/)).not.toBeInTheDocument();
  });


  // #349: the picker holds what Jira will enumerate, which on Data Center is
  // the starred list alone. A filter nobody starred is reachable only by the
  // id a reader reads off its Jira URL.
  it("pins a filter by the id typed into the box", async () => {
    const user = userEvent.setup();
    renderView();
    await screen.findByRole("region", { name: "My open bugs" });
    await user.type(screen.getByLabelText(/Filter id/), "25475");
    await user.click(screen.getByRole("button", { name: /Add by id/ }));
    await waitFor(() => expect(api.AddDashboardByFilterID).toHaveBeenCalledWith("p1", "25475"));
  });

  // An id nobody can see is the common mistake with this box. It has to be
  // reported where it was typed, and the figures already on screen stay.
  it("reports an id Jira will not resolve and leaves the dashboards alone", async () => {
    const user = userEvent.setup();
    vi.mocked(api.AddDashboardByFilterID).mockRejectedValue(new Error("no filter with id 999999"));
    renderView();
    const panel = await screen.findByRole("region", { name: "My open bugs" });
    await user.type(screen.getByLabelText(/Filter id/), "999999");
    await user.click(screen.getByRole("button", { name: /Add by id/ }));
    expect(await screen.findByText(/no filter with id 999999/)).toBeInTheDocument();
    expect(within(panel).getByText("12")).toBeInTheDocument();
  });

  // The signpost is the whole of what TAM can do with a Jira dashboard: open
  // it. Data Center will not enumerate a dashboard's gadgets, so there is
  // nothing to draw here and nothing is drawn.
  it("opens one of Jira's own dashboards in the browser", async () => {
    const user = userEvent.setup();
    renderView();
    await screen.findByRole("option", { name: "PR Management - IST R&D" });
    await user.selectOptions(screen.getByLabelText(/Jira dashboard/), "25475");
    await user.click(screen.getByRole("button", { name: /Open in Jira/ }));
    expect(api.BrowserOpenURL).toHaveBeenCalledWith("https://jira.example/secure/Dashboard.jspa?selectPageId=25475");
  });

  // A profile with no Jira dashboards it can see, the demo among them, gets
  // no control for them rather than an empty picker.
  it("draws no Jira dashboard picker when there are none to open", async () => {
    vi.mocked(api.ListJiraDashboards).mockResolvedValue([]);
    renderView();
    await screen.findByRole("option", { name: "My open bugs" });
    expect(screen.queryByLabelText(/Jira dashboard/)).not.toBeInTheDocument();
  });

  // Drawing nothing because Jira could not be reached reads as a profile
  // with no dashboards, which is a different fact.
  it("says when Jira's own dashboards could not be read", async () => {
    vi.mocked(api.ListJiraDashboards).mockRejectedValue(new Error("no route to host"));
    renderView();
    expect(await screen.findByText(/Jira dashboards could not be read/)).toBeInTheDocument();
  });

  // #689: the lists come from the last sync. A profile no sync has read them
  // for is told so, not shown an empty picker that reads as no filters.
  it("points at Sync when the saved filters were never synced", async () => {
    vi.mocked(api.ListJiraFilters).mockResolvedValue(null);
    vi.mocked(api.ListJiraDashboards).mockResolvedValue(null);
    renderView();
    expect(await screen.findByText("Saved filters are not synced yet. Use Sync in the topbar.")).toBeInTheDocument();
  });

  it("reads the filter lists again when a sync finishes", async () => {
    const qc = createQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <DialogProvider>
          <ProfileProvider backend={profileBackend}>
            <Loader />
            <DashboardsView />
          </ProfileProvider>
        </DialogProvider>
      </QueryClientProvider>,
    );
    await screen.findByRole("option", { name: "My open bugs" });
    vi.mocked(api.ListJiraFilters).mockResolvedValue([{ id: "10200", name: "Synced since", jql: "project = PLAT", scope: "owned" }]);
    invalidateProfileData(qc, "p1");
    expect(await screen.findByRole("option", { name: "Synced since" })).toBeInTheDocument();
    expect(api.ListJiraDashboards).toHaveBeenCalledTimes(2);
  });
});
