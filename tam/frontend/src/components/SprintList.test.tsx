import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Issue, SprintDetail } from "../api";
import { SprintList } from "./SprintList";
import { issueOrder, rowIdOf } from "../lib/sprintRows";
import { leadDepth, leadSlotText } from "../test/rowLead";

function issue(over: Partial<Issue>): Issue {
  return {
    key: "PLAT-1", id: "1", project: "PLAT", type: "task", summary: "x", status: "To Do", statusId: "1",
    assignee: "", reporter: "", priority: "", labels: [], sprintId: "12", sprintName: "Sprint 12",
    parentKey: "", storyPoints: null, rank: "", created: "", updated: "",
    ...over,
  };
}

function detail(over: Partial<SprintDetail>): SprintDetail {
  const base: SprintDetail = {
    id: 12, boardId: 1, name: "Sprint 12", state: "active",
    startDate: "2026-08-29T09:00:00Z", endDate: "2026-09-12T09:00:00Z", goal: "Ship checkout",
    issues: [], total: 0, done: 0, points: 0, donePoints: 0,
    membershipCached: true, notSynced: 0, truncated: false,
    ...over,
  };
  // Total defaults to what was handed in, so a fixture only says so when it
  // is testing the case where the two differ.
  return over.total === undefined ? { ...base, total: base.issues.length } : base;
}

const PROMO = issue({ key: "PLAT-412", summary: "Apply promo code", assignee: "R. Anand", storyPoints: 8 });
const KEYS = issue({ key: "PLAT-409", summary: "Rotate the gateway keys", assignee: "M. Ortiz", storyPoints: 2 });
const RETRO = issue({ key: "PLAT-347", summary: "Write retro notes" });

const ACTIVE = detail({ issues: [PROMO, KEYS, RETRO] });
const FUTURE = detail({ id: 13, name: "Sprint 13", state: "future", goal: "", issues: [issue({ key: "PLAT-500" })] });
const BACKLOG = detail({
  id: 0, name: "Board backlog", state: "unassigned", startDate: "", endDate: "", goal: "",
  issues: [issue({ key: "PLAT-900", summary: "Unscheduled" })],
});

function renderList(details: SprintDetail[] = [ACTIVE, FUTURE, BACKLOG], over: Record<string, unknown> = {}) {
  const on = {
    onSelect: vi.fn(), onCheck: vi.fn(), onExtend: vi.fn(), onClearTo: vi.fn(),
    onStart: vi.fn(), onComplete: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(),
  };
  render(
    <SprintList
      details={details}
      selectedKey=""
      checked={new Set()}
      movedRowId=""
      busyRowId=""
      {...on}
      {...over}
    />,
  );
  return on;
}

