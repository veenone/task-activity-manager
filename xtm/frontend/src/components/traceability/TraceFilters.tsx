import { MultiSelect } from "@agile-suite/core";

// The traceability view's filter row (#711). Every value lives in the view's
// per-profile state; this only draws the controls.

type Option = { key: string; summary?: string };
const options = (list: Option[]) => list.map((o) => ({ value: o.key, label: o.summary ? `${o.key}: ${o.summary}` : o.key }));

export type TraceFilterState = {
  reqSel: string[];
  planSel: string[];
  execSel: string[];
  parentSel: string[];
  crossProject: boolean;
  crossMembers: boolean;
  gaps: boolean;
};

export function TraceFilters({
  value,
  set,
  reqs,
  plans,
  execs,
  parents,
  onClear,
}: {
  value: TraceFilterState;
  set: <K extends keyof TraceFilterState>(key: K, v: TraceFilterState[K]) => void;
  reqs: Option[];
  plans: Option[];
  execs: Option[];
  parents: Option[];
  onClear: () => void;
}) {
  const filtered = value.reqSel.length + value.planSel.length + value.execSel.length + value.parentSel.length > 0 || value.crossProject || value.gaps;
  return (
    <div className="trace-filters">
      <MultiSelect allLabel="All requirements" title="Filter by one or more requirements" selected={value.reqSel} onChange={(v) => set("reqSel", v)} options={options(reqs)} />
      <MultiSelect allLabel="All plans" title="Filter by one or more Test Plans" selected={value.planSel} onChange={(v) => set("planSel", v)} options={options(plans)} />
      <MultiSelect allLabel={`All executions (${execs.length})`} title="Filter by one or more Test Executions" selected={value.execSel} onChange={(v) => set("execSel", v)} options={options(execs)} />
      {parents.length > 0 && (
        <MultiSelect allLabel={`All parents (${parents.length})`} title="Filter by the story a sub-task execution belongs to" selected={value.parentSel} onChange={(v) => set("parentSel", v)} options={options(parents)} />
      )}
      <label className="trace-check" title="Show only runs in executions of a different project than this profile's">
        <input type="checkbox" checked={value.crossProject} onChange={(e) => set("crossProject", e.target.checked)} />
        Cross-project only
      </label>
      <label className="trace-check" title="Show member tests from another Jira project, cached locally during sync">
        <input type="checkbox" checked={value.crossMembers} onChange={(e) => set("crossMembers", e.target.checked)} />
        Include cross-project members
      </label>
      <label className="trace-check" title="Show only uncovered requirements, tests never run and the chains of failed runs">
        <input type="checkbox" checked={value.gaps} onChange={(e) => set("gaps", e.target.checked)} />
        Gaps only
      </label>
      {filtered && (
        <button type="button" className="btn btn-ghost" onClick={onClear}>
          Clear filters
        </button>
      )}
    </div>
  );
}
