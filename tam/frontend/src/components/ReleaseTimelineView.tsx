import { Suspense, lazy, useMemo } from "react";
import { useProfile, useViewState } from "@agile-suite/core";
import type { Profile, Settings, VersionSummary } from "../api";
import { releaseState, timelineGraph } from "../lib/releaseTimeline";
import { releaseStatus } from "../lib/releases";
import { useGuarded, useGuardedSelect } from "../lib/unsavedEdit";
import { dayOf } from "../lib/worklogWeek";
import { useVersionIssues, useVersionSummaries } from "../queries/releases";
import { IssueDetailPanel } from "./IssueDetailPanel";
import { ReleaseContentsExport } from "./ReleaseContentsExport";
import { ReleaseContentsView } from "./ReleaseContentsView";
import { ReleaseImplemented } from "./ReleaseImplemented";
import { ReleaseList } from "./ReleaseList";
import { ReleaseTimelineOutputs } from "./ReleaseTimelineOutputs";
import "./releases.css";

// G6 is loaded with the view, not with the app, as the Dependencies view does.
const G6Canvas = lazy(() => import("@agile-suite/core/src/g6/G6Canvas"));

const NOTHING_WAITING = new Map<number, string>();

// ReleaseTimelineView lays the project's releases out by date (#691): what
// shipped when and what is coming, as a G6 graph and, for keyboard and
// screen reader users, the same releases as a list. Picking one in either
// shows what it implemented. It reads only the cached releases and their
// issues, which a sync refreshes.
export function ReleaseTimelineView() {
  const { activeId, activeProfile } = useProfile<Profile, Settings>();
  const [selectedId, setSelectedId] = useViewState(activeId, "timeline", "selectedId", 0);
  const [selectedKey, setSelectedKey] = useViewState(activeId, "timeline", "selectedKey", "");
  const [mode, setMode] = useViewState<"timeline" | "contents">(activeId, "timeline", "mode", "timeline");
  const [contentsIssue, setContentsIssue] = useViewState<{ versionId: number; key: string } | null>(activeId, "timeline", "contentsIssue", null);
  const pickContentsIssue = useGuarded(setContentsIssue);
  const changeMode = useGuarded((next: "timeline" | "contents") => {
    setSelectedKey("");
    setContentsIssue(null);
    setMode(next);
  });
  const selectIssue = useGuardedSelect(selectedKey, setSelectedKey);
  const summaries = useVersionSummaries(activeId);
  const all = useMemo(() => summaries.data ?? [], [summaries.data]);
  // The reader's local day, so a release due today is not overdue yet.
  const today = dayOf(new Date());
  const graph = useMemo(() => timelineGraph(all, today), [all, today]);
  const selected = all.find((v) => v.id === selectedId);
  // The same query ReleaseImplemented reads, so one fetch serves both.
  const issues = useVersionIssues(activeId, (mode === "contents" ? contentsIssue?.versionId : selected?.id) ?? 0);
  const openIssue = issues.data?.find((issue) => issue.key === (mode === "contents" ? contentsIssue?.key : selectedKey));
  const scoped = !!activeProfile?.scopeJql?.trim();

  const status = (v: VersionSummary) => (releaseState(v, today) === "overdue" ? { label: "Overdue", tone: "active" as const } : releaseStatus(v));

  function pick(id: number) {
    setSelectedId(id);
    setSelectedKey("");
  }

  function body() {
    if (summaries.isError) {
      return (
        <p className="error-text">
          Could not load the releases: {summaries.error.message}{" "}
          <button type="button" className="btn" onClick={() => void summaries.refetch()}>Retry</button>
        </p>
      );
    }
    if (summaries.isLoading) return <p className="muted">Loading the releases</p>;
    if (all.length === 0) return <p className="muted">No releases cached yet. Use Sync in the topbar.</p>;
    if (mode === "contents") {
      return <ReleaseContentsView key={activeId} releases={all} profileId={activeId} today={today} onIssue={(versionId, key) => {
        if (contentsIssue?.key !== key) pickContentsIssue({ versionId, key });
      }} />;
    }
    // Wrapped, so the pane's centring of a lone message leaves these alone.
    return (
      <div className="timeline-content">
        {/* As tall as the lanes need, within bounds the builder sets. */}
        <div className="deps-graph-pane timeline-graph" style={{ height: graph.height }}>
          <Suspense fallback={<p className="muted">Loading the graph</p>}>
            <G6Canvas
              nodes={graph.nodes}
              edges={graph.edges}
              focus={selected ? String(selected.id) : null}
              layout={null}
              follow={false}
              minimap={false}
              // A tick or the Today line has no release id; picking it does nothing.
              onSelect={(id) => Number.isFinite(Number(id)) && pick(Number(id))}
              label="Release timeline: releases by date, left to right. The list below has the same releases."
            />
          </Suspense>
        </div>
        <p className="muted small timeline-legend">
          A box runs from its start date to its release date; one with only a release date is centred on it. Each month label sits on the first of the month, and the dashed line is today. Solid green is released, solid red is overdue, dashed is not released yet. Releases with no release date share the bottom lane.
        </p>
        <ReleaseList releases={all} selectedId={selected?.id ?? 0} onSelect={pick} waiting={NOTHING_WAITING} status={status} />
        {selected ? (
          <ReleaseImplemented key={selected.id} profileId={activeId} release={selected} selectedKey={selectedKey} onSelectIssue={selectIssue} />
        ) : (
          <p className="muted timeline-legend">Pick a release to see what it implemented.</p>
        )}
      </div>
    );
  }

  return (
    <section className="backlog" aria-label="Release timeline" data-tour="timeline-body">
      <div className="board-head">
        <h2 className="board-head-name">Release timeline</h2>
        <div className="release-view-switch" role="group" aria-label="Release view">
          <button type="button" className="btn" aria-pressed={mode === "timeline"} onClick={() => mode !== "timeline" && changeMode("timeline")}>Timeline</button>
          <button type="button" className="btn" aria-pressed={mode === "contents"} onClick={() => mode !== "contents" && changeMode("contents")}>Release contents</button>
        </div>
        {mode === "contents" && <ReleaseContentsExport key={activeId} profileId={activeId} releases={all} today={today} />}
      </div>
      {mode === "timeline" && (
        <ReleaseTimelineOutputs profileId={activeId} name={activeProfile?.name ?? "Project"} releases={all} nodes={graph.nodes} edges={graph.edges} />
      )}
      {scoped && <p className="muted small">Counts are of the issues TAM has synced. The profile's scope JQL may leave some of a release's issues out.</p>}
      <div className="epics-body">
        <div className="epics-tree-pane release-pane">{body()}</div>
        {openIssue && (
          <IssueDetailPanel key={openIssue.key} profileId={activeId} issue={openIssue} jiraUrl={activeProfile?.jiraUrl} onClose={() => { setSelectedKey(""); setContentsIssue(null); }} />
        )}
      </div>
    </section>
  );
}
