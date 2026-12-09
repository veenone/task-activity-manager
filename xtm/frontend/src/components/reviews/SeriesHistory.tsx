import { StatusBadge } from "@agile-suite/core";
import type { ReviewSeries } from "../../api";
import { formatDate } from "../../dates";
import { STATE_LABEL, stateTone } from "./lists";

interface Props {
  series: ReviewSeries;
  onEdit: () => void;
  onStart: () => void;
  onDelete: () => void;
  onOpenSession: (id: string) => void;
}

// SeriesHistory is a series' header and its sessions, oldest first, with each
// session's decisions counted so a recurring review can be read over time.
export function SeriesHistory({ series, onEdit, onStart, onDelete, onOpenSession }: Props) {
  const total = series.sessions.reduce(
    (t, s) => ({ approved: t.approved + s.approved, rework: t.rework + s.rework, deferred: t.deferred + s.deferred }),
    { approved: 0, rework: 0, deferred: 0 },
  );
  return (
    <div className="review-panel">
      <header className="review-panel-header">
        <h2>{series.title}</h2>
        <button className="btn btn-primary" onClick={onStart}>
          Start a session
        </button>
        <button className="btn" onClick={onEdit}>
          Edit
        </button>
        <button className="btn btn-ghost" onClick={onDelete}>
          Delete
        </button>
      </header>
      <dl className="review-meta">
        {series.cadence && (
          <>
            <dt>Cadence</dt>
            <dd>{series.cadence}</dd>
          </>
        )}
        {series.facilitator && (
          <>
            <dt>Facilitator</dt>
            <dd>{series.facilitator}</dd>
          </>
        )}
        {series.targetPlan && (
          <>
            <dt>Test Plan</dt>
            <dd className="mono">{series.targetPlan}</dd>
          </>
        )}
        {series.eligibleStatuses.length > 0 && (
          <>
            <dt>Reviews statuses</dt>
            <dd>{series.eligibleStatuses.join(", ")}</dd>
          </>
        )}
      </dl>

      <h3>Sessions ({series.sessions.length})</h3>
      {series.sessions.length === 0 ? (
        <p className="muted">No session has been started from this series yet.</p>
      ) : (
        <>
          <table className="review-table" aria-label="Sessions of this series">
            <thead>
              <tr>
                <th scope="col">Session</th>
                <th scope="col">Date</th>
                <th scope="col">State</th>
                <th scope="col">Tests</th>
                <th scope="col">Approved</th>
                <th scope="col">Rework</th>
                <th scope="col">Deferred</th>
                <th scope="col">Undecided</th>
                <th scope="col">Outcome</th>
              </tr>
            </thead>
            <tbody>
              {series.sessions.map((s) => (
                <tr key={s.id}>
                  <td>
                    <button className="link-btn" onClick={() => onOpenSession(s.id)}>
                      {s.title}
                    </button>
                  </td>
                  <td>{formatDate(s.closedAt || s.createdAt)}</td>
                  <td>
                    <StatusBadge tone={stateTone(s.state)} label={STATE_LABEL[s.state] ?? s.state} />
                  </td>
                  <td>{s.items}</td>
                  <td>{s.approved}</td>
                  <td>{s.rework}</td>
                  <td>{s.deferred}</td>
                  <td>{s.undecided}</td>
                  <td>
                    <span className="series-bar" role="img" aria-label={`${s.approved} approved, ${s.rework} rework, ${s.deferred} deferred, ${s.undecided} undecided`}>
                      <span className="series-bar-approved" style={{ flexGrow: s.approved }} />
                      <span className="series-bar-rework" style={{ flexGrow: s.rework }} />
                      <span className="series-bar-deferred" style={{ flexGrow: s.deferred }} />
                      <span className="series-bar-undecided" style={{ flexGrow: s.undecided }} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted">
            Over {series.sessions.length} {series.sessions.length === 1 ? "session" : "sessions"}: {total.approved}{" "}
            approved, {total.rework} needed rework, {total.deferred} deferred.
          </p>
        </>
      )}
    </div>
  );
}
