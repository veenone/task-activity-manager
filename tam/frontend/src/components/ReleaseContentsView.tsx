import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import type { CanvasEdge, CanvasNode } from "@agile-suite/core";
import type { Issue, VersionSummary } from "../api";
import { releaseDateLabel, releaseState } from "../lib/releaseTimeline";
import { useVersionIssues } from "../queries/releases";

const G6Canvas = lazy(() => import("@agile-suite/core/src/g6/G6Canvas"));
const MARKER_X = 14;
const MARKER_Y = 22;
const ignoreSelection = () => {};

function StatusGroup({ status, issues, onIssue }: {
  status: string;
  issues: Issue[];
  onIssue: (issue: Issue) => void;
}) {
  const [expanded, setExpanded] = useState(() => issues.some((issue) => issue.statusCategory !== "done"));
  return (
    <div className="release-contents-group">
      <button type="button" className="btn btn-ghost" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {status} ({issues.length})
      </button>
      {expanded && (
        <ul className="release-contents-issues">
          {issues.map((issue) => (
            <li key={issue.key}>
              <button type="button" className="btn btn-ghost release-contents-issue" onClick={() => onIssue(issue)}>
                <strong>{issue.key}</strong>{" "}{issue.summary}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReleaseIssues({ profileId, id, onIssue }: {
  profileId: string;
  id: number;
  onIssue: (issue: Issue) => void;
}) {
  const query = useVersionIssues(profileId, id);
  if (query.isError) return (
    <p className="error-text">
      Could not load the release issues.{" "}
      <button type="button" className="btn" onClick={() => void query.refetch()}>Retry</button>
    </p>
  );
  if (query.isPending) return <p className="muted">Loading release issues</p>;
  const groups = new Map<string, Issue[]>();
  for (const issue of query.data) {
    const status = issue.status || "Unknown status";
    const group = groups.get(status);
    if (group) group.push(issue);
    else groups.set(status, [issue]);
  }
  if (!groups.size) return <p className="muted">No issues are linked to this release.</p>;
  const ordered = [...groups].sort(([, a], [, b]) =>
    Number(a.every((issue) => issue.statusCategory === "done")) -
    Number(b.every((issue) => issue.statusCategory === "done")),
  );
  return ordered.map(([status, issues]) => <StatusGroup key={status} status={status} issues={issues} onIssue={onIssue} />);
}

function ReleaseCard({ release, profileId, today, initiallyExpanded, onIssue }: {
  release: VersionSummary;
  profileId: string;
  today: string;
  initiallyExpanded: boolean;
  onIssue: (issue: Issue) => void;
}) {
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const state = releaseState(release, today);
  const count = release.total === 1 ? "1 issue" : `${release.total} issues`;
  return (
    <article className="release-contents-card" aria-label={release.name}>
      <button type="button" className="btn release-contents-header" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <span>
          <strong>{release.name}</strong>
          <span className="muted release-contents-date">
            {releaseDateLabel(release, state)}
            {release.draft && " · Draft"}
            {release.archived && " · Archived"}
          </span>
        </span>
        <span>{count}</span>
      </button>
      {expanded && <ReleaseIssues profileId={profileId} id={release.id} onIssue={onIssue} />}
    </article>
  );
}

// Measure the HTML cards so the fixed G6 markers stay aligned as groups open.
export function ReleaseContentsView({ releases, profileId, today, onIssue }: {
  releases: VersionSummary[];
  profileId: string;
  today: string;
  onIssue: (versionId: number, key: string) => void;
}) {
  const ordered = [...releases].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || a.name.localeCompare(b.name));
  const firstDated = ordered.find((release) => release.releaseDate)?.id;
  const cards = useRef<HTMLDivElement>(null);
  const [positions, setPositions] = useState<number[]>([]);
  const releaseIds = ordered.map((release) => release.id).join(",");
  useLayoutEffect(() => {
    const list = cards.current;
    if (!list) return;
    const measure = () => {
      const top = list.getBoundingClientRect().top;
      const next = Array.from(list.children, (card) => card.getBoundingClientRect().top - top + MARKER_Y);
      setPositions((previous) => previous.length === next.length && previous.every((y, i) => y === next[i]) ? previous : next);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    for (const card of list.children) observer.observe(card);
    return () => observer.disconnect();
  }, [releaseIds]);

  const nodes: CanvasNode[] = ordered.flatMap((release, index) => positions[index] === undefined ? [] : [{
    id: String(release.id),
    label: "",
    x: MARKER_X,
    y: positions[index],
    marker: true,
    status: release.released ? "done" : undefined,
  }]);
  const edges: CanvasEdge[] = nodes.slice(1).map((node, index) => ({
    id: `release-${node.id}`, source: nodes[index].id, target: node.id, type: "", directed: false,
  }));

  return (
    <div className="release-contents-chart">
      <div className="release-contents-spine" aria-hidden="true" inert>
        <Suspense fallback={null}>
          <G6Canvas nodes={nodes} edges={edges} label="Release order" layout={null} focus={null} minimap={false} fixedViewport onSelect={ignoreSelection} />
        </Suspense>
      </div>
      <div className="release-contents-cards" ref={cards}>
        {ordered.map((release) => (
          <ReleaseCard key={release.id} release={release} profileId={profileId} today={today} initiallyExpanded={release.id === firstDated} onIssue={(issue) => onIssue(release.id, issue.key)} />
        ))}
      </div>
    </div>
  );
}
