import { useState } from "react";
import { JiraStatus } from "@agile-suite/core";
import { Pager } from "@agile-suite/core";
import { ListToolbar, syncMenuItem } from "../ListToolbar";
import type { PreconditionsState } from "./usePreconditionsState";
import type { PreconditionsActions } from "./usePreconditionsActions";

// PreconditionList is the left side: one toolbar row (search, View, a menu and
// the create button, see ListToolbar) and the paged list.
export function PreconditionList({ s, a }: { s: PreconditionsState; a: PreconditionsActions }) {
  const { canSync, selected, setSelected, filter, setFilter, usageFilter, setUsageFilter, sortField, setSortField, sortDesc, setSortDesc, notice, setShowCreate, setShowImport, syncing, setListPage, listPageSize, setListPageSize, list, loading, usageCounts, filtered, listSafePage, pageList } = s;
  const { syncPreconditions } = a;
  const [syncedAt, setSyncedAt] = useState<Date | null>(null);
  return (
    <>
      <aside className="precond-list">
        <div className="precond-list-head">
          <ListToolbar
            search={filter}
            onSearch={setFilter}
            searchLabel="Search preconditions"
            placeholder={`Search ${list.length} preconditions`}
            tour="preconditions-tools"
            show={{
              title: "Show",
              value: usageFilter,
              defaultValue: "all",
              onPick: (v) => setUsageFilter(v as typeof usageFilter),
              options: [
                { value: "all", label: `All ${usageCounts.all}` },
                { value: "with", label: `With tests ${usageCounts.with}` },
                { value: "without", label: `Without tests ${usageCounts.without}` },
              ],
            }}
            sort={{
              fields: [
                { value: "key", label: "Key" },
                { value: "type", label: "Type" },
                { value: "status", label: "Status" },
                { value: "usage", label: "Usage" },
              ],
              field: sortField,
              desc: sortDesc,
              onChange: (f, d) => {
                setSortField(f);
                setSortDesc(d);
              },
            }}
            actions={[
              syncMenuItem({
                syncing,
                canSync,
                syncedAt,
                title: "Refresh just the preconditions from Jira, without syncing everything else",
                onClick: () => void syncPreconditions().then((ok) => ok && setSyncedAt(new Date())),
              }),
              {
                key: "import",
                label: "Import…",
                title: "Import preconditions from a CSV or XLSX file",
                onClick: () => setShowImport(true),
              },
            ]}
            create={{ label: "New precondition", title: "New precondition", onClick: () => setShowCreate(true) }}
          />
        </div>
        {notice && <p className="precond-notice muted">{notice}</p>}

        {loading ? (
          <p className="muted precond-empty">Loading…</p>
        ) : list.length === 0 ? (
          <p className="muted precond-empty">
            No preconditions yet. Create one, or sync to pull them from Jira.
          </p>
        ) : filtered.length === 0 ? (
          <p className="muted precond-empty">No preconditions match.</p>
        ) : (
          <>
            <ul className="precond-items">
              {pageList.map((p) => (
                <li key={p.key}>
                  <button
                    className={`precond-item${p.key === selected ? " precond-item-active" : ""}`}
                    onClick={() => setSelected(p.key)}
                  >
                    <div className="precond-item-top">
                      <span className="mono precond-item-key">{p.key}</span>
                      <span
                        className={`pre-type-badge pre-type-${p.type.toLowerCase()}`}
                      >
                        {p.type || "(none)"}
                      </span>
                    </div>
                    <div className="precond-item-summary">
                      {p.summary || "(untitled)"}
                    </div>
                    <div className="precond-item-meta muted">
                      {p.status && (
                        <JiraStatus status={p.status} />
                      )}
                      {p.testCount} test{p.testCount === 1 ? "" : "s"}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
            {filtered.length > 0 && (
              <Pager
                compact
                page={listSafePage}
                pageSize={listPageSize}
                total={filtered.length}
                onPage={setListPage}
                onPageSize={(n) => {
                  setListPageSize(n);
                  setListPage(0);
                }}
              />
            )}
          </>
        )}
      </aside>
    </>
  );
}
