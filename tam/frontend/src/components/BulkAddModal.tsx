import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Modal, announce, call, errMsg, toPlainText, useConfirm, useProfile } from "@agile-suite/core";
import { CreateIssuesBulk } from "../api";
import type { Profile, Settings } from "../api";
import { parseBulk, SUBTASK } from "../lib/bulkIssues";
import { offeredTypes } from "../lib/offeredTypes";
import { plural } from "../lib/format";
import { duplicateNameIds, sprintOptionLabel } from "../lib/sprintOptions";
import { invalidateWrites } from "../queries/invalidate";
import { useOpenSprints } from "../queries/boards";
import { useTypesOf } from "../queries/bulk";
import { useProfileProjects } from "../queries/projects";
import { useEpics } from "../queries/tree";
import { BulkPresets } from "./BulkPresets";
import { PriorityPicker } from "./PriorityPicker";

interface Props {
  onClose: () => void;
  onCreated: (keys: string[]) => void;
}

const EPIC_SUMMARY_MAX = 48;

// countLine is what the batch will make, said before anything is saved.
function countLine(issues: number, subtasks: number): string {
  return `${plural(issues, "issue", "issues")} and ${plural(subtasks, "sub-task", "sub-tasks")}`;
}

// BulkAddModal drafts a tree of issues from text. Nothing it makes reaches
// Jira until Commit; it is saved all at once or not at all.
export function BulkAddModal({ onClose, onCreated }: Props) {
  const { activeId } = useProfile<Profile, Settings>();
  const qc = useQueryClient();
  const { confirm } = useConfirm();
  const projects = useProfileProjects(activeId).data ?? [];
  const [chosenProject, setChosenProject] = useState("");
  // The profile's own project is the first, and "" is how a call names it.
  const project = chosenProject === projects[0] ? "" : chosenProject;
  const typeList = offeredTypes(useTypesOf(activeId, project).data);
  const epics = useEpics(activeId).data ?? [];
  const sprints = useOpenSprints(activeId).data ?? [];
  const dups = duplicateNameIds(sprints);
  const [text, setText] = useState("");
  const [chosenType, setChosenType] = useState("");
  const [epic, setEpic] = useState("");
  const [priority, setPriority] = useState("");
  const [labels, setLabels] = useState("");
  const [sprintId, setSprintId] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const defaultType = typeList.some((o) => o.value === chosenType) ? chosenType : typeList[0]?.value ?? "task";
  const sprintName = sprints.find((s) => String(s.id) === sprintId)?.name ?? "";
  const parsed = useMemo(
    () => parseBulk(text, { types: typeList, defaultType, sprintName }),
    // typeList is rebuilt every render; its content follows the project.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [text, defaultType, sprintName, JSON.stringify(typeList)],
  );
  const labelOf = (type: string) => (type === SUBTASK ? "Sub-task" : typeList.find((o) => o.value === type)?.label ?? type);

  async function requestClose() {
    if (text.trim() === "" || (await confirm({
      title: "Discard this list?",
      message: "What you have typed here has not been saved. Nothing reaches Jira either way.",
      confirmLabel: "Discard",
      danger: true,
    }))) onClose();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving || parsed.errors.length > 0 || parsed.items.length === 0) return;
    setSaving(true);
    setError("");
    try {
      const keys = await call(() => CreateIssuesBulk(activeId, project, {
        epic,
        priority,
        labels: labels.split(",").map((l) => l.trim()).filter(Boolean),
        sprintId,
        sprintName,
        items: parsed.items.map(({ type, summary, parent }) => ({ type, summary, parent })),
      }));
      invalidateWrites(qc, activeId);
      announce(`${countLine(parsed.issues, parsed.subtasks)} drafted. Commit creates them in Jira.`);
      onCreated(keys);
      onClose();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal onClose={() => void requestClose()} className="modal pending-modal bulk-add-modal" labelledBy="bulk-add-title" closeOnOverlayClick={false}>
      <div className="pending-head">
        <div className="new-issue-title">
          <h2 id="bulk-add-title">Bulk add</h2>
          <p className="muted small">
            One issue per line. Indent a line to make it a sub-task of the line above. Start a line with [type] to set its type.
            Drafted locally; Commit creates them in Jira.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => void requestClose()} title="Close" aria-label="Close">
          ✕
        </button>
      </div>

      <form id="bulk-add-form" className="bulk-body edit-form" onSubmit={(e) => void onSubmit(e)}>
        <label className="edit-row edit-row-stacked" htmlFor="bulk-text">
          <span className="muted small">Issues</span>
          <textarea
            id="bulk-text"
            className="detail-input bulk-text"
            rows={6}
            spellCheck={false}
            placeholder={"Write the spec\n  Outline\n  Review\n[bug] Fix the login crash"}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <p className="bulk-count" role="status">{countLine(parsed.issues, parsed.subtasks)}</p>
        {parsed.errors.length > 0 && (
          <ul className="bulk-errors error-text small" aria-label="Problems in the list">
            {parsed.errors.map((er) => (
              <li key={`${er.line}-${er.message}`}>{`Line ${er.line}: ${er.message}`}</li>
            ))}
          </ul>
        )}
        {parsed.errors.length === 0 && parsed.items.length > 0 && (
          <ol className="bulk-preview small" aria-label="Preview">
            {parsed.items.map((it) => (
              <li key={it.line} className={it.parent >= 0 ? "bulk-preview-sub" : undefined}>
                <span className="muted">{labelOf(it.type)}</span> {it.summary}
              </li>
            ))}
          </ol>
        )}

        <div className="bulk-fields">
          {projects.length > 1 && (
            <label className="edit-row" htmlFor="bulk-project">
              <span className="muted small">Project</span>
              <select id="bulk-project" className="detail-input" value={chosenProject || projects[0]} onChange={(e) => setChosenProject(e.target.value)}>
                {projects.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </label>
          )}
          <label className="edit-row" htmlFor="bulk-type">
            <span className="muted small">Type</span>
            <select id="bulk-type" className="detail-input" value={defaultType} onChange={(e) => setChosenType(e.target.value)}>
              {typeList.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
          <label className="edit-row" htmlFor="bulk-epic">
            <span className="muted small">Epic</span>
            <select id="bulk-epic" className="detail-input" value={epic} onChange={(e) => setEpic(e.target.value)}>
              <option value="">(none)</option>
              {epics.map((ep) => {
                const plain = toPlainText(ep.summary, "summary");
                const cut = plain.length > EPIC_SUMMARY_MAX ? `${plain.slice(0, EPIC_SUMMARY_MAX)}…` : plain;
                return <option key={ep.key} value={ep.key}>{`${ep.key} ${cut}`}</option>;
              })}
            </select>
          </label>
          <label className="edit-row" htmlFor="bulk-sprint">
            <span className="muted small">Sprint</span>
            <select id="bulk-sprint" className="detail-input" value={sprintId} onChange={(e) => setSprintId(e.target.value)}>
              <option value="">Backlog</option>
              {sprints.map((s) => (
                <option key={s.id} value={s.id}>{sprintOptionLabel(s, dups)}</option>
              ))}
            </select>
          </label>
          <div className="edit-row">
            <label className="muted small" htmlFor="bulk-priority">Priority</label>
            <PriorityPicker profileId={activeId} id="bulk-priority" value={priority} onChange={setPriority} emptyLabel="(default)" />
          </div>
          <label className="edit-row" htmlFor="bulk-labels">
            <span className="muted small">Labels</span>
            <input id="bulk-labels" className="detail-input" type="text" placeholder="comma separated" value={labels} onChange={(e) => setLabels(e.target.value)} />
          </label>
        </div>

        <BulkPresets profileId={activeId} text={text} onLoad={setText} />
      </form>

      <div className="pending-actions">
        <span className="new-issue-status">
          {error && <span className="error-text small" role="alert">{error}</span>}
        </span>
        <span className="pending-footer-buttons">
          <button type="button" className="btn" onClick={() => void requestClose()} disabled={saving}>Cancel</button>
          <button type="submit" form="bulk-add-form" className="btn btn-primary" disabled={saving || parsed.errors.length > 0 || parsed.items.length === 0}>
            {saving ? "Creating" : "Create drafts"}
          </button>
        </span>
      </div>
    </Modal>
  );
}
