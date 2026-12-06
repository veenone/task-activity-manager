import { useEffect, useRef, useState } from "react";
import { ProgressBar, usePanelFocus } from "@agile-suite/core";
import type { LoggedWork, WorklogRow } from "../api";
import { workDuration } from "../lib/format";
import { cellEntries, dayLabel, dayState, entryDay, seconds } from "../lib/worklogWeek";
import { WorklogDayEntries } from "./WorklogDayEntries";
import { WorklogEntryForm } from "./WorklogEntryForm";
import type { WorklogCell } from "./WorklogGrid";

interface Props {
  profileId: string;
  // rows is the issues of the week on screen, the ones TAM does not hold
  // among them.
  rows: WorklogRow[];
  cell: WorklogCell;
  entries: LoggedWork[];
  target: number;
  today: string;
  nextGap: string;
  onIssue: (key: string) => void;
  onOpen: (cell: WorklogCell) => void;
  onClose: () => void;
}

// WorklogDayPanel is one day: how it stands against the target, every entry
// the reader logged on it, and the form that adds another. An empty cell
// opens on the form, because adding is what it was pressed for. A cell with
// time on it opens on the entries, with the form behind Add entry.
export function WorklogDayPanel({ profileId, rows, cell, entries, target, today, nextGap, onIssue, onOpen, onClose }: Props) {
  const [adding, setAdding] = useState(() => cell.add || cellEntries(entries, cell.key, cell.day).length === 0);
  // Escape closes the way ✕ does, and focus returns to the cell. The panel
  // takes focus here, after usePanelFocus has noted that cell.
  const panelRef = usePanelFocus<HTMLElement>(onClose, cell.day);
  const timeRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  useEffect(() => (timeRef.current ?? addRef.current)?.focus(), [adding]);

  const held = rows.filter((r) => r.cached);
  const row = held.find((r) => r.issue.key === cell.key) ?? held[0];
  const dayEntries = entries.filter((e) => entryDay(e) === cell.day);
  const logged = seconds(dayEntries);
  const state = dayState(logged, target, cell.day, today, workDuration);

  return (
    <aside ref={panelRef} className="detail-panel" aria-label={`Log work on ${dayLabel(cell.day)}`}>
      <div className="detail-head">
        <div className="detail-head-id">
          <h2 className="detail-key">{dayLabel(cell.day)}</h2>
          <span className="detail-head-status">{state.text}</span>
        </div>
        <button type="button" className="btn btn-ghost detail-close" onClick={onClose} aria-label="Close" title="Close">✕</button>
      </div>
      <div className="detail-body">
        <ProgressBar
          value={logged}
          max={target}
          label={`Logged on ${dayLabel(cell.day)}`}
          valueText={state.text}
          tone={state.tone === "complete" ? "complete" : logged > 0 ? "progress" : "muted"}
        />
        {/* Add entry is up here so a long day opens on its first entry: it
            takes focus, and at the end of the list it scrolled there. */}
        <div className="worklog-panel-total">
          <span className="muted small">{`${workDuration(logged)} logged of ${workDuration(target)}`}</span>
          {row && !adding && (
            <button ref={addRef} type="button" className="btn" onClick={() => setAdding(true)}>Add entry</button>
          )}
        </div>

        <WorklogDayEntries
          profileId={profileId}
          entries={dayEntries}
          rows={held}
          issueKey={cell.key}
          summaryOf={(key) => rows.find((r) => r.issue.key === key)?.issue.summary ?? ""}
        />

        {!row ? (
          <p className="muted">There is no issue to log on. Sync, or pick a week with an issue TAM holds.</p>
        ) : adding && (
          <WorklogEntryForm
            profileId={profileId}
            rows={held}
            row={row}
            day={cell.day}
            dayEntries={dayEntries}
            missing={target - logged}
            nextGap={nextGap}
            timeRef={timeRef}
            onIssue={onIssue}
            onOpen={onOpen}
          />
        )}
      </div>
    </aside>
  );
}
