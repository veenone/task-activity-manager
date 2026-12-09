import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { errMsg, useConfirm, useProfile } from "@agile-suite/core";
import {
  AddDashboardByFilterID,
  BrowserOpenURL,
  CreateDashboard,
  DeleteDashboard,
  ListDashboards,
  ListJiraDashboards,
  ListJiraFilters,
  RefreshDashboard,
} from "../api";
import type { Dashboard, DashboardBucket, Profile, Settings } from "../api";
import { formatWhen, points, workDuration } from "../lib/format";
import { keys } from "../queries/keys";

// The Dashboards view: the saved Jira filters this profile has pinned, and
// the figures each one last answered with.
//
// Everything on screen comes out of the local store. A dashboard holds a
// snapshot rather than a live query because it has to say what it counts
// with Jira unreachable, and say the same thing when it is reopened a week
// later; Refresh is what goes back to Jira, and it is always the reader's
// own decision.
//
// Nothing here writes to Jira. Reading a filter and counting what it
// matches is the whole of what a dashboard does.

// TOP_ROWS is how many rows of a ranking the panel draws. A filter can
// match thirty statuses, and a panel listing all of them stops being a
// ranking.
const TOP_ROWS = 6;

export function DashboardsView() {
  const { activeId } = useProfile<Profile, Settings>();
  const queries = useQueryClient();
  const { confirm } = useConfirm();
  const [filterId, setFilterId] = useState("");
  // The id typed into the by-id box, which is a different thing from the
  // picker's choice: it reaches a filter the picker cannot offer at all.
  const [typedId, setTypedId] = useState("");
  const [jiraBoardId, setJiraBoardId] = useState("");
  const [error, setError] = useState("");

  const dashboards = useQuery({
    queryKey: [activeId, "dashboards"],
    queryFn: () => ListDashboards(activeId),
    enabled: activeId !== "",
  });
  // The saved filters, as the last sync stored them (#689), so opening the
  // view asks Jira nothing. The read can still fail while the dashboards
  // below draw, and its failure is reported where the picker is, not over
  // the figures.
  const filters = useQuery({
    queryKey: keys.jiraFilters(activeId),
    queryFn: () => ListJiraFilters(activeId),
    enabled: activeId !== "",
    retry: false,
  });

  // Jira's own dashboards, stored by the sync like the filters. The read is
  // a signpost and its failure is reported beside where it would have
  // drawn, not over the figures.
  const jiraBoards = useQuery({
    queryKey: keys.jiraDashboards(activeId),
    queryFn: () => ListJiraDashboards(activeId),
    enabled: activeId !== "",
    retry: false,
  });

  const done = () => {
    void queries.invalidateQueries({ queryKey: [activeId, "dashboards"] });
  };

  const add = useMutation({
    mutationFn: () => {
      const chosen = (filters.data ?? []).find((f) => f.id === filterId);
      if (!chosen) throw new Error("Choose a saved filter first.");
      return CreateDashboard(activeId, chosen.name, chosen.id, chosen.jql);
    },
    onSuccess: () => {
      setError("");
      done();
    },
    onError: (e) => setError(errMsg(e)),
  });

  // Adding by id is its own mutation rather than a branch of add: the name
  // and the JQL come back from Jira, so there is nothing to look up here
  // first, and its failure is the id the reader typed being wrong.
  const addById = useMutation({
    mutationFn: () => AddDashboardByFilterID(activeId, typedId.trim()),
    onSuccess: () => {
      setError("");
      setTypedId("");
      done();
    },
    onError: (e) => setError(errMsg(e)),
  });

  const refresh = useMutation({
    mutationFn: (id: string) => RefreshDashboard(activeId, id),
    onSuccess: () => {
      setError("");
      done();
    },
    // The figures on screen are the last ones read, so a failed refresh
    // leaves them exactly where they are and says why.
    onError: (e) => setError(errMsg(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => DeleteDashboard(activeId, id),
    onSuccess: done,
    onError: (e) => setError(errMsg(e)),
  });

  async function askRemove(d: Dashboard) {
    if (await confirm({
      title: "Remove this dashboard?",
      message: `${d.name} stops being counted here. The filter itself stays in Jira.`,
      confirmLabel: "Remove",
      danger: true,
    })) {
      remove.mutate(d.id);
    }
  }

  const busy = add.isPending || addById.isPending || refresh.isPending;
  const list = dashboards.data ?? [];

  // The picker groups the filters only when every one of them carries a
  // scope. A Jira with no owned-filter route leaves the scope empty, and a
  // partial split would quietly drop whatever it could not place, so an
  // unknown anywhere in the list means one flat list, which is what this
  // view showed before #346.
  const pickable = filters.data ?? [];
  const owned = pickable.filter((f) => f.scope === "owned");
  const shared = pickable.filter((f) => f.scope === "shared");
  const grouped = pickable.length > 0 && owned.length + shared.length === pickable.length;

  return (
    <section className="dashboards-view" aria-label="Dashboards">
      <div className="dashboards-toolbar">
        <label className="muted small" htmlFor="dashboard-filter">Saved filter</label>
        <select
          id="dashboard-filter"
          className="detail-input"
          value={filterId}
          onChange={(e) => setFilterId(e.target.value)}
          disabled={busy || (filters.data ?? []).length === 0}
        >
          <option value="">Choose a filter</option>
          {grouped ? (
            <>
              {owned.length > 0 && (
                <optgroup label="Your filters">
                  {owned.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </optgroup>
              )}
              {shared.length > 0 && (
                <optgroup label="Shared with you">
                  {shared.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </optgroup>
              )}
            </>
          ) : (
            pickable.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)
          )}
        </select>
        <button type="button" className="btn" onClick={() => add.mutate()} disabled={busy || filterId === ""}>
          {add.isPending ? "Adding" : "Add dashboard"}
        </button>
        {filters.isError && (
          <span className="error-text">Saved filters could not be read: {errMsg(filters.error)}</span>
        )}
        {filters.data === null && (
          <span className="muted small">Saved filters are not synced yet. Use Sync in the topbar.</span>
        )}
      </div>

      {/* The second way in, for the filters the first one cannot offer. Data
          Center enumerates the starred list and no other, so a filter its own
          author never starred is in no list to pick from (#349). */}
      <div className="dashboards-toolbar">
        <label className="muted small" htmlFor="dashboard-filter-id">Filter id</label>
        <input
          id="dashboard-filter-id"
          className="detail-input dashboards-filter-id"
          value={typedId}
          onChange={(e) => setTypedId(e.target.value)}
          disabled={busy}
          placeholder="25475"
        />
        <button
          type="button"
          className="btn"
          onClick={() => addById.mutate()}
          disabled={busy || typedId.trim() === ""}
        >
          {addById.isPending ? "Adding" : "Add by id"}
        </button>
        <span className="muted small">
          For a filter you have not starred. The id is the number in its Jira URL, and Jira supplies the name.
        </span>
      </div>

      {/* Jira's own dashboards, as a way out to them and nothing more. A Jira
          dashboard is a page of gadgets, and Data Center will not enumerate
          them, so there is nothing here TAM could honestly draw (#349). */}
      {(jiraBoards.data ?? []).length > 0 && (
        <div className="dashboards-toolbar">
          <label className="muted small" htmlFor="jira-dashboard">Jira dashboard</label>
          <select
            id="jira-dashboard"
            className="detail-input"
            value={jiraBoardId}
            onChange={(e) => setJiraBoardId(e.target.value)}
          >
            <option value="">Choose a dashboard</option>
            {(jiraBoards.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              const chosen = (jiraBoards.data ?? []).find((d) => d.id === jiraBoardId);
              if (chosen) BrowserOpenURL(chosen.url);
            }}
            disabled={jiraBoardId === ""}
          >
            Open in Jira
          </button>
          <span className="muted small">Opens in your browser. TAM counts saved filters, not dashboard gadgets.</span>
        </div>
      )}
      {jiraBoards.isError && (
        <p className="error-text">Jira dashboards could not be read: {errMsg(jiraBoards.error)}</p>
      )}

      {/* Only when both headings are drawn. A line explaining the order of
          two groups, sitting over one group, promises a heading that is not
          there, and on Data Center one group is the common case: the list is
          what the reader starred, and people mostly star their own (#348). */}
      {grouped && owned.length > 0 && shared.length > 0 && (
        <p className="muted small">
          Filters you own come first, then the ones you starred that someone else wrote.
        </p>
      )}

      {error && <p className="error-text">{error}</p>}

      {dashboards.isError ? (
        <p className="error-text" role="alert">
          Could not read the dashboards: {errMsg(dashboards.error)}{" "}
          <button type="button" className="btn" onClick={() => void dashboards.refetch()}>Retry</button>
        </p>
      ) : dashboards.isPending ? (
        <p className="muted">Reading the dashboards</p>
      ) : list.length === 0 ? (
        <p className="muted">
          No dashboards yet. Pick one of your saved Jira filters above and TAM will count what it matches.
        </p>
      ) : (
        <div className="dashboard-grid">
          {list.map((d) => (
            <DashboardPanel
              key={d.id}
              dashboard={d}
              busy={busy}
              refreshing={refresh.isPending && refresh.variables === d.id}
              onRefresh={() => refresh.mutate(d.id)}
              onRemove={() => void askRemove(d)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function DashboardPanel({ dashboard, busy, refreshing, onRefresh, onRemove }: {
  dashboard: Dashboard;
  busy: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onRemove: () => void;
}) {
  const s = dashboard.snapshot;
  return (
    <section className="dashboard-panel" aria-label={dashboard.name}>
      <header className="dashboard-head">
        <h3 className="dashboard-title">{dashboard.name}</h3>
        <div className="dashboard-actions">
          <button type="button" className="btn btn-ghost" onClick={onRefresh} disabled={busy}>
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onRemove} disabled={busy}>Remove</button>
        </div>
      </header>
      <p className="muted small dashboard-when">
        {dashboard.refreshedAt ? `Counted ${formatWhen(dashboard.refreshedAt)}` : "Not counted yet"}
        {s.capped ? ". More issues match than one count reads, so these figures are a part of the filter." : ""}
      </p>
      <dl className="dashboard-figures">
        <div><dt>Issues</dt><dd>{s.total}</dd></div>
        <div><dt>Points</dt><dd>{points(s.points)}</dd></div>
        <div><dt>Estimated</dt><dd>{s.estimateSeconds > 0 ? workDuration(s.estimateSeconds) : "-"}</dd></div>
        <div><dt>Logged</dt><dd>{s.spentSeconds > 0 ? workDuration(s.spentSeconds) : "-"}</dd></div>
      </dl>
      <div className="dashboard-rankings">
        <Ranking title="By status" rows={s.byStatus} />
        <Ranking title="By type" rows={s.byType} />
        <Ranking title="By assignee" rows={s.byAssignee} />
      </div>
    </section>
  );
}

// Ranking is one count panel as a table, because that is what it is: two
// columns a reader compares down, and the one shape a screen reader can
// read a ranking out of. Rows past TOP_ROWS are counted in a footer, so a
// cut-off ranking is not read as the whole of it.
function Ranking({ title, rows }: { title: string; rows: DashboardBucket[] }) {
  if (rows.length === 0) return <p className="muted small">{title}: nothing counted.</p>;
  const hidden = rows.length - TOP_ROWS;
  return (
    <table className="dashboard-ranking" aria-label={title}>
      <caption className="muted small">{title}</caption>
      <thead>
        <tr><th scope="col">Name</th><th scope="col">Issues</th></tr>
      </thead>
      <tbody>
        {rows.slice(0, TOP_ROWS).map((r) => (
          <tr key={r.name}><td>{r.name}</td><td>{r.count}</td></tr>
        ))}
      </tbody>
      {hidden > 0 && (
        <tfoot>
          <tr><td className="muted small" colSpan={2}>{hidden} more not shown</td></tr>
        </tfoot>
      )}
    </table>
  );
}
