import { ISSUE_TYPES } from "../api";
import type { Issue, ReportDocument, ReportSection, VersionSummary } from "../api";
import { releaseDates, releaseStatus } from "./releases";

// releasesDocument is the Releases view as something other than a screen
// (#702): one section per release, with its dates, status and progress and its
// issues grouped by type. Like the sprint report's document, every sentence is
// worded here and nothing downstream words any of it. The Release timeline's
// export (#692) builds its sections with releaseSections too.

export interface ReleaseRow {
  release: VersionSummary;
  issues: Issue[];
}

const NO_TYPE = "No type";
const NO_ISSUES = "No issue TAM holds is in this release.";

const typeLabel = (i: Issue) => ISSUE_TYPES.find((t) => t.id === i.type)?.label ?? (i.type || NO_TYPE);

// byType groups issues by type, the largest group first and a tie by name, the
// order the timeline's own groups use. Within a group the issues are by key.
function byType(issues: Issue[]): [string, Issue[]][] {
  const groups = new Map<string, Issue[]>();
  for (const i of issues) groups.set(typeLabel(i), [...(groups.get(typeLabel(i)) ?? []), i]);
  const list = [...groups].map(([label, group]) => [label, group.sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }))] as [string, Issue[]]);
  return list.sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}

export function releaseSections(rows: ReleaseRow[]): ReportSection[] {
  return rows.map(({ release: v, issues }) => {
    const groups = byType(issues);
    const lines = [`Status: ${releaseStatus(v).label}`, `Dates: ${releaseDates(v)}`, `Progress: ${v.done} of ${v.total} issues done`];
    if (groups.length === 0) lines.push(NO_ISSUES);
    else lines.push(`By type: ${groups.map(([label, g]) => `${label} ${g.length}`).join(", ")}`);
    return {
      heading: v.name,
      lines,
      table: {
        columns: groups.length ? ["Type", "Key", "Summary", "Status"] : [],
        rows: groups.flatMap(([label, g]) => g.map((i) => [label, i.key, i.summary, i.status])),
      },
      notes: [],
      images: [],
    };
  });
}

// releasesDocument is null for no releases, which is what leaves the outputs
// disabled rather than publishing an empty page.
export function releasesDocument(title: string, rows: ReleaseRow[]): ReportDocument | null {
  return rows.length ? { title, sections: releaseSections(rows) } : null;
}
