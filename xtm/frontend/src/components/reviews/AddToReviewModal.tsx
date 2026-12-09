import { useEffect, useState } from "react";
import { useProfile } from "../../contexts/ProfileContext";
import { Modal } from "../Modal";
import {
  AddTestsToReviewSession,
  CreateReviewSession,
  ListReviewSessions,
  ReviewSessionDefaults,
  emptySession,
  errMsg,
} from "../../api";
import type { ReviewAddResult, ReviewSession } from "../../api";
import { REVIEWER_KEY } from "../test-detail/types";

interface Props {
  testKeys: string[];
  onComplete: () => void;
  onCancel: () => void;
}

const NEW = "__new__";

// AddToReviewModal adds the Browse selection to a review session that is not
// closed, or to a new one that takes the last session's settings. Tests the
// session does not review are refused with the reason.
export function AddToReviewModal({ testKeys, onComplete, onCancel }: Props) {
  const { activeId: profileId } = useProfile();
  const [open, setOpen] = useState<ReviewSession[]>([]);
  const [target, setTarget] = useState(NEW);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReviewAddResult | null>(null);

  useEffect(() => {
    ListReviewSessions(profileId).then(
      (all) => {
        const usable = all.filter((s) => s.state !== "closed");
        setOpen(usable);
        if (usable.length > 0) setTarget(usable[0].id);
      },
      (e) => setError(errMsg(e)),
    );
  }, [profileId]);

  async function apply() {
    setBusy(true);
    setError("");
    try {
      let id = target;
      if (target === NEW) {
        const d = await ReviewSessionDefaults(profileId);
        const made = await CreateReviewSession(profileId, {
          ...emptySession,
          ...d,
          title,
          facilitator: d.facilitator || (localStorage.getItem(REVIEWER_KEY) ?? ""),
        });
        id = made.id;
      }
      setResult(await AddTestsToReviewSession(profileId, id, testKeys));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const count = `${testKeys.length} ${testKeys.length === 1 ? "test" : "tests"}`;
  return (
    <Modal onClose={onCancel} className="modal bulk-modal" labelledBy="add-review-title">
      <div className="pending-head">
        <h2 id="add-review-title">Add {count} to a review</h2>
        <button className="btn btn-ghost" onClick={onCancel} title="Close" aria-label="Close">
          ✕
        </button>
      </div>
      <div className="bulk-body">
        {!result ? (
          <>
            <label className="bulk-row">
              <span>Session</span>
              <select value={target} onChange={(e) => setTarget(e.target.value)}>
                {open.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
                <option value={NEW}>New session…</option>
              </select>
            </label>
            {target === NEW && (
              <label className="bulk-row">
                <span>Title</span>
                <input className="detail-input" value={title} onChange={(e) => setTitle(e.target.value)} />
              </label>
            )}
            <p className="muted bulk-preview">
              Only tests in a status the session reviews are added. A new session starts with the settings of the
              last one; change them in Reviews.
            </p>
          </>
        ) : (
          <>
            <p className="ok-text">
              Added {result.added.length} {result.added.length === 1 ? "test" : "tests"}.
            </p>
            {result.refused.length > 0 && (
              <ul className="review-refused" aria-label="Tests not added">
                {result.refused.map((r) => (
                  <li key={r.key}>
                    <span className="mono">{r.key}</span>: {r.reason}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {error && <div className="error-text">{error}</div>}
      </div>
      <div className="pending-actions">
        {result ? (
          <button className="btn btn-primary" onClick={onComplete}>
            Done
          </button>
        ) : (
          <>
            <button className="btn" onClick={onCancel}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              disabled={busy || (target === NEW && !title.trim())}
              onClick={apply}
            >
              Add
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
