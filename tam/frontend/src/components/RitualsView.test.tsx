import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { DialogProvider, ProfileProvider, createQueryClient, useProfile } from "@agile-suite/core";
import * as api from "../api";
import { profileBackend } from "../profileBackend";
import {
  CLOSED_EMPTY_SENTENCE, GONE_SENTENCE, NO_SCRUM_BOARD_SENTENCE, UNCONFIGURED_SENTENCE, rootDoneSentence, rootForbiddenSentence,
} from "../lib/ritualText";
import { invalidateProfileData } from "../queries/invalidate";
import { RitualsView } from "./RitualsView";

const announced = vi.hoisted(() => vi.fn());
vi.mock("@agile-suite/core", async () => ({
  ...(await vi.importActual<typeof import("@agile-suite/core")>("@agile-suite/core")),
  announce: announced,
}));

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return {
    ...actual,
    ListProfiles: vi.fn(), GetSettings: vi.fn(), GetConfluenceConfig: vi.fn(), ListBoards: vi.fn(), ListBoardSprints: vi.fn(),
    EnsureSprintRituals: vi.fn(), LastRitualSync: vi.fn(), ResolveRitualConflict: vi.fn(), ForgetRitualPage: vi.fn(),
    CreateDoneAgreement: vi.fn(),
    DeleteRitualDocument: vi.fn(), BrowserOpenURL: vi.fn(),
  };
});

const sync = vi.hoisted(() => ({ running: null as string | null, runRitualsSync: vi.fn(), runRitualRoot: vi.fn() }));
vi.mock("../contexts/SyncContext", () => ({ useSync: () => sync }));

const modal = vi.hoisted(() => ({ openModal: vi.fn() }));
vi.mock("../modals", () => ({ useModal: () => modal }));

// The editor has its own tests; here it only has to show which body and mode
// it was handed. latestEditorProps records the most recent props the mock
// was rendered with so a test can reach into onSaved directly: RitualEditor
// saves on unmount, so a save for the sprint the user just navigated away
// from can resolve after the switch, and the controller-level fix in
// RitualsView for that race (matching boardId, sprintId AND ritualType, not
// ritualType alone) needs a way to fire that late onSaved by hand.
const editorMock = vi.hoisted(() => ({ latest: null as null | { doc: api.RitualDocument; body?: string; readOnly?: boolean; locked?: boolean; onSaved?: (d: api.RitualDocument) => void } }));
vi.mock("./ritual-editor/RitualEditor", () => ({
  RitualEditor: (p: { doc: api.RitualDocument; body?: string; readOnly?: boolean; locked?: boolean; onSaved?: (d: api.RitualDocument) => void }) => {
    editorMock.latest = p;
    return <div data-testid="editor" data-type={p.doc.ritualType} data-readonly={String(!!p.readOnly)} data-locked={String(!!p.locked)}>{p.body ?? p.doc.body}</div>;
  },
}));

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
          <RitualsView />
        </ProfileProvider>
      </DialogProvider>
    </QueryClientProvider>,
  );
}

function docFor(ritualType: string, over: Partial<api.RitualDocument> = {}): api.RitualDocument {
  return {
    profileId: "p1", boardId: 1, sprintId: 14, ritualType, title: `Sprint 14 · ${ritualType}`, body: `<p>${ritualType} body</p>`,
    baseBody: "", pageId: "", version: 0, conflictBody: "", conflictVersion: 0, status: "local",
    updatedAt: "2026-09-14T09:00:00Z", syncedAt: "", ...over,
  };
}
const five = (over: Record<string, Partial<api.RitualDocument>> = {}) =>
  ["_sprint", "planning", "standup", "review", "retro"].map((t) => docFor(t, over[t]));

