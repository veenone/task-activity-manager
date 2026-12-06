import { useState } from "react";
import { errMsg, useNotice } from "@agile-suite/core";
import type { LoggedWork, WorklogRow } from "../api";
import { WorklogEntryActions, WorklogEntryEdit } from "./WorklogEntryActions";
import { useDiscardById } from "../queries/pending";
import { timeline } from "../lib/worklogWeek";

interface Props {
  profileId: string;
  // entries is everything the reader logged on the day, on any issue.
  entries: LoggedWork[];
  // issueKey is the issue the panel was opened on, whose entries are marked.
  issueKey: string;
  // summaryOf names an issue, or "" for one the grid does not hold.
  summaryOf: (key: string) => string;
  // rows is the issues a pending entry can be moved to.
  rows: WorklogRow[];
}

// WorklogDayEntries is a day as it was worked: the entries in the order they
// started, with the stretches nothing was logged on between them and a line
// on any entry that covers the same time as another. Two entries at once are
// not refused, because Jira allows them; they are pointed out.
export function WorklogDayEntries({ profileId, entries, issueKey, summaryOf, rows }: Props) {
  const [editing, setEditing] = useState("");
  const discard = useDiscardById(profileId);
  const { notice } = useNotice();
  if (entries.length === 0) return <p className="muted">Nothing logged on this day.</p>;
  return (
    <ul className="worklog-entries" aria-label="Your entries that day">
      {timeline(entries).map(({ entry: e, span, gap, overlaps }) => {
        // The id first: an entry in Jira keeps its place once a change to it is
        // pending.
        const id = e.log.id ? `${e.key}-${e.log.id}` : `pending-${e.log.pendingId}`;
        return (
        <li key={id}>
          {gap && <p className="worklog-entry-gap">{`${gap}, nothing logged`}</p>}
          <div className={`worklog-entry${e.key === issueKey ? " worklog-entry-current" : ""}`}>
            <div className="worklog-entry-line">
              <span className="worklog-entry-span">{span}</span>
              <strong>{e.log.timeSpent}</strong>
              {e.log.pending && (
                <>
                  <span className="pending-dot" role="img" aria-label="Pending changes" />
                  <button
                    type="button"
                    className="btn btn-discard btn-discard-row"
                    aria-label={`Discard the ${e.log.timeSpent} entry on ${e.key}`}
                    disabled={discard.isPending}
                    onClick={() =>
                      discard.mutate(
                        { id: e.log.pendingId ?? 0, key: e.key },
                        { onError: (err) => void notice({ title: "Discard failed", message: errMsg(err), tone: "error" }) },
                      )
                    }
                  >
                    <span className="discard-mark" aria-hidden="true">✕</span>Discard
                  </button>
                </>
              )}
            </div>
            <p className="worklog-entry-issue">
              <span className="mono worklog-key">{e.key}</span> {summaryOf(e.key) || e.summary}
            </p>
            {e.log.comment && <p className="worklog-entry-comment">{e.log.comment}</p>}
            {overlaps && <p className="worklog-entry-overlap">{`Overlaps ${overlaps}`}</p>}
            {e.log.deleted ? (
              <p className="worklog-entry-overlap">To be deleted on Commit</p>
            ) : editing === id ? (
              <WorklogEntryEdit profileId={profileId} entry={e} rows={rows} onDone={() => setEditing("")} />
            ) : (
              <WorklogEntryActions profileId={profileId} entry={e} onEdit={() => setEditing(id)} />
            )}
          </div>
        </li>
        );
      })}
    </ul>
  );
}
