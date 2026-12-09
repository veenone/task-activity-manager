import { useState } from "react";
import type { Container, ReviewSession } from "../../api";
import { splitLabels, splitVersions } from "./lists";

interface Props {
  initial: ReviewSession;
  // Statuses the profile's tests are in, offered as eligible and target statuses.
  statuses: string[];
  // Test Plans a session can add approved tests to; null hides the field on a
  // backend without plans.
  plans: Container[] | null;
  saveLabel: string;
  // A series has no notes, so its form hides the field.
  hideNotes?: boolean;
  busy: boolean;
  onSave: (s: ReviewSession) => void;
  onCancel?: () => void;
}

// SessionForm edits a session's settings: who runs it, which statuses it
// reviews, and what approve and rework do to a test.
export function SessionForm({ initial, statuses, plans, saveLabel, hideNotes, busy, onSave, onCancel }: Props) {
  const [s, setS] = useState(initial);
  const [approveLabels, setApproveLabels] = useState(initial.approveLabels.join(", "));
  const [approveFix, setApproveFix] = useState(initial.approveFixVersions.join(", "));
  const set = (patch: Partial<ReviewSession>) => setS((cur) => ({ ...cur, ...patch }));
  const offered = [...new Set([...statuses, ...s.eligibleStatuses])];

  function toggleStatus(status: string, on: boolean) {
    set({
      eligibleStatuses: on
        ? [...s.eligibleStatuses, status]
        : s.eligibleStatuses.filter((x) => x !== status),
    });
  }

  function statusSelect(label: string, value: string, onChange: (v: string) => void) {
    return (
      <label className="bulk-row">
        <span>{label}</span>
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Keep the current status</option>
          {[...new Set([...statuses, value].filter(Boolean))].map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <form
      className="review-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...s, approveLabels: splitLabels(approveLabels), approveFixVersions: splitVersions(approveFix) });
      }}
    >
      <label className="bulk-row">
        <span>Title</span>
        <input className="detail-input" value={s.title} onChange={(e) => set({ title: e.target.value })} required />
      </label>
      <label className="bulk-row">
        <span>Facilitator</span>
        <input className="detail-input" value={s.facilitator} onChange={(e) => set({ facilitator: e.target.value })} />
      </label>
      <label className="bulk-row">
        <span>Participants</span>
        <input className="detail-input" value={s.participants} onChange={(e) => set({ participants: e.target.value })} />
      </label>

      <fieldset className="review-fieldset">
        <legend>Statuses this session reviews</legend>
        {offered.length === 0 && <p className="muted">No test statuses synced yet.</p>}
        {offered.map((st) => (
          <label key={st} className="review-check">
            <input
              type="checkbox"
              checked={s.eligibleStatuses.includes(st)}
              onChange={(e) => toggleStatus(st, e.target.checked)}
            />
            {st}
          </label>
        ))}
      </fieldset>

      {plans && (
        <label className="bulk-row">
          <span>Test Plan</span>
          <select value={s.targetPlan} onChange={(e) => set({ targetPlan: e.target.value })}>
            <option value="">None</option>
            {plans.map((p) => (
              <option key={p.key} value={p.key}>
                {p.key}: {p.summary}
              </option>
            ))}
          </select>
        </label>
      )}

      <fieldset className="review-fieldset">
        <legend>When a test is approved</legend>
        {statusSelect("Move to", s.approveStatus, (v) => set({ approveStatus: v }))}
        <label className="bulk-row">
          <span>Add labels</span>
          <input className="detail-input" value={approveLabels} onChange={(e) => setApproveLabels(e.target.value)} />
        </label>
        <label className="bulk-row">
          <span>Add fix versions</span>
          <input className="detail-input" value={approveFix} onChange={(e) => setApproveFix(e.target.value)} placeholder="Separate with commas" />
        </label>
      </fieldset>

      <fieldset className="review-fieldset">
        <legend>When a test needs rework</legend>
        {statusSelect("Move to", s.reworkStatus, (v) => set({ reworkStatus: v }))}
        <label className="bulk-row">
          <span>Add label</span>
          <input className="detail-input" value={s.reworkLabel} onChange={(e) => set({ reworkLabel: e.target.value.trim() })} />
        </label>
      </fieldset>

      {!hideNotes && (
        <label className="bulk-row">
          <span>Notes</span>
          <textarea className="detail-input" value={s.notes} onChange={(e) => set({ notes: e.target.value })} rows={3} />
        </label>
      )}

      <div className="review-actions">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy || !s.title.trim()}>
          {saveLabel}
        </button>
      </div>
    </form>
  );
}
