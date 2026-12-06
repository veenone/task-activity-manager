import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { errMsg, useConfirm, useNotice } from "@agile-suite/core";
import type { LoggedWork, WorklogRow } from "../api";
import { PERM_DELETE_OWN_WORKLOGS, PERM_EDIT_OWN_WORKLOGS, PERM_WORK_ON_ISSUES } from "../api/permissions";
import { useDenial } from "../queries/permissions";
import { useDeleteWorklog, useEditWorklog } from "../queries/worklogWeek";
import { dayLabel, entryDay } from "../lib/worklogWeek";

interface Props {
  profileId: string;
  entry: LoggedWork;
  onEdit: () => void;
}

// WorklogEntryActions is Edit and Delete on one of the reader's entries. An
// entry not yet in Jira is only edited here: Discard is how it goes away.
export function WorklogEntryActions({ profileId, entry: e, onEdit }: Props) {
  const denial = useDenial(profileId);
  const remove = useDeleteWorklog(profileId);
  const { confirm } = useConfirm();
  const { notice } = useNotice();
  const inJira = !!e.log.id;
  const noEdit = denial(inJira ? PERM_EDIT_OWN_WORKLOGS : PERM_WORK_ON_ISSUES, e.key);
  const noDelete = denial(PERM_DELETE_OWN_WORKLOGS, e.key);
  const name = `the ${e.log.timeSpent} entry on ${e.key}`;

  async function askToDelete() {
    const ok = await confirm({
      title: "Delete worklog entry",
      message: `${e.log.timeSpent} on ${e.key}, ${dayLabel(entryDay(e))}${e.log.comment ? `, "${e.log.comment}"` : ""}. It is removed from Jira on Commit.`,
      confirmLabel: "Delete entry",
      danger: true,
    });
    if (ok) remove.mutate({ key: e.key, was: e.log }, { onError: (err) => void notice({ title: "Delete failed", message: errMsg(err), tone: "error" }) });
  }

  return (
    <div className="worklog-entry-actions">
      <button type="button" className="btn btn-ghost" aria-label={`Edit ${name}`} disabled={!!noEdit} title={noEdit || undefined} onClick={onEdit}>Edit</button>
      {inJira && (
        <button type="button" className="btn btn-ghost" aria-label={`Delete ${name}`} disabled={!!noDelete || remove.isPending} title={noDelete || undefined} onClick={() => void askToDelete()}>Delete</button>
      )}
    </div>
  );
}

// WorklogEntryEdit is an entry opened for correction where it stands. Only one
// not yet in Jira can move to another issue.
export function WorklogEntryEdit({ profileId, entry: e, rows, onDone }: { profileId: string; entry: LoggedWork; rows: WorklogRow[]; onDone: () => void }) {
  const edit = useEditWorklog(profileId);
  const [key, setKey] = useState(e.key);
  const [timeSpent, setTimeSpent] = useState(e.log.timeSpent);
  const [comment, setComment] = useState(e.log.comment);
  const [started, setStarted] = useState(e.log.started.slice(0, 16));
  const [error, setError] = useState("");
  const timeRef = useRef<HTMLInputElement>(null);
  useEffect(() => timeRef.current?.focus(), []);
  const id = `worklog-edit-${e.log.pendingId || e.log.id}`;

  function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    edit.mutate({ was: e.log, from: e.key, key, timeSpent, comment, started }, { onSuccess: onDone, onError: (err) => setError(errMsg(err)) });
  }

  return (
    <form className="add-worklog" onSubmit={onSubmit} aria-label={`Edit the ${e.log.timeSpent} entry on ${e.key}`}>
      {!e.log.id && (
        <label className="edit-row" htmlFor={`${id}-issue`}>
          <span className="muted small">Issue</span>
          <select id={`${id}-issue`} className="detail-input" value={key} onChange={(ev) => setKey(ev.target.value)}>
            {rows.map((r) => (
              <option key={r.issue.key} value={r.issue.key}>{`${r.issue.key} ${r.issue.summary}`}</option>
            ))}
          </select>
        </label>
      )}
      <label className="edit-row" htmlFor={`${id}-time`}>
        <span className="muted small">Time spent</span>
        <input id={`${id}-time`} className="detail-input" type="text" ref={timeRef} value={timeSpent} onChange={(ev) => { setTimeSpent(ev.target.value); setError(""); }} />
      </label>
      <label className="edit-row" htmlFor={`${id}-started`}>
        <span className="muted small">Started</span>
        <input id={`${id}-started`} className="detail-input" type="datetime-local" value={started} onChange={(ev) => { setStarted(ev.target.value); setError(""); }} />
      </label>
      <label className="edit-row" htmlFor={`${id}-comment`}>
        <span className="muted small">Comment</span>
        <input id={`${id}-comment`} className="detail-input" type="text" value={comment} onChange={(ev) => setComment(ev.target.value)} />
      </label>
      {error && <p className="error-text small" role="alert">{error}</p>}
      <div className="edit-actions">
        <button type="submit" className="btn btn-primary" disabled={!timeSpent.trim() || edit.isPending}>Save</button>
        <button type="button" className="btn" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}
