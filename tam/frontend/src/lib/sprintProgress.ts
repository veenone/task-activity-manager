// What a sprint row says about its calendar and its work, as words and one
// bar, and the caveats the Sprints view prints under its tree. Pure, so the
// row, its accessible name and the tests all read the same sentences.
import type { BarTone } from "@agile-suite/core";
import type { SprintDetail } from "../api";
import { MAX_CARDS_PER_VIEW, UNASSIGNED_SPRINT_STATE } from "../api";
import { plural, points, sprintDates, sprintRelative } from "./format";
import { rowIdOf } from "./sprintRows";

// UNREAD is what a closed sprint says before the backfill has reached it. A
// bar at zero would say the sprint held nothing, which is a different claim.
const UNREAD = "cards not read yet";

export interface SprintBar {
  value: number;
  max: number;
  // marker is today, 0 to 1 through the sprint's calendar, on a running
  // sprint only. The "Day 6 of 15" beside the bar says the same in words.
  marker?: number;
  tone: BarTone;
}

export interface SprintProgressView {
  // figures are the phrases drawn beside the bar, most important first.
  figures: string[];
  bar?: SprintBar;
}

// sprintWhen is the row's calendar line: the dates, then where today falls,
// then the days left while a sprint is inside its range. The board's own
// work has no calendar and says nothing.
export function sprintWhen(detail: SprintDetail, now: Date = new Date()): string[] {
  if (detail.state === UNASSIGNED_SPRINT_STATE) return [];
  const timing = sprintRelative(detail, now);
  // trailing is "9 days left" inside the range and the sprint's length
  // otherwise, and the length is what the dates already say.
  const left = timing.trailing.endsWith("left") ? timing.trailing : "";
  return [sprintDates(detail) || "no dates", timing.label, left].filter(Boolean);
}

function size(cards: number, pts: number): string {
  return plural(cards, "card", "cards") + (pts > 0 ? `, ${points(pts)} pts` : "");
}

// sprintProgress is what a sprint holds and how much of it is done.
//
// Points lead when anything is estimated, because points are what a sprint
// is planned in; cards follow so a reader still sees the count. Nothing is
// called "committed": the figures describe the sprint as the cache holds it
// now, not as it stood when it started. For the same reason a closed sprint
// says nothing about work left, since done is each card's status today and
// the sprint report is where the close-time answer lives.
export function sprintProgress(detail: SprintDetail, now: Date = new Date()): SprintProgressView {
  if (detail.state === UNASSIGNED_SPRINT_STATE) return { figures: [size(detail.total, detail.points)] };
  if (detail.state === "closed" && !detail.membershipCached) return { figures: [UNREAD] };
  if (detail.total === 0) return { figures: [plural(0, "card", "cards")] };
  if (detail.state === "future") return { figures: [`${size(detail.total, detail.points)} planned`] };

  const closed = detail.state === "closed";
  const elapsed = sprintRelative(detail, now).elapsed;
  const bar = (value: number, max: number): SprintBar => ({
    value, max,
    marker: !closed && elapsed >= 0 ? elapsed : undefined,
    tone: closed ? "muted" : "points",
  });
  if (detail.points > 0) {
    return {
      figures: [
        `${points(detail.donePoints)} of ${points(detail.points)} pts done`,
        closed ? "" : `${points(detail.points - detail.donePoints)} pts left`,
        `${detail.done} of ${detail.total} cards`,
      ].filter(Boolean),
      bar: bar(detail.donePoints, detail.points),
    };
  }
  return {
    figures: [`${detail.done} of ${detail.total} cards done`, closed ? "" : `${detail.total - detail.done} left`].filter(Boolean),
    bar: bar(detail.done, detail.total),
  };
}

// sprintNotes are the caveats on the figures above, one sentence each and
// named by sprint, for the footer under the tree. drawn is how many cards
// each sprint held before the view filtered it, by row id; the card-budget
// note is about the read stopping short, so the filter's own choice must not
// count into it.
export function sprintNotes(details: SprintDetail[], drawn?: ReadonlyMap<string, number>): string[] {
  const notes: string[] = [];
  for (const d of details) {
    const notDrawn = d.total - (drawn?.get(rowIdOf(d)) ?? d.issues.length);
    if (notDrawn > 0) {
      notes.push(`${d.name}: ${notDrawn} more ${notDrawn === 1 ? "card is" : "cards are"} in this sprint than the view draws. The read stops at ${MAX_CARDS_PER_VIEW.toLocaleString()} cards across every sprint together.`);
    }
    if (d.notSynced > 0) {
      notes.push(`${d.name}: ${plural(d.notSynced, "card", "cards")} in this sprint ${d.notSynced === 1 ? "has" : "have"} not been synced, so the figures above leave ${d.notSynced === 1 ? "it" : "them"} out.`);
    }
  }
  return notes;
}
