import { useEffect, useState } from "react";
import { CloseReviewSession, DecideReviewItem, errMsg } from "../../api";
import type { ReviewDecisionKind, ReviewItem, ReviewSession } from "../../api";
import { TestDetail } from "../TestDetail";
import { useConfirm } from "../useConfirm";
import { DECISION_LABEL, decisionClass, splitLabels, splitVersions } from "./lists";

interface Props {
  profileId: string;
  session: ReviewSession;
  statuses: string[];
  jiraUrl: string;
  onChanged: () => void;
}

interface Draft {
  decision: ReviewDecisionKind;
  targetStatus: string;
  labels: string;
  fixVersions: string;
  remarks: string;
}

function draftOf(it: ReviewItem): Draft {
  return {
    decision: it.decision,
    targetStatus: it.targetStatus,
    labels: it.labels.join(", "),
    fixVersions: it.fixVersions.join(", "),
    remarks: it.remarks,
  };
}

// SessionRun walks a running session one test at a time: the test's detail
// beside it, and a decision with its outcome fields. Decisions are saved as
// they are made and can be changed until the session is closed; closing
// turns them into pending changes.
export function SessionRun({ profileId, session, statuses, jiraUrl, onChanged }: Props) {
  const [index, setIndex] = useState(0);
  const item = session.items[Math.min(index, session.items.length - 1)];
  const [draft, setDraft] = useState<Draft>(() => draftOf(item));
  const [showDetail, setShowDetail] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { confirm } = useConfirm();

  useEffect(() => {
    setDraft(draftOf(item));
    setError("");
  }, [item]);

  // Picking a decision fills its outcome from the session's defaults, so the
  // common case is one click; the fields stay editable for this test.
  function pick(decision: ReviewDecisionKind) {
    const fill =
      decision === "approve"
        ? {
            targetStatus: session.approveStatus,
            labels: session.approveLabels.join(", "),
            fixVersions: session.approveFixVersions.join(", "),
          }
        : decision === "rework"
          ? { targetStatus: session.reworkStatus, labels: session.reworkLabel, fixVersions: "" }
          : { targetStatus: "", labels: "", fixVersions: "" };
    setDraft((d) => ({ ...d, decision, ...(decision === item.decision ? draftOf(item) : fill), remarks: d.remarks }));
  }

  async function save(next: boolean) {
    setBusy(true);
    setError("");
    try {
      await DecideReviewItem(profileId, session.id, item.testKey, {
        decision: draft.decision,
        targetStatus: draft.targetStatus,
        labels: splitLabels(draft.labels),
        fixVersions: splitVersions(draft.fixVersions),
        remarks: draft.remarks,
      });
      onChanged();
      if (next) setIndex((i) => Math.min(i + 1, session.items.length - 1));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function close() {
    const undecided = session.items.length - session.decidedCount;
    const ok = await confirm({
      title: `Close "${session.title}"?`,
      message:
        "Approve and rework decisions become pending changes: status, labels, fix versions, the review comment and Test Plan membership. Nothing reaches Jira until you commit." +
        (undecided > 0 ? ` ${undecided} undecided ${undecided === 1 ? "test is" : "tests are"} left as they are.` : "") +
        " A closed session cannot be changed.",
      confirmLabel: "Close session",
    });
    if (!ok) return;
    setBusy(true);
    setError("");
    try {
      await CloseReviewSession(profileId, session.id);
      onChanged();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const deciding = draft.decision === "approve" || draft.decision === "rework";
  return (
    <div className="review-run">
      <div className="review-run-main">
        <ol className="review-items" aria-label="Tests in this session">
          {session.items.map((it, i) => (
            <li key={it.testKey}>
              <button
                className="review-item-btn"
                aria-current={it.testKey === item.testKey ? "true" : undefined}
                onClick={() => setIndex(i)}
              >
                <span className="mono">{it.testKey}</span>
                <span className="review-item-summary">{it.summary}</span>
                <span className={decisionClass(it.decision)}>{DECISION_LABEL[it.decision]}</span>
              </button>
            </li>
          ))}
        </ol>

        <section className="review-decision" aria-label={`Decision on ${item.testKey}`}>
          <h3>
            <span className="mono">{item.testKey}</span> {item.summary}
          </h3>
          <p className="muted">Scoped in status {item.status}.</p>
          <fieldset className="bulk-row bulk-row-radios">
            <legend className="sr-only">Decision</legend>
            {(["approve", "rework", "defer"] as const).map((d) => (
              <label key={d}>
                <input type="radio" name="review-decision" checked={draft.decision === d} onChange={() => pick(d)} />{" "}
                {d === "approve" ? "Approve" : d === "rework" ? "Needs rework" : "Defer"}
              </label>
            ))}
          </fieldset>
          {deciding && (
            <>
              <label className="bulk-row">
                <span>Move to</span>
                <select value={draft.targetStatus} onChange={(e) => setDraft({ ...draft, targetStatus: e.target.value })}>
                  <option value="">Keep the current status</option>
                  {[...new Set([...statuses, draft.targetStatus].filter(Boolean))].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
              <label className="bulk-row">
                <span>Add labels</span>
                <input className="detail-input" value={draft.labels} onChange={(e) => setDraft({ ...draft, labels: e.target.value })} />
              </label>
              {draft.decision === "approve" && (
                <label className="bulk-row">
                  <span>Add fix versions</span>
                  <input className="detail-input" value={draft.fixVersions} onChange={(e) => setDraft({ ...draft, fixVersions: e.target.value })} />
                </label>
              )}
            </>
          )}
          <label className="bulk-row">
            <span>Remarks</span>
            <textarea className="detail-input" value={draft.remarks} onChange={(e) => setDraft({ ...draft, remarks: e.target.value })} rows={3} />
          </label>
          {error && <div className="error-text">{error}</div>}
          <div className="review-actions">
            <button className="btn" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              Previous
            </button>
            <button className="btn" disabled={busy || !draft.decision} onClick={() => save(false)}>
              Save
            </button>
            <button
              className="btn btn-primary"
              disabled={busy || !draft.decision}
              onClick={() => save(true)}
            >
              Save and next
            </button>
            {!showDetail && (
              <button className="btn" onClick={() => setShowDetail(true)}>
                Show test detail
              </button>
            )}
          </div>
        </section>

        <div className="review-run-footer">
          <span>
            {session.decidedCount} of {session.items.length} decided
          </span>
          <button className="btn btn-primary" disabled={busy} onClick={close}>
            Close session…
          </button>
        </div>
      </div>
      {showDetail && (
        <TestDetail
          testKey={item.testKey}
          version={0}
          pendingForTest={[]}
          folders={[]}
          jiraUrl={jiraUrl}
          readOnly
          onClose={() => setShowDetail(false)}
          onEdited={() => {}}
        />
      )}
    </div>
  );
}
