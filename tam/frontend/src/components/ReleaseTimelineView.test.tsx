import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { DialogProvider, ProfileProvider, createQueryClient, useProfile } from "@agile-suite/core";
import type { CanvasNode } from "@agile-suite/core";
import * as api from "../api";
import type { Issue, VersionSummary } from "../api";
import { profileBackend } from "../profileBackend";
import { ModalProvider } from "../modals";
import { ReleaseTimelineView } from "./ReleaseTimelineView";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return {
    ...actual,
    ListProfiles: vi.fn(),
    GetSettings: vi.fn(),
    SetTheme: vi.fn(),
    SetDefaultProfile: vi.fn(),
    ListVersionSummaries: vi.fn(),
    VersionIssues: vi.fn(),
    ExportReleaseContents: vi.fn().mockResolvedValue("C:/exports/releases.xlsx"),
    GetIssueDetail: vi.fn(),
    ListLinkedTests: vi.fn(),
    ListActivity: vi.fn(),
    GetSubtaskTypeName: vi.fn(),
    ListProjectTypes: vi.fn(),
    ListPriorities: vi.fn(),
    SearchUsers: vi.fn(),
    GetPermissions: vi.fn(),
    ExportReportXLSX: vi.fn().mockResolvedValue("/tmp/timeline.xlsx"),
  };
});
vi.mock("../contexts/SyncContext", () => ({ useSync: () => ({ status: "idle" }) }));

// jsdom has no canvas: the fake lists the boxes it was handed with their
// second label line, and a click on one picks it.
vi.mock("@agile-suite/core/src/g6/G6Canvas", () => ({
  graphImage: vi.fn().mockResolvedValue("data:image/png;base64,AAAA"),
  default: ({ nodes, onSelect }: { nodes: CanvasNode[]; onSelect: (id: string) => void }) => (
    <div data-testid="canvas">
      {nodes.map((n) => (
        <button key={n.id} type="button" onClick={() => onSelect(n.id)}>{`box ${n.label}: ${n.sub}`}</button>
      ))}
    </div>
  ),
}));

function version(over: Partial<VersionSummary>): VersionSummary {
  return {
    id: 10, project: "PLAT", name: "v2.4", description: "", startDate: "", releaseDate: "",
    released: false, archived: false, draft: false, done: 0, total: 0, ...over,
  };
}
function issue(key: string, type: Issue["type"], done: boolean): Issue {
  return {
    key, id: key, project: "PLAT", type, summary: `Summary of ${key}`, status: done ? "Done" : "To Do", statusCategory: done ? "done" : "new",
    statusId: "1", assignee: "", reporter: "", priority: "", labels: [], sprintId: "", sprintName: "", parentKey: "", storyPoints: null,
    rank: "", created: "", updated: "", fixVersions: [9],
  };
}

