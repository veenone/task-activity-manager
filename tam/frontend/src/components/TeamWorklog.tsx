import type { TeamMember } from "../api";
import { workDuration } from "../lib/format";

interface Props {
  members: TeamMember[];
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}

// TeamWorklog is the team section of the Worklog view: each member's entries
// for the week, read from their own pages. It shows what it could not read
// rather than leaving the member out.
export function TeamWorklog({ members, loading, error, onRetry }: Props) {
  if (loading) {
    return <p className="muted backlog-empty">Loading the team's work logs</p>;
  }
  if (error) {
    return (
      <p className="error-text" role="alert">
        Could not load the team's work logs: {error.message}{" "}
        <button type="button" className="btn btn-ghost" onClick={onRetry}>Retry</button>
      </p>
    );
  }
  return (
    <section className="team-worklog" aria-label="Team worklogs">
      {members.map((m) => {
        const total = m.entries.reduce((sum, e) => sum + e.log.seconds, 0);
        return (
          <article key={m.user} className="team-worklog-member">
            <h3>{m.user}</h3>
            <p className="muted small">{`${workDuration(total)} logged this week`}</p>
            {m.problem && (
              <p className="error-text small" role="alert">{`Could not read this member's worklogs: ${m.problem}`}</p>
            )}
            {!m.problem && !m.found && <p className="muted small">No readable worklog page was found for this member.</p>}
            {m.entries.length > 0 && (
              <ul className="team-worklog-entries">
                {m.entries.map((e) => (
                  <li key={`${e.key}-${e.log.id}`}>
                    <span className="mono">{e.key}</span> {e.log.timeSpent}
                    {e.log.comment ? ` ${e.log.comment}` : ""}
                  </li>
                ))}
              </ul>
            )}
          </article>
        );
      })}
    </section>
  );
}
