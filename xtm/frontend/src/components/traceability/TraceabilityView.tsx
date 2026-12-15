import { JiraStatus, LoadError, RUN_KINDS, runKind, useViewState } from "@agile-suite/core";
import { useEffect, useMemo, useState } from "react";
import { useProfile } from "../../contexts/ProfileContext";
import {
  useTraceabilityStats,
  useTraceabilityReqOptions,
  useTraceGraph,
  usePlanExecSankey,
  useTraceabilityPlanContainers,
  useTraceabilityExecContainers,
  useTraceabilityExecutions,
  useTraceabilityBugs,
} from "../../queries/traceability";
import { ExportTraceability, GetProfileProjectKey, BrowserOpenURL, errMsg, isDemoUrl } from "../../api";
import { buildTrace, chainOf, focusOn, gapsOnly } from "./traceModel";
import { TraceFilters, type TraceFilterState } from "./TraceFilters";
import { TraceGraphPane } from "./TraceGraphPane";
import { TraceDetails, TraceSideList } from "./TraceSide";
import { SankeyChart } from "../SankeyChart";

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const EXPORTS = [
  { kind: "requirement", label: "Requirement flow" },
  { kind: "execution", label: "Execution flow" },
  { kind: "subtask", label: "Sub-task flow" },
];