const SHIPPED = version({ id: 9, name: "v2.3", released: true, releaseDate: "2026-08-15", done: 3, total: 4 });
const LATE = version({ id: 10, name: "v2.4", startDate: "2026-08-16", releaseDate: "2026-09-01" });
const SOMEDAY = version({ id: 11, name: "v3.0" });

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
          <ModalProvider>
            <Loader />
            <ReleaseTimelineView />
          </ModalProvider>
        </ProfileProvider>
      </DialogProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 8, 3, 12, 0, 0));
  vi.clearAllMocks();
  vi.mocked(api.ListProfiles).mockResolvedValue([
    { id: "p1", name: "Acme Platform", jiraUrl: "demo", projectKey: "PLAT", backend: "jira", createdAt: "" },
  ]);
  vi.mocked(api.GetSettings).mockResolvedValue({ defaultProfileId: "p1", theme: "light" });
  vi.mocked(api.ListVersionSummaries).mockResolvedValue([SHIPPED, LATE, SOMEDAY]);
  vi.mocked(api.VersionIssues).mockResolvedValue([
    issue("PLAT-1", "story", true), issue("PLAT-2", "story", true), issue("PLAT-3", "bug", true), issue("PLAT-4", "task", false),
  ]);
  vi.mocked(api.GetPermissions).mockResolvedValue({ project: "PLAT", byProject: {}, names: {} });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("ReleaseTimelineView (#691)", () => {
  it("draws every release on the timeline, overdue said in words, and lists them in the same order", async () => {
    renderView();
    const canvas = await screen.findByTestId("canvas");
    await within(canvas).findByRole("button", { name: "box v2.4: Overdue, due 2026-09-01" });
    expect(within(canvas).getByRole("button", { name: "box v2.3: Released 2026-08-15" })).toBeInTheDocument();
    expect(within(canvas).getByRole("button", { name: "box v3.0: No release date" })).toBeInTheDocument();
    const list = screen.getByRole("table", { name: "Releases" });
    const names = within(list).getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(["v2.3", "v2.4", "v3.0"]);
    expect(within(list).getByRole("button", { name: "v2.4" }).closest("tr")).toHaveTextContent("Overdue");
  });

  it("shows what the picked release implemented, by type with counts, and how many are still open", async () => {
    const user = userEvent.setup();
    renderView();
    const list = await screen.findByRole("table", { name: "Releases" });
    await user.click(await within(list).findByRole("button", { name: "v2.3" }));
    const panel = await screen.findByRole("region", { name: "What v2.3 implemented" });
    expect(await within(panel).findByRole("heading", { name: "Story (2)" })).toBeInTheDocument();
    expect(within(panel).getByRole("heading", { name: "Bug (1)" })).toBeInTheDocument();
    expect(within(panel).getByText("Summary of PLAT-3")).toBeInTheDocument();
    expect(within(panel).queryByText("Summary of PLAT-4")).toBeNull();
    expect(panel).toHaveTextContent("1 issue still open");
    // The order is said once, not over each type's table.
    expect(within(panel).getAllByText(/In Jira rank order/)).toHaveLength(1);
    expect(api.VersionIssues).toHaveBeenCalledWith("p1", 9);
  });

  it("picks a release from its box on the timeline too", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(await screen.findByRole("button", { name: "box v2.4: Overdue, due 2026-09-01" }));
    await screen.findByRole("region", { name: "What v2.4 implemented" });
    expect(api.VersionIssues).toHaveBeenCalledWith("p1", 10);
  });

  it("says how to get releases when none are cached", async () => {
    vi.mocked(api.ListVersionSummaries).mockResolvedValue([]);
    renderView();
    expect(await screen.findByText("No releases cached yet. Use Sync in the topbar.")).toBeInTheDocument();
    expect(screen.queryByTestId("canvas")).toBeNull();
  });
});

it("shows release contents grouped by Jira status with expandable issue rows", async () => {
  renderView();
  await userEvent.click(screen.getByRole("button", { name: "Release contents" }));
  const release = await screen.findByRole("article", { name: "v2.4" });
  expect(screen.getAllByRole("article").map((card) => card.getAttribute("aria-label"))).toEqual(["v2.4", "v2.3", "v3.0"]);
  const older = screen.getByRole("article", { name: "v2.3" });
  expect(within(older).getByRole("button", { name: /v2.3/ })).toHaveAttribute("aria-expanded", "false");
  expect(await within(release).findByText("To Do (1)")).toBeVisible();
  expect(within(release).getByRole("button", { name: "PLAT-4 Summary of PLAT-4" })).toBeVisible();
  expect(within(release).queryByRole("button", { name: /PLAT-1/ })).toBeNull();
  await userEvent.click(within(release).getByText("Done (3)"));
  expect(within(release).getByRole("button", { name: "PLAT-1 Summary of PLAT-1" })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Export to Excel" }));
  await screen.findByText("C:/exports/releases.xlsx", { exact: false });
  const [, document] = vi.mocked(api.ExportReleaseContents).mock.calls[0];
  expect(document.map((row) => row.name)).toEqual(["v2.4", "v2.3", "v3.0"]);
  expect(document[0].groups.map((group) => [group.status, group.issues.map((issue) => issue.key)])).toEqual([
    ["To Do", ["PLAT-4"]],
    ["Done", ["PLAT-1", "PLAT-2", "PLAT-3"]],
  ]);
  expect(vi.mocked(api.VersionIssues).mock.calls.map(([, id]) => id)).toEqual(expect.arrayContaining([9, 10, 11]));

});

it("exports the timeline as a picture and one section per release, with each one's issues", async () => {
  renderView();
  await userEvent.click(await screen.findByRole("button", { name: "Export a spreadsheet" }));
  await waitFor(() => expect(api.ExportReportXLSX).toHaveBeenCalled());
  const [kind, doc] = vi.mocked(api.ExportReportXLSX).mock.calls[0];
  expect(kind).toBe("release-timeline");
  expect(doc.sections.map((s) => s.heading)).toEqual(["Timeline", "v2.3", "v2.4", "v3.0"]);
  expect(doc.sections[0].images.map((i) => i.data)).toEqual(["AAAA"]);
  expect(doc.sections[2].lines[1]).toBe("Dates: 2026-08-16 to 2026-09-01");
  expect(vi.mocked(api.VersionIssues).mock.calls.map(([, id]) => id)).toEqual(expect.arrayContaining([9, 10, 11]));
});
