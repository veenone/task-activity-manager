// The words and the bar a sprint row draws about its calendar and its work.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SprintDetail } from "../api";
import { MAX_CARDS_PER_VIEW } from "../api";
import { calendarDay } from "./format";
import { sprintNotes, sprintProgress, sprintWhen } from "./sprintProgress";

// A civil-day clock, for the reason SprintRow.test gives: a sprint's dates
// are read as days, so "now" has to be one too or a runner far from UTC
// reads the row a day out.
const PINNED = new Date(2026, 8, 3, 12, 0, 0);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(PINNED);
});
afterEach(() => {
  vi.useRealTimers();
});

function detail(over: Partial<SprintDetail> = {}): SprintDetail {
  return {
    id: 12, boardId: 1, name: "Sprint 12", state: "active",
    startDate: "2026-08-29T09:00:00Z", endDate: "2026-09-12T09:00:00Z", goal: "Ship checkout",
    issues: [], total: 14, done: 8, points: 34, donePoints: 21,
    membershipCached: true, notSynced: 0, truncated: false,
    ...over,
  };
}

const DATES = `${calendarDay("2026-08-29")} to ${calendarDay("2026-09-12")}`;

describe("sprintWhen", () => {
  it("puts the dates first and then the days left in a running sprint", () => {
    expect(sprintWhen(detail())).toEqual([DATES, "Day 6 of 15", "9 days left"]);
  });

  it("says how far past its end a sprint nobody closed has run, and nothing about days left", () => {
    vi.setSystemTime(new Date(2026, 8, 14, 12, 0, 0));
    expect(sprintWhen(detail())).toEqual([DATES, "2 days over"]);
  });

  it("says when a planned sprint starts", () => {
    const planned = detail({ state: "future", startDate: "2026-09-14T09:00:00Z", endDate: "2026-09-28T09:00:00Z" });
    expect(sprintWhen(planned)).toEqual([`${calendarDay("2026-09-14")} to ${calendarDay("2026-09-28")}`, "Starts in 11 days"]);
  });

  it("says no dates for a sprint Jira has not scheduled", () => {
    expect(sprintWhen(detail({ state: "future", startDate: "", endDate: "" }))).toEqual(["no dates"]);
  });

  it("says nothing for the board's own work, which has no calendar", () => {
    expect(sprintWhen(detail({ state: "unassigned", startDate: "", endDate: "" }))).toEqual([]);
  });

  it("reads the same at either end of the same local day", () => {
    vi.setSystemTime(new Date(2026, 8, 3, 0, 0, 1));
    const early = sprintWhen(detail());
    vi.setSystemTime(new Date(2026, 8, 3, 23, 59, 59));
    expect(sprintWhen(detail())).toEqual(early);
  });
});

describe("sprintProgress", () => {
  it("leads with points done, then points left, then the card count, over a bar marked with today", () => {
    const p = sprintProgress(detail());
    expect(p.figures).toEqual(["21 of 34 pts done", "13 pts left", "8 of 14 cards"]);
    expect(p.bar).toEqual({ value: 21, max: 34, marker: 6 / 15, tone: "points" });
  });

  it("counts cards when nothing in the sprint is estimated", () => {
    const p = sprintProgress(detail({ points: 0, donePoints: 0 }));
    expect(p.figures).toEqual(["8 of 14 cards done", "6 left"]);
    expect(p.bar).toEqual({ value: 8, max: 14, marker: 6 / 15, tone: "points" });
  });

  it("does not claim work is left in a closed sprint, and greys its bar", () => {
    // done is each card's status today, so what a closed sprint "has left"
    // is not what it left behind at close; the sprint report answers that.
    const p = sprintProgress(detail({ state: "closed" }));
    expect(p.figures).toEqual(["21 of 34 pts done", "8 of 14 cards"]);
    expect(p.bar).toEqual({ value: 21, max: 34, marker: undefined, tone: "muted" });
  });

  it("says what a planned sprint holds and draws no bar for work not started", () => {
    const p = sprintProgress(detail({ state: "future", done: 0, donePoints: 0 }));
    expect(p.figures).toEqual(["14 cards, 34 pts planned"]);
    expect(p.bar).toBeUndefined();
  });

  it("says a closed sprint has not been read rather than calling it empty", () => {
    const p = sprintProgress(detail({ state: "closed", membershipCached: false, total: 0, done: 0, points: 0, donePoints: 0 }));
    expect(p.figures).toEqual(["cards not read yet"]);
    expect(p.bar).toBeUndefined();
  });

  it("counts a sprint that holds nothing rather than drawing progress in it", () => {
    const p = sprintProgress(detail({ total: 0, done: 0, points: 0, donePoints: 0 }));
    expect(p.figures).toEqual(["0 cards"]);
    expect(p.bar).toBeUndefined();
  });

  it("counts the board's own work without a bar", () => {
    const p = sprintProgress(detail({ state: "unassigned", startDate: "", endDate: "" }));
    expect(p.figures).toEqual(["14 cards, 34 pts"]);
    expect(p.bar).toBeUndefined();
  });

  it("draws no today line on a running sprint whose dates it cannot read", () => {
    expect(sprintProgress(detail({ startDate: "", endDate: "" })).bar?.marker).toBeUndefined();
  });
});

describe("sprintNotes", () => {
  it("names the sprint each caveat is about, in list order", () => {
    const notes = sprintNotes(
      [
        detail({ total: 40, issues: [] }),
        detail({ id: 13, name: "Sprint 13", state: "future", total: 0, notSynced: 3 }),
      ],
      new Map([["sprint:12", 1]]),
    );
    expect(notes).toEqual([
      `Sprint 12: 39 more cards are in this sprint than the view draws. The read stops at ${MAX_CARDS_PER_VIEW.toLocaleString()} cards across every sprint together.`,
      "Sprint 13: 3 cards in this sprint have not been synced, so the figures above leave them out.",
    ]);
  });

  it("has nothing to say about a sprint the view drew whole", () => {
    expect(sprintNotes([detail({ total: 0 })])).toEqual([]);
  });
});
