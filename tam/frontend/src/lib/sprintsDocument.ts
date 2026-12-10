import { UNASSIGNED_SPRINT_STATE } from "../api";
import type { ReportDocument, ReportSection, SprintDetail } from "../api";
import { ISSUE_TYPES } from "../api";

// sprintsDocument is the Sprints view as something other than a screen
// (#702): one section per sprint with its dates, goal, state, points and the
// issues the view holds for it.

const STATE_WORD: Record<string, string> = { active: "Active", future: "Future", closed: "Closed" };

const day = (iso: string) => iso.slice(0, 10);

function dates(d: SprintDetail): string {
  if (d.startDate && d.endDate) return `${day(d.startDate)} to ${day(d.endDate)}`;
  if (d.endDate) return `Ends ${day(d.endDate)}`;
  if (d.startDate) return `Starts ${day(d.startDate)}`;
  return "No dates";
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function section(d: SprintDetail): ReportSection {
  const state = d.draft ? "Draft" : (STATE_WORD[d.state] ?? d.state);
  const notes = [
    "Committed is the points the sprint holds now, not what it held when it started. The sprint report has that figure.",
  ];
  if (d.truncated || d.issues.length < d.total) {
    notes.push(`This section lists ${d.issues.length} of ${d.total} issues: the view's card budget stopped it short.`);
  }
  if (d.notSynced > 0) notes.push(`${plural(d.notSynced, "issue", "issues")} TAM has not synced ${d.notSynced === 1 ? "is" : "are"} missing from the counts.`);
  return {
    heading: d.name,
    lines: [
      `State: ${state}`,
      `Dates: ${dates(d)}`,
      d.goal ? `Goal: ${d.goal}` : "No goal set.",
      `Committed ${d.points} points, ${d.donePoints} done. ${d.done} of ${d.total} issues done.`,
    ],
    table: {
      columns: d.issues.length ? ["Key", "Type", "Summary", "Status", "Assignee", "Points"] : [],
      rows: d.issues.map((i) => [
        i.key,
        ISSUE_TYPES.find((t) => t.id === i.type)?.label ?? (i.type || "No type"),
        i.summary,
        i.status,
        i.assignee,
        i.storyPoints == null ? "" : String(i.storyPoints),
      ]),
    },
    notes,
    images: [],
  };
}

// sprintsDocument is null for no sprints. The board's unassigned work is not a
// sprint and is left out.
export function sprintsDocument(title: string, sprints: SprintDetail[]): ReportDocument | null {
  const real = sprints.filter((d) => d.state !== UNASSIGNED_SPRINT_STATE);
  return real.length ? { title, sections: real.map(section) } : null;
}
