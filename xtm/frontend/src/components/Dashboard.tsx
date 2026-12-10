import { useState } from "react";
import { useProfile } from "../contexts/ProfileContext";
import { EmptyState, LoadError, useViewState } from "@agile-suite/core";
import { ExportDashboard, errMsg } from "../api";
import { useFilterLists } from "./dashboard/useFilterLists";
import { DashboardFilters } from "./dashboard/DashboardFilters";
import { HeadlineTiles } from "./dashboard/HeadlineTiles";
import { DashboardSections } from "./dashboard/DashboardSections";
import type { DashboardTarget } from "./dashboard/targets";
import { useStatistics } from "../queries/statistics";

export type { DashboardTarget } from "./dashboard/targets";

interface Props {
  // onOpen opens the list behind a tile or panel.
  onOpen?: (target: DashboardTarget) => void;
}

// Dashboard renders the per-profile statistics view (FR-9), computed entirely
// from the local store. It recomputes whenever the profile changes or a sync /
// commit invalidates the stats query, so the numbers track the cache without a
// Jira call. Optional Folder / Component / Status filters narrow every panel to
// the matching subset of Tests (RND_P_4TFINT_05-228). The headline figures come
// first, then the panels grouped by question (#705), each drawn through core's
// G2 chart wrapper.
export function Dashboard({ onOpen = () => {} }: Props) {
  const { activeId: profileId } = useProfile();
  // XLSX export state (RND_P_4TFINT_05): mirror TraceabilityTabs' notice pattern.
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState("");
  const [exportErr, setExportErr] = useState("");

  // Filter selections, kept per profile by useViewState, and their options.
  const [folder, setFolder] = useViewState(profileId, "dashboard", "folder", "");
  const [component, setComponent] = useViewState(profileId, "dashboard", "component", "");
  const [status, setStatus] = useViewState(profileId, "dashboard", "status", "");
  const lists = useFilterLists(profileId);
  const hasFilter = folder !== "" || component !== "" || status !== "";

  const statsQuery = useStatistics(profileId, folder, component, status);
  const stats = statsQuery.data ?? null;
  const loading = statsQuery.isFetching;
  const error = statsQuery.error ? errMsg(statsQuery.error) : "";

  // Export the dashboard to XLSX honouring the current folder/component/status
  // filters, so the workbook matches the on-screen scope.
  async function exportDashboard() {
    setExporting(true);
    setExportErr("");
    setExportNotice("");
    try {
      const path = await ExportDashboard(profileId, folder, component, status);
      if (path) setExportNotice(`Saved to ${path}`);
    } catch (e) {
      setExportErr(errMsg(e));
    } finally {
      setExporting(false);
    }
  }

  const filterBar = (
    <DashboardFilters
      folder={folder}
      component={component}
      status={status}
      setFolder={setFolder}
      setComponent={setComponent}
      setStatus={setStatus}
      folders={lists.folders}
      components={lists.components}
      statuses={lists.statuses}
      listError={lists.loadError}
    />
  );

  // The error keeps the filter bar, since a filter may be what failed (#532).
  if (error) {
    return (
      <div className="dashboard" data-tour="dashboard-body">
        {filterBar}
        <LoadError message={error} onRetry={() => void statsQuery.refetch()} />
      </div>
    );
  }
  if (loading && !stats) {
    return <div className="dashboard muted" data-tour="dashboard-body">Loading…</div>;
  }
  if (!stats) {
    return null;
  }

  if (stats.total === 0) {
    return (
      <div className="dashboard" data-tour="dashboard-body">
        {filterBar}
        <EmptyState filtered={hasFilter} noun="tests">
          No tests cached yet. Run a sync to fill in the dashboard.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="dashboard" data-tour="dashboard-body">
      <div className="dashboard-head">
        {filterBar}
        <div className="dashboard-head-actions">
          <button
            className="btn"
            onClick={exportDashboard}
            disabled={exporting}
            title="Export the dashboard (summary and breakdowns) to XLSX, using the current filters"
          >
            {exporting ? "Exporting…" : "Export XLSX"}
          </button>
          <button
            className="btn btn-primary"
            onClick={() => void statsQuery.refetch()}
            title="Recompute the dashboard from the local cache"
          >
            ↻ Refresh
          </button>
        </div>
      </div>
      {exportErr && <p className="error-text">{exportErr}</p>}
      {exportNotice && <p className="muted">{exportNotice}</p>}
      <HeadlineTiles stats={stats} onOpen={onOpen} />
      <DashboardSections stats={stats} onOpen={onOpen} />
      <p className="muted dashboard-note">
        Computed from the local cache. Execution results and Test Set / Plan
        stats appear once executions are synced.
      </p>
    </div>
  );
}
