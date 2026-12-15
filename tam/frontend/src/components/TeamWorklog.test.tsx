import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { LoggedWork, TeamMember } from "../api";
import { TeamWorklog } from "./TeamWorklog";

function entry(key: string, seconds: number, comment = "", started = ""): LoggedWork {
  return {
    key,
    summary: "",
    log: { id: key, author: "bob", authorName: "bob", started, timeSpent: `${seconds / 3600}h`, seconds, comment, pending: false, pendingId: 0, deleted: false },
  };
}

const members: TeamMember[] = [
  { user: "alice", found: true, problem: "", entries: [entry("PLAT-1", 3600, "triage", "2026-11-16T09:00:00.000+0700"), entry("PLAT-2", 1800, "", "2026-11-17T09:00:00.000+0700")] },
  { user: "bob", found: true, problem: "the page has no worklog block", entries: [] },
  { user: "carol", found: false, problem: "", entries: [] },
];

// The week of Monday 16 November, read on the Wednesday, against eight hours.
const week = {
  days: ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22"],
  today: "2026-11-18",
  target: 8 * 3600,
};

describe("TeamWorklog", () => {
  it("puts each member's time under the day it was logged on, with the week's sum", () => {
    render(<TeamWorklog {...week} members={members} loading={false} error={null} onRetry={vi.fn()} />);
    const cells = within(screen.getByRole("row", { name: /alice/ })).getAllByRole("cell").map((c) => c.textContent);
    // Wednesday is today, so it is not short yet and says nothing.
    expect(cells).toEqual(["1h", "30m", "", "", "", "", "", "1h 30m"]);
  });

  it("leaves the days blank for a member whose page was not read, rather than calling them empty", () => {
    render(<TeamWorklog {...week} members={members} loading={false} error={null} onRetry={vi.fn()} />);
    const cells = within(screen.getByRole("row", { name: /carol/ })).getAllByRole("cell").map((c) => c.textContent);
    expect(cells).toEqual(["", "", "", "", "", "", "", ""]);
  });

  it("keeps a member's entries folded until they are asked for", async () => {
    render(<TeamWorklog {...week} members={members} loading={false} error={null} onRetry={vi.fn()} />);
    expect(screen.queryByText("PLAT-1")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Show alice's entries" }));
    expect(screen.getByText("PLAT-1")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Hide alice's entries" }));
    expect(screen.queryByText("PLAT-1")).toBeNull();
  });

  it("says there is no team when the synced issues name no assignee", () => {
    render(<TeamWorklog {...week} members={[]} loading={false} error={null} onRetry={vi.fn()} />);
    expect(screen.getByText("No assignee was found in the synced issues, so there is no team to read.")).toBeTruthy();
  });

  it("shows each member's total and entries for the week", async () => {
    render(<TeamWorklog {...week} members={members} loading={false} error={null} onRetry={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "alice" })).toBeTruthy();
    expect(screen.getByText("1h 30m logged this week")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Show alice's entries" }));
    expect(screen.getByText("PLAT-1")).toBeTruthy();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toContain("PLAT-1 1h triage");
  });

  it("says why a member's page could not be read instead of dropping them", () => {
    render(<TeamWorklog {...week} members={members} loading={false} error={null} onRetry={vi.fn()} />);
    expect(screen.getByRole("alert").textContent).toContain("the page has no worklog block");
  });

  it("says when a member has no readable page for the year", () => {
    render(<TeamWorklog {...week} members={members} loading={false} error={null} onRetry={vi.fn()} />);
    expect(screen.getByText("No readable worklog page was found for this member.")).toBeTruthy();
  });
});