beforeEach(() => {
  vi.clearAllMocks();
  editorMock.latest = null;
  sync.running = null;
  vi.mocked(api.ListProfiles).mockResolvedValue([{ id: "p1", name: "Acme", jiraUrl: "https://jira.example.com", projectKey: "PLAT", backend: "jira", createdAt: "" }]);
  vi.mocked(api.GetSettings).mockResolvedValue({ defaultProfileId: "p1", theme: "light" });
  vi.mocked(api.GetConfluenceConfig).mockResolvedValue({ baseURL: "https://confluence.example.com", spaceKey: "PLAT", rootPageID: "100" });
  vi.mocked(api.ListBoards).mockResolvedValue([{ id: 1, name: "PLAT board", type: "scrum" }] as api.Board[]);
  vi.mocked(api.ListBoardSprints).mockResolvedValue([
    { id: 13, boardId: 1, name: "Sprint 13", state: "closed", startDate: "", endDate: "", goal: "", completeDate: "" },
    { id: 14, boardId: 1, name: "Sprint 14", state: "active", startDate: "", endDate: "", goal: "", completeDate: "" },
  ] as api.Sprint[]);
  vi.mocked(api.EnsureSprintRituals).mockResolvedValue(five());
  vi.mocked(api.LastRitualSync).mockResolvedValue("");
});

