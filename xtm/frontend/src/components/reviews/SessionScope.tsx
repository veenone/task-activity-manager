import { useState } from "react";
import {
  AddTestsToReviewSession,
  RemoveTestFromReviewSession,
  errMsg,
} from "../../api";
import type { ReviewRefusal, ReviewSession } from "../../api";
import { splitKeys } from "./lists";

interface Props {
  profileId: string;
  session: ReviewSession;
  onChanged: () => void;
}

// SessionScope lists a draft session's tests and adds more by key. Tests can
// also be added from a Browse selection. A test whose status the session does
// not review is refused, and the reason is shown.
export function SessionScope({ profileId, session, onChanged }: Props) {
  const [keys, setKeys] = useState("");
  const [refused, setRefused] = useState<ReviewRefusal[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    setError("");
    try {
      const res = await AddTestsToReviewSession(profileId, session.id, splitKeys(keys));
      setRefused(res.refused);
      setKeys(res.refused.map((r) => r.key).join(" "));
      onChanged();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(key: string) {
    setError("");
    try {
      await RemoveTestFromReviewSession(profileId, session.id, key);
      onChanged();
    } catch (e) {
      setError(errMsg(e));
    }
  }

  return (
    <section className="review-scope" aria-label="Tests in this session">
      <h3>Tests ({session.items.length})</h3>
      {session.items.length === 0 ? (
        <p className="muted">No tests yet. Add them by key below, or select tests in Browse and choose Add to review.</p>
      ) : (
        <table className="review-table" aria-label="Tests in this session">
          <thead>
            <tr>
              <th scope="col">Key</th>
              <th scope="col">Summary</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {session.items.map((it) => (
              <tr key={it.testKey}>
                <td className="mono">{it.testKey}</td>
                <td>{it.summary}</td>
                <td>{it.status}</td>
                <td>
                  <button className="btn btn-ghost" onClick={() => remove(it.testKey)} aria-label={`Remove ${it.testKey}`}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <form
        className="review-add"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <label className="bulk-row">
          <span>Add tests by key</span>
          <input className="detail-input" value={keys} onChange={(e) => setKeys(e.target.value)} placeholder="QA-1 QA-2" />
        </label>
        <button type="submit" className="btn" disabled={busy || !keys.trim()}>
          Add
        </button>
      </form>
      {refused.length > 0 && (
        <ul className="review-refused" aria-label="Tests not added">
          {refused.map((r) => (
            <li key={r.key}>
              <span className="mono">{r.key}</span>: {r.reason}
            </li>
          ))}
        </ul>
      )}
      {error && <div className="error-text">{error}</div>}
    </section>
  );
}
