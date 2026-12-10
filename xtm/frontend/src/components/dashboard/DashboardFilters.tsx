import type { Bucket } from "../../api";
import type { testrepo } from "../../../wailsjs/go/models";

// DashboardFilters is the folder, component and status pickers that narrow
// every panel (RND_P_4TFINT_05-228), with Clear once one is set. The
// selections live in the Dashboard, which keeps them per profile.

interface Props {
  folder: string;
  component: string;
  status: string;
  setFolder: (v: string) => void;
  setComponent: (v: string) => void;
  setStatus: (v: string) => void;
  folders: testrepo.Folder[];
  components: Bucket[];
  statuses: string[];
  listError: string;
}

export function DashboardFilters(p: Props) {
  const hasFilter = p.folder !== "" || p.component !== "" || p.status !== "";
  return (
    <div className="dashboard-filters" data-tour="dashboard-tools">
      <select
        className="dashboard-filter"
        value={p.folder}
        onChange={(e) => p.setFolder(e.target.value)}
        title="Limit the dashboard to one Test Repository folder and its subfolders"
      >
        <option value="">All folders</option>
        {p.folders.map((f) => (
          <option key={f.id} value={f.id}>
            {f.id}
          </option>
        ))}
      </select>
      <select
        className="dashboard-filter"
        value={p.component}
        onChange={(e) => p.setComponent(e.target.value)}
        title="Limit the dashboard to a component"
      >
        <option value="">All components</option>
        {p.components.map((c) => (
          <option key={c.label} value={c.label}>
            {c.label}
          </option>
        ))}
      </select>
      <select
        className="dashboard-filter"
        value={p.status}
        onChange={(e) => p.setStatus(e.target.value)}
        title="Limit the dashboard to a status"
      >
        <option value="">All statuses</option>
        {p.statuses.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      {hasFilter && (
        <button
          className="btn btn-ghost"
          onClick={() => {
            p.setFolder("");
            p.setComponent("");
            p.setStatus("");
          }}
          title="Clear all dashboard filters"
        >
          Clear
        </button>
      )}
      {p.listError && <span className="error-text" role="alert">{p.listError}</span>}
    </div>
  );
}
