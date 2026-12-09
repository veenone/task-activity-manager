import type { ReviewSession } from "../../api";
import { formatDateTime } from "../../dates";
import { DECISION_LABEL, decisionClass } from "./lists";

// SessionRecord is a closed session, read only: who took part, and per test
// the decision, its outcome, and whether it reached the pending changes.
export function SessionRecord({ session }: { session: ReviewSession }) {
  const journalled = session.items.filter((it) => it.appliedAt).length;
  const skipped = session.items.filter((it) => it.applyError).length;
  return (
    <section className="review-record" aria-label="Review record">
      <dl className="review-meta">
        <dt>Facilitator</dt>
        <dd>{session.facilitator || "Not recorded"}</dd>
        <dt>Participants</dt>
        <dd>{session.participants || "Not recorded"}</dd>
        {session.targetPlan && (
          <>
            <dt>Test Plan</dt>
            <dd className="mono">{session.targetPlan}</dd>
          </>
        )}
        <dt>Closed</dt>
        <dd>{formatDateTime(session.closedAt)}</dd>
      </dl>
      {session.notes && <p className="review-notes">{session.notes}</p>}
      <p>
        {journalled} {journalled === 1 ? "decision was" : "decisions were"} queued as pending changes
        {skipped > 0 && `, ${skipped} could not be`}. Commit them from the Pending list.
      </p>
      <table className="review-table">
        <thead>
          <tr>
            <th>Key</th>
            <th>Summary</th>
            <th>Scoped status</th>
            <th>Decision</th>
            <th>Move to</th>
            <th>Labels</th>
            <th>Fix versions</th>
            <th>Remarks</th>
            <th>Outcome</th>
          </tr>
        </thead>
        <tbody>
          {session.items.map((it) => (
            <tr key={it.testKey}>
              <td className="mono">{it.testKey}</td>
              <td>{it.summary}</td>
              <td>{it.status}</td>
              <td>
                <span className={decisionClass(it.decision)}>{DECISION_LABEL[it.decision]}</span>
              </td>
              <td>{it.targetStatus}</td>
              <td>{it.labels.join(", ")}</td>
              <td>{it.fixVersions.join(", ")}</td>
              <td>{it.remarks}</td>
              <td className={it.applyError ? "error-text" : undefined}>
                {it.applyError || (it.appliedAt ? "Queued" : "No change")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
