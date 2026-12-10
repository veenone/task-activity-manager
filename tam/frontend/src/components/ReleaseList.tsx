import { useEffect, useRef } from "react";
import { ProgressBar, StatusBadge } from "@agile-suite/core";
import type { BadgeTone } from "@agile-suite/core";
import type { VersionSummary } from "../api";
import { releaseDates, releaseStatus } from "../lib/releases";

interface Props {
  releases: VersionSummary[];
  selectedId: number;
  onSelect: (id: number) => void;
  // waiting maps a release id to what Commit will do to it.
  waiting: Map<number, string>;
  // status overrides the badge, for the timeline's Overdue (#691).
  status?: (v: VersionSummary) => { label: string; tone: BadgeTone };
  // showProject names each release's project beside it, for a profile whose
  // releases come from several (#699).
  showProject?: boolean;
}

// ReleaseList is the project's releases as a table: name, status, dates,
// and how many of its cached issues are finished. Picking a row shows its
// issues under the table. The name is a button so the row can be picked
// from the keyboard; the rest of the row repeats the click for a pointer.
export function ReleaseList({ releases, selectedId, onSelect, waiting, status: statusOf = releaseStatus, showProject = false }: Props) {
  const body = useRef<HTMLTableSectionElement>(null);
  // The list scrolls on its own, so the picked row is kept in view.
  useEffect(() => {
    body.current?.querySelector<HTMLElement>(".release-row-selected")?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);
  return (
    <table className="release-table" aria-label="Releases">
      <thead>
        <tr>
          <th scope="col">Release</th>
          <th scope="col">Status</th>
          <th scope="col">Dates</th>
          <th scope="col">Progress</th>
        </tr>
      </thead>
      <tbody ref={body}>
        {releases.map((v) => {
          const status = statusOf(v);
          const chip = waiting.get(v.id);
          const selected = v.id === selectedId;
          const progress = v.total > 0 ? `${v.done} of ${v.total} done` : "No issues";
          return (
            <tr key={v.id} className={`release-row${selected ? " release-row-selected" : ""}`} onClick={() => onSelect(v.id)}>
              <td>
                <button type="button" className="release-name" aria-pressed={selected} onClick={(e) => { e.stopPropagation(); onSelect(v.id); }}>
                  {v.name}
                </button>
                {showProject && <span className="release-project muted small">{v.project}</span>}
                {v.description && <span className="release-description muted small" title={v.description}>{v.description}</span>}
              </td>
              <td>
                <span className="release-badges">
                  <StatusBadge tone={status.tone} label={status.label} />
                  {chip && <span className="chip chip-draft">{chip}</span>}
                </span>
              </td>
              <td className="muted small">{releaseDates(v)}</td>
              <td>
                <span className="release-progress">
                  {v.total > 0 && (
                    <span className="release-progress-bar">
                      <ProgressBar value={v.done} max={v.total} label={`Finished issues in ${v.name}`} valueText={progress} tone="progress" />
                    </span>
                  )}
                  <span className="muted small">{progress}</span>
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