describe("SprintList", () => {
  it("nests a subtask under its parent across assignees and navigates back to the parent", async () => {
    const user = userEvent.setup();
    const child = issue({ key: "TAM-NEW-1", type: "subtask", parentKey: PROMO.key, summary: "Wire input", assignee: "Other owner", draft: true });
    const on = renderList([detail({ issues: [child, KEYS, PROMO] })]);
    const parent = await screen.findByRole("treeitem", { name: `${PROMO.key} ${PROMO.summary}` });
    const subtask = screen.getByRole("treeitem", { name: "TAM-NEW-1 Wire input" });
    expect(parent.nextElementSibling).toBe(subtask);
    expect(subtask).toHaveAttribute("aria-level", "3");
    expect(within(subtask).getByText("Other owner")).toBeInTheDocument();
    await user.click(subtask);
    expect(on.onSelect).toHaveBeenCalledWith(child.key);
    await user.keyboard("{ArrowLeft}");
    expect(parent).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.queryByRole("treeitem", { name: "TAM-NEW-1 Wire input" })).not.toBeInTheDocument();
    expect(parent).toHaveAttribute("aria-expanded", "false");
    // Board order puts PLAT-409 above the parent, and the collapsed subtask
    // is no longer a stop between them.
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("treeitem", { name: `${KEYS.key} ${KEYS.summary}` })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: `Expand subtasks of ${PROMO.key}` }));
    expect(screen.getByRole("treeitem", { name: "TAM-NEW-1 Wire input" })).toBeInTheDocument();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("treeitem", { name: "TAM-NEW-1 Wire input" })).toHaveFocus();
    expect(issueOrder([detail({ issues: [child, KEYS, PROMO] })], new Set([PROMO.key])).get(rowIdOf(ACTIVE))).not.toContain(child.key);
  });
  it("leads every card of a family the same way and keeps the subtask's owner out of the clip", async () => {
    const child = issue({ key: "TAM-NEW-1", type: "subtask", parentKey: PROMO.key, assignee: "Other owner", summary: "Wire input" });
    const stray = issue({ key: "TAM-NEW-2", type: "subtask", parentKey: "PLAT-901", summary: "Retire the gateway" });
    renderList([detail({ issues: [PROMO, child, KEYS, stray] })]);
    const rowOf = async (name: string) => await screen.findByRole("treeitem", { name });
    const parent = await rowOf(`${PROMO.key} ${PROMO.summary}`);
    const childless = await rowOf(`${KEYS.key} ${KEYS.summary}`);
    const subtask = await rowOf("TAM-NEW-1 Wire input");
    const strayRow = await rowOf("TAM-NEW-2 Retire the gateway");
    expect(leadSlotText(parent)).toBe("▾ 1");
    expect(leadSlotText(childless)).toBe("");
    expect(leadDepth(childless)).toBe(leadDepth(parent));
    expect(leadDepth(subtask)).toBeGreaterThan(leadDepth(parent));
    // The owner used to sit inside the cell that clips, after a summary
    // long enough to fill it, so it was never on screen. It is a sibling of
    // the text now: the summary is the only part that clips.
    const owner = within(subtask).getByText("Other owner");
    expect(owner.closest(".row-summary-text")).toBeNull();
    expect(within(subtask).getByText("Wire input")).toHaveClass("row-summary-text");
    expect(within(strayRow).getByText("Parent not shown")).toBeInTheDocument();
    expect(strayRow).toHaveAttribute("aria-level", "3");
  });

  it("opens the active sprint and leaves every other one closed", async () => {
    renderList();
    // A board carries every sprint it has ever run, so opening what has not
    // been seen before would open the whole of last quarter.
    expect(await screen.findByText("Apply promo code")).toBeInTheDocument();
    expect(screen.queryByText("PLAT-500")).not.toBeInTheDocument();
    expect(screen.queryByText("Unscheduled")).not.toBeInTheDocument();
  });

  it("closes a sprint with Enter and reopens it with a click, the same toggle", async () => {
    const user = userEvent.setup();
    renderList();
    await screen.findByText("Apply promo code");
    const sprint = screen
      .getAllByRole("treeitem")
      .find((row) => row.getAttribute("aria-expanded") === "true")!;
    sprint.focus();
    await user.keyboard("{Enter}");
    expect(screen.queryByText("Apply promo code")).not.toBeInTheDocument();
    await user.click(sprint);
    expect(await screen.findByText("Apply promo code")).toBeInTheDocument();
  });

  it("draws an open sprint's goal once, on its row, and not again above its cards", async () => {
    renderList();
    const group = await screen.findByRole("group");
    expect(screen.getAllByText("Ship checkout")).toHaveLength(1);
    expect(within(group).queryByText("Ship checkout")).not.toBeInTheDocument();
  });

  it("gives every card its own owner and draws no band headings or per-person counts", async () => {
    renderList();
    const group = await screen.findByRole("group");
    // The assignee bands made the tree three levels deep under a sprint and
    // printed a count per person beside the sprint's own. Each card says who
    // owns it instead, the way a Backlog row does, "-" for nobody.
    expect(within(screen.getByRole("treeitem", { name: "PLAT-412 Apply promo code" })).getByText("R. Anand")).toBeInTheDocument();
    expect(screen.getByRole("treeitem", { name: "PLAT-347 Write retro notes" }).querySelector(".sprint-cell-assignee")).toHaveTextContent(/^-$/);
    expect(group.querySelector(".sprint-group")).toBeNull();
    expect(within(group).queryByText(/\d+ cards?\b/)).not.toBeInTheDocument();
  });

  it("draws the cards in board order rather than regrouped by owner", async () => {
    renderList([detail({ issues: [RETRO, KEYS, PROMO] })]);
    const group = await screen.findByRole("group");
    expect(within(group).getAllByRole("treeitem").map((r) => r.getAttribute("data-tree-key"))).toEqual([
      "PLAT-347", "PLAT-409", "PLAT-412",
    ]);
  });

  it("checks a card with Space and selects one with Enter", async () => {
    const user = userEvent.setup();
    const on = renderList();
    const row = await screen.findByRole("treeitem", { name: "PLAT-412 Apply promo code" });
    row.focus();
    await user.keyboard(" ");
    expect(on.onCheck).toHaveBeenCalledWith("PLAT-412");
    expect(on.onSelect).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(on.onSelect).toHaveBeenCalledWith("PLAT-412");
  });

  it("extends a shift gesture inside the sprint it was made in", async () => {
    const user = userEvent.setup();
    const on = renderList();
    const row = await screen.findByRole("treeitem", { name: "PLAT-409 Rotate the gateway keys" });
    await user.keyboard("{Shift>}");
    await user.click(row);
    await user.keyboard("{/Shift}");
    // The scope travels with the gesture, which is what keeps a run from
    // crossing into another sprint: the selection measures it against that
    // sprint's own list of keys and nothing else.
    expect(on.onExtend).toHaveBeenCalledWith("PLAT-409", rowIdOf(ACTIVE));
    expect(on.onSelect).not.toHaveBeenCalled();
  });

  it("says how much of a sprint it did not draw, counting what the sprint holds", async () => {
    // The read spends one card budget across every sprint together, so a
    // sprint whose share ran out draws fewer cards than it counted.
    // The note sits under the tree, not inside it: a caveat is not a card,
    // and the tree is what the keyboard walks.
    renderList([detail({ issues: [PROMO], total: 40, truncated: true })]);
    const note = await screen.findByText(/Sprint 12: 39 more cards are in this sprint than the view draws/);
    expect(note.closest("[role='tree']")).toBeNull();
  });

  it("says when a sprint holds keys the cache does not, which is a different gap", async () => {
    renderList([detail({ issues: [PROMO], notSynced: 3 })]);
    const note = await screen.findByText(/Sprint 12: 3 cards in this sprint have not been synced/);
    expect(note.closest("[role='tree']")).toBeNull();
  });

  it("says a closed sprint has not been read yet rather than calling it empty", async () => {
    const user = userEvent.setup();
    renderList([detail({ id: 11, name: "Sprint 11", state: "closed", issues: [], membershipCached: false })]);
    await user.click(await screen.findByRole("treeitem", { name: /^Sprint 11, Closed/ }));
    // The cards are coming now: the sync reads a closed sprint's membership
    // once and keeps it, so the empty list is a fact about this cache and
    // not about the sprint.
    expect(screen.getByText(/have not been read yet/)).toBeInTheDocument();
    expect(screen.queryByText(/whatever the sprint held/)).not.toBeInTheDocument();
  });

  it("keeps every sprint's row id out of the keys a fill can send", () => {
    // lib/boardSelection's extend slices the order list without looking at
    // what is in it, so a sprint id that could pass for an issue key would
    // end up checked and then sent to Go as one.
    const order = issueOrder([ACTIVE, BACKLOG]);
    expect([...order.values()].flat()).toEqual(["PLAT-412", "PLAT-409", "PLAT-347", "PLAT-900"]);
    expect(rowIdOf(ACTIVE)).toBe("sprint:12");
    expect(rowIdOf(BACKLOG)).toBe("sprint:unassigned");
  });

  it("draws the board's own work last, as a node that is not a sprint", async () => {
    renderList();
    const items = screen.getAllByRole("treeitem").map((i) => i.getAttribute("aria-label"));
    // The row's name carries what it draws, so this checks which node is
    // last rather than the whole label.
    expect(items[items.length - 1]).toMatch(/^Board backlog,/);
    const backlog = screen.getByRole("treeitem", { name: /^Board backlog/ });
    expect(within(backlog).queryByRole("button")).not.toBeInTheDocument();
  });
});