describe("RitualsView", () => {
  it("lists the active sprint's five pages with their statuses and opens Planning", async () => {
    vi.mocked(api.EnsureSprintRituals).mockResolvedValue(five({ review: { status: "conflict" }, retro: { status: "synced" } }));
    renderView();
    const nav = await screen.findByRole("navigation", { name: "Ritual documents" });
    for (const label of ["Overview", "Planning", "Standup", "Review", "Retrospective"]) {
      expect(within(nav).getByRole("button", { name: new RegExp(label) })).toBeInTheDocument();
    }
    expect(within(nav).getByRole("button", { name: /Review/ })).toHaveTextContent("Conflict");
    expect(api.EnsureSprintRituals).toHaveBeenCalledWith("p1", 1, 14);
    expect(screen.getByTestId("editor")).toHaveAttribute("data-type", "planning");
    expect(screen.getByText("Not synced yet · 3 unsynced · 1 conflict")).toBeInTheDocument();
  });

  // #689: boards and sprints come from the cache a sync writes, so a sync
  // that brings a new sprint reaches the picker without reopening the view,
  // and the sprint already open stays open.
  it("picks up a sprint a sync brought, and keeps the one on screen", async () => {
    const qc = createQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <DialogProvider>
          <ProfileProvider backend={profileBackend}>
            <Loader />
            <RitualsView />
          </ProfileProvider>
        </DialogProvider>
      </QueryClientProvider>,
    );
    await screen.findByTestId("editor");
    vi.mocked(api.ListBoardSprints).mockResolvedValue([
      { id: 13, boardId: 1, name: "Sprint 13", state: "closed", startDate: "", endDate: "", goal: "", completeDate: "" },
      { id: 14, boardId: 1, name: "Sprint 14", state: "active", startDate: "", endDate: "", goal: "", completeDate: "" },
      { id: 15, boardId: 1, name: "Sprint 15", state: "future", startDate: "", endDate: "", goal: "", completeDate: "" },
    ] as api.Sprint[]);
    await act(async () => { invalidateProfileData(qc, "p1"); });
    expect(await screen.findByRole("option", { name: "Sprint 15" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Ritual sprint" })).toHaveValue("14");
    expect(api.EnsureSprintRituals).toHaveBeenCalledTimes(1);
  });

  it("keeps editing available without Confluence and says how to sync", async () => {
    vi.mocked(api.GetConfluenceConfig).mockResolvedValue({ baseURL: "", spaceKey: "", rootPageID: "" });
    renderView();
    expect(await screen.findByTestId("editor")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sync rituals" })).toBeDisabled();
    expect(screen.getByText(UNCONFIGURED_SENTENCE)).toBeInTheDocument();
  });

  it("syncs through the lock, reports what happened, and reloads", async () => {
    sync.runRitualsSync.mockResolvedValue({ created: 5, pulled: 0, pushed: 0, conflicts: 0, gone: 0,
      failed: [{ sprintName: "Sprint 14", title: "Sprint 14 · Review", reason: "403 Forbidden" }], syncedAt: "2026-09-14T10:00:00Z" });
    renderView();
    await screen.findByTestId("editor");
    await userEvent.click(screen.getByRole("button", { name: "Sync rituals" }));
    expect(sync.runRitualsSync).toHaveBeenCalledWith(1);
    expect(await screen.findByText("Sync finished: 5 created, 1 failed.")).toBeInTheDocument();
    expect(screen.getByText("403 Forbidden", { exact: false })).toBeInTheDocument();
    await waitFor(() => expect(api.EnsureSprintRituals).toHaveBeenCalledTimes(2));
  });

  it("shows theirs read only, keeps mine, and confirms before taking theirs", async () => {
    vi.mocked(api.EnsureSprintRituals).mockResolvedValue(five({
      planning: { status: "conflict", pageId: "42", version: 1, conflictVersion: 3, conflictBody: "<p>their planning</p>" },
    }));
    renderView();
    const banner = await screen.findByRole("alert");
    expect(banner).toHaveTextContent("Confluence has a newer version (v3). Your local edits are kept until you choose.");

    await userEvent.click(within(banner).getByRole("button", { name: "View theirs" }));
    expect(screen.getByTestId("editor")).toHaveTextContent("their planning");
    expect(screen.getByTestId("editor")).toHaveAttribute("data-readonly", "true");

    await userEvent.click(within(banner).getByRole("button", { name: "Keep mine" }));
    await waitFor(() => expect(api.ResolveRitualConflict).toHaveBeenCalledWith("p1", 1, 14, "planning", "mine"));

    await userEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Take theirs" }));
    const dialog = await screen.findByRole("alertdialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Take theirs" }));
    await waitFor(() => expect(api.ResolveRitualConflict).toHaveBeenCalledWith("p1", 1, 14, "planning", "theirs"));
  });

  it("offers to recreate a page gone from Confluence or remove the local copy", async () => {
    vi.mocked(api.EnsureSprintRituals).mockResolvedValue(five({ planning: { status: "gone", pageId: "42" } }));
    renderView();
    const banner = await screen.findByRole("alert");
    expect(banner).toHaveTextContent(GONE_SENTENCE);
    await userEvent.click(within(banner).getByRole("button", { name: "Recreate on next Sync" }));
    await waitFor(() => expect(api.ForgetRitualPage).toHaveBeenCalledWith("p1", 1, 14, "planning"));
    await userEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Remove local copy" }));
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(api.DeleteRitualDocument).toHaveBeenCalledWith("p1", 1, 14, "planning"));
  });

  it("links a synced page to Confluence", async () => {
    vi.mocked(api.EnsureSprintRituals).mockResolvedValue(five({ planning: { status: "synced", pageId: "42" } }));
    renderView();
    await userEvent.click(await screen.findByRole("button", { name: "Open in Confluence" }));
    expect(api.BrowserOpenURL).toHaveBeenCalledWith("https://confluence.example.com/pages/viewpage.action?pageId=42");
  });

  it("says a closed sprint without pages has none", async () => {
    vi.mocked(api.EnsureSprintRituals).mockImplementation(async (_p, _b, sprintId) => (sprintId === 13 ? [] : five()));
    renderView();
    await screen.findByTestId("editor");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Ritual sprint" }), "13");
    expect(await screen.findByText(CLOSED_EMPTY_SENTENCE)).toBeInTheDocument();
  });

  // A scrum board whose sprints are all drafts, or none yet, used to render
  // nothing under the toolbar (#532).
  it("says when the board has no sprints", async () => {
    vi.mocked(api.ListBoardSprints).mockResolvedValue([]);
    renderView();
    expect(await screen.findByText("This board has no sprints yet, so there are no ritual pages to show.")).toBeInTheDocument();
  });

  it("says when there is no scrum board", async () => {
    vi.mocked(api.ListBoards).mockResolvedValue([{ id: 2, name: "Kanban", type: "kanban" }] as api.Board[]);
    renderView();
    expect(await screen.findByText(NO_SCRUM_BOARD_SENTENCE)).toBeInTheDocument();
  });

  // Controller ruling: onSaved must match boardId, sprintId AND ritualType,
  // not ritualType alone. RitualEditor saves on unmount, so a save begun for
  // sprint 14's Planning page can still be in flight when the user switches
  // to sprint 13; if the resolved save only matched on ritualType it would
  // overwrite sprint 13's Planning document with sprint 14's stale body.
  it("ignores a stale onSaved from a page the sprint switch already left", async () => {
    vi.mocked(api.EnsureSprintRituals).mockImplementation(async (_p, boardId, sprintId) =>
      sprintId === 13
        ? ["_sprint", "planning", "standup", "review", "retro"].map((t) => docFor(t, { sprintId: 13, title: `Sprint 13 · ${t}` }))
        : five(),
    );
    renderView();
    await screen.findByTestId("editor");
    const savedOnSprint14 = editorMock.latest?.onSaved;
    expect(savedOnSprint14).toBeInstanceOf(Function);

    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Ritual sprint" }), "13");
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveAttribute("data-type", "planning"));
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveTextContent(docFor("planning", { sprintId: 13, title: "Sprint 13 · planning" }).body.replace(/<[^>]+>/g, "")));

    // Fire the sprint-14 save's onSaved now, after the switch to sprint 13.
    savedOnSprint14!(docFor("planning", { sprintId: 14, body: "stale" }));

    expect(screen.getByTestId("editor")).toHaveTextContent(
      docFor("planning", { sprintId: 13, title: "Sprint 13 · planning" }).body.replace(/<[^>]+>/g, ""),
    );
    expect(screen.getByTestId("editor")).not.toHaveTextContent("stale");
  });

  // Critical finding: sync() had no staleness guard. Setting sync.running
  // before render (rather than mid-flight, whose reflection in the DOM
  // depends on a React re-render this plain mock object cannot trigger on
  // its own) is the direct way to prove the pickers are disabled whenever
  // the shared lock actually says a rituals sync is running.
  it("disables the board and sprint pickers while a rituals sync is running", async () => {
    vi.mocked(api.ListBoards).mockResolvedValue([
      { id: 1, name: "PLAT board", type: "scrum" }, { id: 2, name: "Second board", type: "scrum" },
    ] as api.Board[]);
    sync.running = "rituals";
    renderView();
    await screen.findByTestId("editor");
    expect(screen.getByRole("combobox", { name: "Ritual board" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Ritual sprint" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Syncing rituals" })).toBeInTheDocument();
    // The editor is locked too: a keystroke typed while the pass runs would
    // otherwise be saved over whatever the pass pulled.
    expect(screen.getByTestId("editor")).toHaveAttribute("data-locked", "true");
  });

  it("leaves the editor unlocked when no rituals sync is running", async () => {
    renderView();
    expect(await screen.findByTestId("editor")).toHaveAttribute("data-locked", "false");
  });

  // The pass is over before the reload remounts the editor on what it
  // brought back, so the lock holds until that reload lands: a keystroke in
  // between would be saved against the version the Sync just replaced.
  it("keeps the editor locked from the press until the documents reload", async () => {
    let resolveSync!: (v: api.RitualSyncResult) => void;
    sync.runRitualsSync.mockImplementation(() => new Promise<api.RitualSyncResult>((resolve) => { resolveSync = resolve; }));
    let resolveReload!: (v: api.RitualDocument[]) => void;
    renderView();
    await screen.findByTestId("editor");
    vi.mocked(api.EnsureSprintRituals).mockImplementationOnce(() => new Promise((resolve) => { resolveReload = resolve; }));
    await userEvent.click(screen.getByRole("button", { name: "Sync rituals" }));
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveAttribute("data-locked", "true"));
    resolveSync({ created: 0, pulled: 1, pushed: 0, conflicts: 0, gone: 0, failed: [], syncedAt: "2026-09-14T10:00:00Z" });
    await waitFor(() => expect(api.EnsureSprintRituals).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId("editor")).toHaveAttribute("data-locked", "true");
    resolveReload(five({ planning: { version: 2, pageId: "42", status: "synced" } }));
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveAttribute("data-locked", "false"));
  });

  it("does not show a failed Sync's error over a sprint switched to while it ran", async () => {
    vi.mocked(api.EnsureSprintRituals).mockImplementation(async (_p, _b, sprintId) =>
      sprintId === 13 ? five({ planning: { sprintId: 13 } }) : five(),
    );
    let rejectSync!: (e: unknown) => void;
    sync.runRitualsSync.mockImplementation(() => new Promise((_resolve, reject) => { rejectSync = reject; }));
    renderView();
    await screen.findByTestId("editor");
    await userEvent.click(screen.getByRole("button", { name: "Sync rituals" }));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Ritual sprint" }), "13");
    await waitFor(() => expect(api.EnsureSprintRituals).toHaveBeenCalledWith("p1", 1, 13));
    rejectSync(new Error("Confluence said no"));
    await waitFor(() => expect(sync.runRitualsSync).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText("Confluence said no")).not.toBeInTheDocument();
  });

  it("does not reload a sprint switched away from after Recreate on next Sync", async () => {
    vi.mocked(api.EnsureSprintRituals).mockImplementation(async (_p, _b, sprintId) =>
      sprintId === 13
        ? ["_sprint", "planning", "standup", "review", "retro"].map((t) => docFor(t, { sprintId: 13, body: `<p>sprint 13 ${t}</p>` }))
        : five({ planning: { status: "gone", pageId: "42" } }),
    );
    let resolveForget!: () => void;
    vi.mocked(api.ForgetRitualPage).mockImplementation(() => new Promise<void>((resolve) => { resolveForget = resolve; }));
    renderView();
    const banner = await screen.findByRole("alert");
    await userEvent.click(within(banner).getByRole("button", { name: "Recreate on next Sync" }));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Ritual sprint" }), "13");
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveTextContent("sprint 13 planning"));
    resolveForget();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByTestId("editor")).toHaveTextContent("sprint 13 planning");
  });

  it("does not link to a Confluence base URL that is not http or https", async () => {
    vi.mocked(api.GetConfluenceConfig).mockResolvedValue({ baseURL: "javascript:alert(1)//", spaceKey: "PLAT", rootPageID: "100" });
    vi.mocked(api.EnsureSprintRituals).mockResolvedValue(five({ planning: { status: "synced", pageId: "42" } }));
    renderView();
    await screen.findByTestId("editor");
    expect(screen.queryByRole("button", { name: "Open in Confluence" })).toBeNull();
  });

  // Critical finding: sync() closed over boardId/sprintId from the render at
  // click time, so a switch made while the request was still in flight had
  // the resolved answer overwrite whatever sprint was now on screen: the
  // result banner, the last-synced line, and the reloaded documents all
  // landed on the sprint the user had already left. This does not set
  // sync.running (a separate, simpler test above covers the pickers'
  // disabled state), so the switch below goes through the picker exactly as
  // a user would drive it once the lock that disables it has released.
  it("answers only for the sprint a Sync was started on, not one switched to while it was in flight", async () => {
    vi.mocked(api.EnsureSprintRituals).mockImplementation(async (_p, _b, sprintId) =>
      sprintId === 13
        ? ["_sprint", "planning", "standup", "review", "retro"].map((t) => docFor(t, { sprintId: 13, title: `Sprint 13 · ${t}` }))
        : five(),
    );
    let resolveSync!: (v: api.RitualSyncResult) => void;
    sync.runRitualsSync.mockImplementation(() => new Promise<api.RitualSyncResult>((resolve) => { resolveSync = resolve; }));

    renderView();
    await screen.findByTestId("editor");

    await userEvent.click(screen.getByRole("button", { name: "Sync rituals" }));
    expect(sync.runRitualsSync).toHaveBeenCalledWith(1);

    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Ritual sprint" }), "13");
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveAttribute("data-type", "planning"));
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveTextContent(
      docFor("planning", { sprintId: 13, title: "Sprint 13 · planning" }).body.replace(/<[^>]+>/g, ""),
    ));

    resolveSync({ created: 5, pulled: 0, pushed: 0, conflicts: 0, gone: 0, failed: [], syncedAt: "2026-09-14T10:00:00Z" });

    // The stale answer must not paint a summary banner over sprint 13, and
    // sprint 13's documents (already shown above) must not be clobbered by
    // a reload keyed to sprint 14.
    await waitFor(() => expect(sync.runRitualsSync).toHaveResolved());
    expect(screen.queryByText(/Sync finished/)).not.toBeInTheDocument();
    expect(screen.getByTestId("editor")).toHaveTextContent(
      docFor("planning", { sprintId: 13, title: "Sprint 13 · planning" }).body.replace(/<[^>]+>/g, ""),
    );
  });

  // Important finding: selected never reset and had no fallback when the
  // current sprint's list lacked that type, which a closed sprint's Ensure
  // (no backfill) makes routine: nav showed no aria-current item and the
  // article pane rendered nothing, with no explanation.
  it("opens the first available document when the selected type is missing from a closed sprint", async () => {
    vi.mocked(api.EnsureSprintRituals).mockImplementation(async (_p, _b, sprintId) =>
      sprintId === 13 ? [docFor("_sprint", { sprintId: 13 }), docFor("standup", { sprintId: 13 })] : five(),
    );
    renderView();
    await screen.findByTestId("editor");
    expect(screen.getByTestId("editor")).toHaveAttribute("data-type", "planning");

    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Ritual sprint" }), "13");
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveAttribute("data-type", "_sprint"));
    const nav = screen.getByRole("navigation", { name: "Ritual documents" });
    expect(within(nav).getByRole("button", { name: /Overview/ })).toHaveAttribute("aria-current", "page");
  });

  // The board's standing done agreement and a sprint's additions to it are the
  // same ritual type with different sprint ids, so they are two documents in
  // one list and the nav has to tell them apart.
  const boardAgreement = docFor("doneagreement", { sprintId: 0, title: "PLAT board · Done agreement", body: "<p>the board's</p>" });

  it("lists the board's done agreement and a sprint's additions as separate documents", async () => {
    vi.mocked(api.EnsureSprintRituals).mockResolvedValue([...five(), boardAgreement, docFor("doneagreement")]);
    renderView();
    const nav = await screen.findByRole("navigation", { name: "Ritual documents" });
    expect(within(nav).getByRole("button", { name: /This sprint's additions/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add a done agreement" })).not.toBeInTheDocument();

    await userEvent.click(within(nav).getByRole("button", { name: /^Done agreement/ }));
    expect(screen.getByTestId("editor")).toHaveTextContent("the board's");
    await userEvent.click(within(nav).getByRole("button", { name: /This sprint's additions/ }));
    expect(screen.getByTestId("editor")).toHaveTextContent("doneagreement body");
  });

  it("asks for the board's agreement, then opens the document it wrote", async () => {
    vi.mocked(api.CreateDoneAgreement).mockResolvedValue(boardAgreement);
    vi.mocked(api.EnsureSprintRituals).mockResolvedValueOnce(five()).mockResolvedValue([...five(), boardAgreement]);
    renderView();
    await screen.findByTestId("editor");
    await userEvent.click(screen.getByRole("button", { name: "Add a done agreement" }));
    expect(api.CreateDoneAgreement).toHaveBeenCalledWith("p1", 1, 0);
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveTextContent("the board's"));
    expect(screen.queryByRole("button", { name: "Add a done agreement" })).not.toBeInTheDocument();
  });

  it("asks for this sprint's additions against the sprint on screen", async () => {
    const additions = docFor("doneagreement", { body: "<p>this sprint only</p>" });
    vi.mocked(api.CreateDoneAgreement).mockResolvedValue(additions);
    vi.mocked(api.EnsureSprintRituals).mockResolvedValueOnce(five()).mockResolvedValue([...five(), additions]);
    renderView();
    await screen.findByTestId("editor");
    await userEvent.click(screen.getByRole("button", { name: "Add this sprint's additions" }));
    expect(api.CreateDoneAgreement).toHaveBeenCalledWith("p1", 1, 14);
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveTextContent("this sprint only"));
  });

  it("shows why a refused done agreement was not written", async () => {
    vi.mocked(api.CreateDoneAgreement).mockRejectedValue(new Error("board 1 is not in this profile's cache, refresh the boards first"));
    renderView();
    await screen.findByTestId("editor");
    await userEvent.click(screen.getByRole("button", { name: "Add a done agreement" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("refresh the boards first")
  });

  const rootMissingResult = (canCreate: boolean): api.RitualSyncResult => ({
    created: 0, pulled: 0, pushed: 0, conflicts: 0, gone: 0, failed: [], syncedAt: "",
    rootMissing: { pageId: "653264152", spaceKey: "TEAM", canCreate, suggestedTitle: "PLAT Rituals" },
  });

  it("opens the root dialog when Sync finds the root missing, then creates it and syncs through the lock", async () => {
    sync.runRitualsSync.mockResolvedValue(rootMissingResult(true));
    sync.runRitualRoot.mockResolvedValue({
      root: { outcome: "created", pageId: "9001", title: "PLAT Rituals", spaceKey: "TEAM", topLevel: true },
      sync: { created: 5, pulled: 0, pushed: 0, conflicts: 0, gone: 0, failed: [], syncedAt: "2026-09-15T10:00:00Z", rootMissing: null },
      syncError: "",
    } satisfies api.RitualRootResult);
    renderView();
    await screen.findByTestId("editor");
    await userEvent.click(screen.getByRole("button", { name: "Sync rituals" }));
    const dialog = await screen.findByRole("dialog", { name: "Rituals root page not found" });
    expect(screen.queryByText(/Sync finished/)).toBeNull();
    expect(api.EnsureSprintRituals).toHaveBeenCalledTimes(1);

    await userEvent.click(within(dialog).getByRole("button", { name: "Create page and sync" }));
    expect(sync.runRitualRoot).toHaveBeenCalledWith(1, "PLAT Rituals", false);
    expect(await screen.findByText("Sync finished: 5 created.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.EnsureSprintRituals).toHaveBeenCalledTimes(2);
    // One announcement: a second announce() replaces the first before it is read.
    const root = { outcome: "created", pageId: "9001", title: "PLAT Rituals", spaceKey: "TEAM", topLevel: true } as const;
    expect(announced).toHaveBeenLastCalledWith(`${rootDoneSentence(root)} Sync finished: 5 created.`);
  });

  it("sends a token that cannot create pages to Profile settings", async () => {
    sync.runRitualsSync.mockResolvedValue(rootMissingResult(false));
    renderView();
    await screen.findByTestId("editor");
    await userEvent.click(screen.getByRole("button", { name: "Sync rituals" }));
    const dialog = await screen.findByRole("dialog", { name: "Rituals root page not found" });
    expect(within(dialog).getByText(rootForbiddenSentence("TEAM"))).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Create page and sync" })).toBeNull();
    await userEvent.click(within(dialog).getByRole("button", { name: "Open Profile settings" }));
    expect(modal.openModal).toHaveBeenCalledWith("profiles");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(sync.runRitualRoot).not.toHaveBeenCalled();
  });

  it("keeps the editor locked while the root is created and until the reload lands", async () => {
    sync.runRitualsSync.mockResolvedValue(rootMissingResult(true));
    let finish: (r: api.RitualRootResult) => void = () => {};
    sync.runRitualRoot.mockImplementation(() => new Promise<api.RitualRootResult>((resolve) => { finish = resolve; }));
    renderView();
    await screen.findByTestId("editor");
    await userEvent.click(screen.getByRole("button", { name: "Sync rituals" }));
    const dialog = await screen.findByRole("dialog", { name: "Rituals root page not found" });
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveAttribute("data-locked", "false"));
    await userEvent.click(within(dialog).getByRole("button", { name: "Create page and sync" }));
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveAttribute("data-locked", "true"));
    await act(async () => {
      finish({
        root: { outcome: "created", pageId: "9001", title: "PLAT Rituals", spaceKey: "TEAM", topLevel: true },
        sync: { created: 5, pulled: 0, pushed: 0, conflicts: 0, gone: 0, failed: [], syncedAt: "2026-09-15T10:00:00Z", rootMissing: null },
        syncError: "",
      });
    });
    await waitFor(() => expect(screen.getByTestId("editor")).toHaveAttribute("data-locked", "false"));
  });
});

describe("RitualsView sidebar", () => {
  // The document list was the only left sidebar in either app that never got
  // the list treatment (#324). XTM's requirements sidebar is the reference: a
  // row is a block that carries its key line and its detail underneath, not a
  // line of text with a chip floating beside it.
  it("gives each document a row that carries its state and when it last synced", async () => {
    vi.mocked(api.EnsureSprintRituals).mockResolvedValue(
      five({ retro: { status: "synced", syncedAt: "2026-09-14T10:00:00Z" } }),
    );
    renderView();
    const nav = await screen.findByRole("navigation", { name: "Ritual documents" });
    const retro = within(nav).getByRole("button", { name: /Retrospective/ });
    expect(retro).toHaveTextContent("Synced");
    // The detail line is what the flat row had no room for.
    expect(retro).toHaveTextContent(/last synced/);
  });

  // A document Confluence has never seen says so rather than showing an empty
  // slot where a date would go.
  it("says a document has never synced instead of leaving the line blank", async () => {
    vi.mocked(api.EnsureSprintRituals).mockResolvedValue(five({}));
    renderView();
    const nav = await screen.findByRole("navigation", { name: "Ritual documents" });
    expect(within(nav).getByRole("button", { name: /Planning/ })).toHaveTextContent(/Not synced/);
  });

  // A project that has accumulated documents offers no way to find one except
  // scrolling, which is the second half of #324.
  it("narrows the list by title", async () => {
    const user = userEvent.setup();
    vi.mocked(api.EnsureSprintRituals).mockResolvedValue(five({}));
    renderView();
    const nav = await screen.findByRole("navigation", { name: "Ritual documents" });
    await user.type(screen.getByRole("searchbox", { name: "Filter documents" }), "retro");
    await waitFor(() => expect(within(nav).queryByRole("button", { name: /Planning/ })).toBeNull());
    expect(within(nav).getByRole("button", { name: /Retrospective/ })).toBeInTheDocument();
  });

  // Matching nothing is a filter result, not an empty project, and the two
  // want different advice.
  it("says when the filter matched nothing", async () => {
    const user = userEvent.setup();
    vi.mocked(api.EnsureSprintRituals).mockResolvedValue(five({}));
    renderView();
    await screen.findByRole("navigation", { name: "Ritual documents" });
    await user.type(screen.getByRole("searchbox", { name: "Filter documents" }), "zzz");
    expect(await screen.findByText(/No documents match/)).toBeInTheDocument();
  });
});
