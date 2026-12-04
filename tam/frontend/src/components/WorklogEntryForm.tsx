import { useState } from "react";
import type { FormEvent, RefObject } from "react";
import { call, errMsg } from "@agile-suite/core";
import { CheckWorkDuration } from "../api";
import type { LoggedWork, WorklogRow } from "../api";
import { useLogWork } from "../queries/pending";
import { workDuration } from "../lib/format";
import { nextStart } from "../lib/worklogWeek";
import type { WorklogCell } from "./WorklogGrid";
import { PERM_WORK_ON_ISSUES } from "../api/permissions";
import { useDenial } from "../queries/permissions";

interface Props {
  profileId: string;
  // rows is the issues work can be logged on: the ones TAM holds.
  rows: WorklogRow[];
  row: WorklogRow;
  day: string;
  dayEntries: LoggedWork[];
  // missing is the seconds the day is under its target, or less than one.
  missing: number;
  // nextGap is the nearest other workday still under the target, or "" when
  // there is none.
  nextGap: string;
  timeRef: RefObject<HTMLInputElement | null>;
  // onIssue moves the form to another issue and keeps what is typed in it.
  onIssue: (key: string) => void;
  // onOpen starts over on another cell.
  onOpen: (cell: WorklogCell) => void;
}

// PRESETS are the amounts the form offers in one press, as Jira reads them.
const PRESETS = ["30m", "1h", "2h", "4h"];

// WorklogEntryForm is the same form the issue panel carries, with the day
// filled in, so an entry made here is journalled the same way and reaches
// Jira on Commit.
export function WorklogEntryForm({ profileId, rows, row, day, dayEntries, missing, nextGap, timeRef, onIssue, onOpen }: Props) {
  const logWork = useLogWork(profileId);
  const denied = useDenial(profileId)(PERM_WORK_ON_ISSUES, row.issue.key);
  const [timeSpent, setTimeSpent] = useState("");
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  // A start the reader typed holds only while the offer it replaced stands.
  // Another entry on the day makes a new offer, and the field goes back to
  // following it.
  const [typedStart, setTypedStart] = useState<{ offer: string; value: string } | null>(null);
  const offer = nextStart(dayEntries, day);
  const started = typedStart?.offer === offer ? typedStart.value : offer;
  const blocked = !timeSpent.trim() || logWork.isPending || !!denied;

  async function check(): Promise<boolean> {
    try {
      await call(() => CheckWorkDuration(timeSpent));
      setError("");
      return true;
    } catch (e) {
      setError(errMsg(e));
      return false;
    }
  }

  async function log(thenNext: boolean) {
    if (!(await check())) return;
    try {
      await logWork.mutateAsync({ key: row.issue.key, timeSpent, comment, started });
      setTimeSpent("");
      setComment("");
      setTypedStart(null);
      if (thenNext && nextGap) onOpen({ key: row.issue.key, day: nextGap, add: true });
      else timeRef.current?.focus();
    } catch (e) {
      setError(errMsg(e));
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void log(false);
  }

  return (
    <form className="add-worklog" onSubmit={onSubmit} aria-labelledby="worklog-panel-form">
      <h3 id="worklog-panel-form">Add entry</h3>
      <label className="edit-row" htmlFor="worklog-panel-issue">
        <span className="muted small">Issue</span>
        <select id="worklog-panel-issue" className="detail-input" value={row.issue.key} onChange={(e) => onIssue(e.target.value)}>
          {rows.map((r) => (
            <option key={r.issue.key} value={r.issue.key}>{`${r.issue.key} ${r.issue.summary}`}</option>
          ))}
        </select>
      </label>
      <label className="edit-row" htmlFor="worklog-panel-time">
        <span className="muted small">Time spent</span>
        <input
          ref={timeRef}
          id="worklog-panel-time"
          className="detail-input"
          type="text"
          value={timeSpent}
          placeholder="2h 30m, 90m or 1d"
          onChange={(e) => { setTimeSpent(e.target.value); setError(""); }}
          onBlur={() => { if (timeSpent.trim()) void check(); }}
        />
      </label>
      <div className="worklog-presets" role="group" aria-label="Common amounts">
        {PRESETS.map((p) => (
          <button key={p} type="button" className="btn worklog-preset" onClick={() => { setTimeSpent(p); setError(""); }}>{p}</button>
        ))}
        {missing > 0 && (
          <button
            type="button"
            className="btn worklog-preset worklog-preset-fill"
            onClick={() => { setTimeSpent(workDuration(missing)); setError(""); }}
          >
            {`Fill the day, ${workDuration(missing)}`}
          </button>
        )}
      </div>
      <label className="edit-row" htmlFor="worklog-panel-started">
        <span className="muted small">Started</span>
        <input
          id="worklog-panel-started"
          className="detail-input"
          type="datetime-local"
          value={started}
          onChange={(e) => { setTypedStart({ offer, value: e.target.value }); setError(""); }}
        />
      </label>
      <label className="edit-row" htmlFor="worklog-panel-comment">
        <span className="muted small">Comment</span>
        <input
          id="worklog-panel-comment"
          className="detail-input"
          type="text"
          value={comment}
          placeholder="Optional"
          onChange={(e) => setComment(e.target.value)}
        />
      </label>
      {error && <p className="error-text small" role="alert">{error}</p>}
      <div className="edit-actions">
        <button type="submit" className="btn btn-primary" disabled={blocked} title={denied || undefined}>Log work</button>
        {nextGap && (
          <button type="button" className="btn" disabled={blocked} title={denied || undefined} onClick={() => void log(true)}>
            Log and go to next gap
          </button>
        )}
      </div>
      <span className="muted small">{denied || "Journaled now, pushed on Commit."}</span>
    </form>
  );
}