// TraceabilityView is the Traceability page (#711): one G6 graph, laid out in
// columns from requirement to Test to execution to what holds it, replacing
// the three Sankeys. Choosing Execution flow also draws its Plan, Execution,
// Status Sankey above the graph (#771). Computed from the local store;
// refreshed through invalidateProfileData.
export function TraceabilityView({ jiraUrl }: { jiraUrl?: string }) {
  const { activeId: profileId } = useProfile();
  const [reqSel, setReqSel] = useViewState<string[]>(profileId, "traceability", "reqSel", []);
  const [planSel, setPlanSel] = useViewState<string[]>(profileId, "traceability", "planSel", []);
  const [execSel, setExecSel] = useViewState<string[]>(profileId, "traceability", "execSel", []);
  const [parentSel, setParentSel] = useViewState<string[]>(profileId, "traceability", "parentSel", []);
  const [crossProject, setCrossProject] = useViewState(profileId, "traceability", "crossProject", false);
  const [crossMembers, setCrossMembers] = useViewState(profileId, "traceability", "crossMembers", true);
  const [gaps, setGaps] = useViewState(profileId, "traceability", "gapsOnly", false);
  const [exportKind, setExportKind] = useViewState(profileId, "traceability", "exportKind", "requirement");
  const [selected, setSelected] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [projectKey, setProjectKey] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState("");
  const [exportErr, setExportErr] = useState("");

  const statsQuery = useTraceabilityStats(profileId);
  const reqs = useTraceabilityReqOptions(profileId).data ?? [];
  const plans = useTraceabilityPlanContainers(profileId).data ?? [];
  const execContainers = useTraceabilityExecContainers(profileId).data;
  const execsQuery = useTraceabilityExecutions(profileId, planSel);
  const execs = execsQuery.data ?? [];
  const bugsQuery = useTraceabilityBugs(profileId, crossProject);
  const filter = useMemo(
    () => ({ requirements: reqSel, plans: planSel, executions: execSel, parents: parentSel, crossProjectOnly: crossProject, crossMembers }),
    [reqSel, planSel, execSel, parentSel, crossProject, crossMembers],
  );
  const graphQuery = useTraceGraph(profileId, filter);
  const showSankey = exportKind === "execution";
  const sankeyQuery = usePlanExecSankey(profileId, planSel, execSel, crossProject, showSankey);

  const parents = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const c of execContainers ?? []) if (c.parentKey && !byKey.has(c.parentKey)) byKey.set(c.parentKey, c.parentSummary ?? "");
    return [...byKey].sort(([a], [b]) => a.localeCompare(b)).map(([key, summary]) => ({ key, summary }));
  }, [execContainers]);
  const crossBugs = useMemo(() => {
    const pk = projectKey.trim();
    return (bugsQuery.data ?? []).filter((b) => pk && b.projectKey && b.projectKey !== pk);
  }, [bugsQuery.data, projectKey]);

  useEffect(() => {
    if (!profileId) return;
    let cancelled = false;
    GetProfileProjectKey(profileId)
      .then((k) => !cancelled && setProjectKey(k ?? ""))
      .catch(() => !cancelled && setProjectKey(""));
    return () => {
      cancelled = true;
    };
  }, [profileId]);
  // Prune the execution selection to what cascades from the chosen plans.
  useEffect(() => {
    const opts = execsQuery.data;
    if (opts) setExecSel((cur) => cur.filter((k) => opts.some((c) => c.key === k)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [execsQuery.data]);
  // A new graph or profile drops the selection and the focus.
  useEffect(() => {
    setSelected(null);
    setFocused(null);
  }, [graphQuery.data, profileId]);

  const graph = graphQuery.data;
  const full = useMemo(() => (graph ? buildTrace(graph) : null), [graph]);
  const trace = useMemo(() => (graph && focused ? focusOn(graph, focused) : full), [graph, focused, full]);
  const shown = useMemo(() => (trace ? (gaps && !focused ? gapsOnly(trace) : new Set(trace.nodes.map((n) => n.id))) : new Set<string>()), [trace, gaps, focused]);
  const chain = useMemo(() => (trace && selected ? chainOf(trace, selected) : null), [trace, selected]);
  const box = trace?.nodes.find((n) => n.id === selected) ?? null;

  const values: TraceFilterState = { reqSel, planSel, execSel, parentSel, crossProject, crossMembers, gaps };
  const setters = { reqSel: setReqSel, planSel: setPlanSel, execSel: setExecSel, parentSel: setParentSel, crossProject: setCrossProject, crossMembers: setCrossMembers, gaps: setGaps };
  const set = <K extends keyof TraceFilterState>(key: K, v: TraceFilterState[K]) => (setters[key] as (x: TraceFilterState[K]) => void)(v);
  const clear = () => {
    setReqSel([]);
    setPlanSel([]);
    setExecSel([]);
    setParentSel([]);
    setCrossProject(false);
    setGaps(false);
  };
  const filtered = reqSel.length + planSel.length + execSel.length + parentSel.length > 0 || crossProject;

  async function exportFlow() {
    setExporting(true);
    setExportErr("");
    setExportNotice("");
    try {
      // The Sub-task flow reads the flag as "include cross-project members".
      const path = await ExportTraceability(profileId, exportKind, planSel, execSel, exportKind === "subtask" ? crossMembers : crossProject, reqSel, parentSel);
      if (path) setExportNotice(`Saved to ${path}`);
    } catch (e) {
      setExportErr(errMsg(e));
    } finally {
      setExporting(false);
    }
  }

  function openCrossBug(key: string) {
    const base = (jiraUrl ?? "").trim().replace(/\/+$/, "");
    if (base && !isDemoUrl(jiraUrl) && !key.startsWith("NEW-")) BrowserOpenURL(`${base}/browse/${key}`);
  }

  if (statsQuery.error) {
    return (
      <div className="dashboard" data-tour="traceability-body">
        <LoadError message={errMsg(statsQuery.error)} onRetry={() => void statsQuery.refetch()} />
      </div>
    );
  }
  if (!statsQuery.data) return <div className="dashboard muted" data-tour="traceability-body">Loading…</div>;
  if (statsQuery.data.total === 0) {
    return (
      <div className="dashboard" data-tour="traceability-body">
        <p className="muted">No tests cached yet. Run a sync to populate traceability.</p>
      </div>
    );
  }

  const counts = trace ? summary(trace, shown) : null;
  return (
    <div className="dashboard" data-tour="traceability-body">
      <div className="stat-panel trace-panel">
        <div className="trace-head" data-tour="traceability-tools">
          <h4>
            Traceability
            <span className="stat-panel-sub">requirements, the tests covering them, where they ran and what holds those executions</span>
          </h4>
          <div className="trace-export">
            <label className="trace-check" title="The flow Export XLSX writes. Execution flow also draws its Sankey above the graph.">
              Flow
              <select value={exportKind} onChange={(e) => setExportKind(e.target.value)}>
                {EXPORTS.map((x) => (
                  <option key={x.kind} value={x.kind}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="btn btn-ghost" onClick={exportFlow} disabled={exporting} title="Export the chosen flow (flow and table) with these filters as an XLSX file">
              {exporting ? "Exporting…" : "Export XLSX"}
            </button>
          </div>
        </div>
        <TraceFilters value={values} set={set} reqs={reqs} plans={plans} execs={execs} parents={parents} onClear={clear} />
        {crossMembers && <p className="muted trace-hint">Members from another Jira project are fetched into a local cache during sync; if one is missing, run a sync first.</p>}
        {exportErr && <p className="error-text">{exportErr}</p>}
        {exportNotice && <p className="muted">{exportNotice}</p>}
        <p className="trace-status" role="status">
          {counts ? `${plural(counts.reqs, "requirement")}, ${counts.uncovered} uncovered. ${plural(counts.tests, "test")}, ${counts.notRun} never run. ${plural(counts.failed, "failed run")}.` : ""}
        </p>
        {counts && (
          <ul className="trace-legend" aria-label="Run results">
            {RUN_KINDS.map((k) => (
              <li key={k.kind}>
                <svg width="28" height="8" aria-hidden="true">
                  <line x1="0" y1="4" x2="28" y2="4" style={{ stroke: `var(${k.colour})` }} strokeWidth={k.width} strokeDasharray={k.dash.join(" ")} />
                </svg>
                {k.label} <b className="trace-legend-n">{counts.runs[k.kind]}</b>
              </li>
            ))}
          </ul>
        )}
        {showSankey && (
          <section className="trace-sankey" aria-label="Execution flow: plan, execution, run status">
            {sankeyQuery.error ? (
              <LoadError message={`Couldn't build the execution flow: ${errMsg(sankeyQuery.error)}`} onRetry={() => void sankeyQuery.refetch()} />
            ) : !sankeyQuery.data ? (
              <p className="muted">Loading…</p>
            ) : (
              <SankeyChart data={sankeyQuery.data} filtered={planSel.length + execSel.length > 0 || crossProject} onClearFilter={clear} />
            )}
          </section>
        )}
        {graphQuery.error ? (
          <LoadError message={`Couldn't build the traceability graph: ${errMsg(graphQuery.error)}`} onRetry={() => void graphQuery.refetch()} />
        ) : !trace ? (
          <p className="muted">Loading…</p>
        ) : trace.nodes.length === 0 ? (
          filtered ? (
            <div className="trace-empty">
              <p className="muted">Nothing matches these filters.</p>
              <button type="button" className="btn" onClick={clear}>
                Clear filters
              </button>
            </div>
          ) : (
            <p className="muted trace-empty">Nothing to trace yet. Link requirements to tests or add tests to executions, then sync.</p>
          )
        ) : (
          <div className="trace-body">
            <TraceSideList trace={trace} shown={shown} selected={selected} onSelect={setSelected} />
            <div className="trace-canvas">
              <TraceGraphPane trace={trace} shown={shown} chain={chain} selected={selected} onSelect={setSelected} />
            </div>
            <TraceDetails
              trace={trace}
              selected={box}
              chain={chain ?? new Set()}
              focused={!!focused}
              onFocus={() => setFocused(selected)}
              onReset={() => {
                setFocused(null);
                setSelected(null);
              }}
            />
          </div>
        )}
        {crossProject && (
          <div className="crossproject-bugs">
            <h5>
              Cross-project bugs
              <span className="stat-panel-sub">defects filed outside {projectKey || "this project"} but linked to its tests</span>
            </h5>
            {crossBugs.length === 0 ? (
              <p className="muted">No cross-project bugs linked.</p>
            ) : (
              <ul className="crossproject-bug-list">
                {crossBugs.map((b) => (
                  <li key={b.key}>
                    <button className="mono bug-link-key" onClick={() => openCrossBug(b.key)} title={`Open ${b.key} in Jira`}>
                      {b.key}
                    </button>
                    <span className="muted">{b.projectKey}</span>
                    {b.status && <JiraStatus status={b.status} />}
                    <span className="crossproject-bug-summary">{b.summary || "(no summary)"}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// summary counts what the status line and the legend say, over what is shown.
function summary(t: ReturnType<typeof buildTrace>, shown: Set<string>) {
  const runs = Object.fromEntries(RUN_KINDS.map((k) => [k.kind, 0])) as Record<string, number>;
  const nodes = t.nodes.filter((n) => shown.has(n.id));
  for (const e of t.edges) if (e.kind === "ran" && shown.has(e.source) && shown.has(e.target)) runs[runKind(e.status)] += 1;
  return {
    reqs: nodes.filter((n) => n.kind === "requirement").length,
    uncovered: nodes.filter((n) => n.id.startsWith("gap:notest:")).length,
    tests: nodes.filter((n) => n.kind === "test").length,
    notRun: nodes.filter((n) => n.id.startsWith("gap:notrun:")).length,
    failed: runs.fail,
    runs,
  };
}
