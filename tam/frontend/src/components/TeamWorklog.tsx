import { Fragment, useState } from "react";
import type { LoggedWork, TeamMember } from "../api";
import { workDuration } from "../lib/format";
import { dayLabel, dayState, dayTotals, entryDay, isWeekend, seconds } from "../lib/worklogWeek";

interface Props {
  members: TeamMember[];
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  days: string[];
  today: string;
  // target is the seconds a workday is measured against, the leader's own.
  target: number;
}

// byDay groups a member's entries under the day each was logged on, in day
// order. An entry with no start has no day and comes first, unnamed.
function byDay(entries: LoggedWork[]): [string, LoggedWork[]][] {
  const out = new Map<string, LoggedWork[]>();
  for (const e of entries) out.set(entryDay(e), [...(out.get(entryDay(e)) ?? []), e]);
  return [...out].sort(([a], [b]) => a.localeCompare(b));
}

// TeamWorklog is the team's week: members down the side and the days across
// the top, the same columns the leader's own grid has, so the two read alike.
// The hours answer who logged what on which day at a glance; a member's
// entries are folded under their row until asked for. It shows what it could
// not read rather than leaving the member out.
export function TeamWorklog({ members, loading, error, onRetry, days, today, target }: Props) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());

  function toggle(user: string) {
    setOpen((cur) => {
      const next = new Set(cur);
      if (!next.delete(user)) next.add(user);
      return next;
    });
  }

  if (loading) {
    return <div className="backlog-grid"><p className="muted backlog-empty">Loading the team's work logs</p></div>;
  }
  if (error) {
    return (
      <div className="backlog-grid">
        <p className="error-text backlog-empty" role="alert">
          Could not load the team's work logs: {error.message}{" "}
          <button type="button" className="btn btn-ghost" onClick={onRetry}>Retry</button>
        </p>
      </div>
    );
  }
  if (members.length === 0) {
    return (
      <div className="backlog-grid">
        <p className="muted backlog-empty">No assignee was found in the synced issues, so there is no team to read.</p>
      </div>
    );
  }

  return (
    <div className="backlog-grid">
      <div className="worklog-scroll">
        <table className="worklog-table team-worklog-table" aria-label="Team logged time by member and day">
          <thead>
            <tr>
              <th scope="col" className="worklog-issue-head">Member</th>
              {days.map((day) => (
                <th key={day} scope="col" className={`worklog-day${day === today ? " worklog-today" : ""}${isWeekend(day) ? " worklog-weekend" : ""}`}>
                  <span className="worklog-day-name">{dayLabel(day)}</span>
                  {day === today && <span className="muted small">today</span>}
                </th>
              ))}
              <th scope="col" className="worklog-sum">Week</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => {
              const totals = dayTotals(m.entries);
              const read = m.found && !m.problem;
              const shown = open.has(m.user);
              return (
                <Fragment key={m.user}>
                  <tr>
                    <th scope="row" className="worklog-issue">
                      <div className="team-worklog-member">
                        {m.entries.length > 0 && (
                          <button
                            type="button"
                            className="detail-section-toggle"
                            aria-expanded={shown}
                            aria-label={`${shown ? "Hide" : "Show"} ${m.user}'s entries`}
                            onClick={() => toggle(m.user)}
                          >
                            <span className="detail-section-chevron" aria-hidden="true">{shown ? "▾" : "▸"}</span>
                          </button>
                        )}
                        <h3>{m.user}</h3>
                      </div>
                      <p className="muted small">{`${workDuration(seconds(m.entries))} logged this week`}</p>
                      {m.problem && (
                        <p className="error-text small" role="alert">{`Could not read this member's worklogs: ${m.problem}`}</p>
                      )}
                      {!m.problem && !m.found && <p className="muted small">No readable worklog page was found for this member.</p>}
                    </th>
                    {days.map((day) => {
                      const logged = totals.get(day) ?? 0;
                      const tone = dayState(logged, target, day, today, workDuration).tone;
                      const cls = `worklog-cell${day === today ? " worklog-today" : ""}${isWeekend(day) ? " worklog-weekend" : ""}`;
                      // A past workday with nothing on it reads 0h, because that
                      // is the day a leader is looking for. A page that was not
                      // read says nothing, since nothing is known about it.
                      const missed = read && !isWeekend(day) && tone === "short";
                      return (
                        <td key={day} className={cls}>
                          {logged > 0 || missed ? <span className={isWeekend(day) ? undefined : `worklog-state-${tone}`}>{logged > 0 ? workDuration(logged) : "0h"}</span> : ""}
                        </td>
                      );
                    })}
                    <td className="worklog-sum">{m.entries.length > 0 && workDuration(seconds(m.entries))}</td>
                  </tr>
                  {shown && (
                    <tr className="team-worklog-detail">
                      <td colSpan={days.length + 2}>
                        {byDay(m.entries).map(([day, list]) => (
                          <div key={day} className="team-worklog-day">
                            {day && <p className="muted small">{dayLabel(day)}</p>}
                            <ul className="team-worklog-entries">
                              {list.map((e) => (
                                <li key={`${e.key}-${e.log.id}`}>
                                  <span className="mono worklog-key">{e.key}</span>
                                  {e.summary ? ` ${e.summary}` : ""} <strong>{e.log.timeSpent}</strong>
                                  {e.log.comment && <span className="muted">{` ${e.log.comment}`}</span>}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
