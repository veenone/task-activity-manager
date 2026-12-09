import type { Issue, VersionSummary } from "../api";
import { releaseDateLabel, releaseState } from "./releaseTimeline";

export function orderReleaseContents(releases: VersionSummary[]) {
  return [...releases].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || a.name.localeCompare(b.name));
}

export function releaseContentsState(release: VersionSummary, today: string) {
  return [
    releaseDateLabel(release, releaseState(release, today)),
    release.draft && "Draft",
    release.archived && "Archived",
  ].filter(Boolean).join(" · ");
}

export function groupReleaseIssues(issues: Issue[]) {
  const groups = new Map<string, Issue[]>();
  for (const issue of issues) {
    const status = issue.status || "Unknown status";
    const group = groups.get(status);
    if (group) group.push(issue);
    else groups.set(status, [issue]);
  }
  const done = (group: Issue[]) => Number(group.every((issue) => issue.statusCategory === "done"));
  return [...groups].sort(([, a], [, b]) => done(a) - done(b));
}
