import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { LoggedWork, TeamMember } from "../api";
import { TeamWorklog } from "./TeamWorklog";

function entry(key: string, seconds: number, comment = ""): LoggedWork {
  return {
    key,
    summary: "",
    log: { id: key, author: "bob", authorName: "bob", started: "", timeSpent: `${seconds / 3600}h`, seconds, comment, pending: false, pendingId: 0, deleted: false },
  };
}

const members: TeamMember[] = [
  { user: "alice", found: true, problem: "", entries: [entry("PLAT-1", 3600, "triage"), entry("PLAT-2", 1800)] },
  { user: "bob", found: true, problem: "the page has no worklog block", entries: [] },
  { user: "carol", found: false, problem: "", entries: [] },
];

describe("TeamWorklog", () => {
  it("shows each member's total and entries for the week", () => {
    render(<TeamWorklog members={members} loading={false} error={null} onRetry={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "alice" })).toBeTruthy();
    expect(screen.getByText("1h 30m logged this week")).toBeTruthy();
    expect(screen.getByText("PLAT-1")).toBeTruthy();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toContain("PLAT-1 1h triage");
  });

  it("says why a member's page could not be read instead of dropping them", () => {
    render(<TeamWorklog members={members} loading={false} error={null} onRetry={vi.fn()} />);
    expect(screen.getByRole("alert").textContent).toContain("the page has no worklog block");
  });

  it("says when a member has no readable page for the year", () => {
    render(<TeamWorklog members={members} loading={false} error={null} onRetry={vi.fn()} />);
    expect(screen.getByText("No readable worklog page was found for this member.")).toBeTruthy();
  });
});
