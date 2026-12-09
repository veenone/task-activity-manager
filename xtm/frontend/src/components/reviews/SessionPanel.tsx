import { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "@agile-suite/core";
import {
  DeleteReviewSession,
  GetReviewSession,
  PublishReviewSession,
  StartReviewSession,
  UpdateReviewSession,
  errMsg,
} from "../../api";
import type { Container, ReviewSession } from "../../api";
import { useConfirm } from "../useConfirm";
import { SessionForm } from "./SessionForm";
import { SessionScope } from "./SessionScope";
import { SessionRun } from "./SessionRun";
import { SessionRecord } from "./SessionRecord";
import { STATE_LABEL, stateTone } from "./lists";
import { usePublish } from "./usePublish";

interface Props {
  profileId: string;
  sessionId: string;
  statuses: string[];
  plans: Container[] | null;
  jiraUrl: string;
  // Called after anything that changes the session list or the journal.
  onChanged: () => void;
  onDeleted: () => void;
}

// SessionPanel shows one session in the form its state calls for: settings
// and scope while a draft, the walk-through while running, the record once
// closed.
export function SessionPanel({ profileId, sessionId, statuses, plans, jiraUrl, onChanged, onDeleted }: Props) {
  const [session, setSession] = useState<ReviewSession | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const { confirm } = useConfirm();
  const publishWithAsk = usePublish();

  const load = useCallback(async () => {
    try {
      setSession(await GetReviewSession(profileId, sessionId));
      setError("");
    } catch (e) {
      setError(errMsg(e));
    }
  }, [profileId, sessionId]);

  useEffect(() => {
    setSession(null);
    void load();
  }, [load]);

  const changed = () => {
    void load();
    onChanged();
  };

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      changed();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (!session) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const out = await publishWithAsk((ok) => PublishReviewSession(profileId, session.id, ok), "this session");
      if (out) {
        setNotice(`Published as ${out.title}.`);
        changed();
      }
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!session) return;
    const ok = await confirm({
      title: `Delete "${session.title}"?`,
      message: "The session and its decisions are removed. Nothing was sent to Jira from it.",
      danger: true,
    });
    if (!ok) return;
    try {
      await DeleteReviewSession(profileId, session.id);
      onDeleted();
    } catch (e) {
      setError(errMsg(e));
    }
  }

  if (!session) {
    return error ? <div className="error-text">{error}</div> : <p className="muted">Loading…</p>;
  }
  return (
    <div className="review-panel">
      <header className="review-panel-header">
        <h2>{session.title}</h2>
        <StatusBadge tone={stateTone(session.state)} label={STATE_LABEL[session.state] ?? session.state} />
        {session.state !== "closed" && (
          <button className="btn btn-ghost" onClick={remove}>
            Delete
          </button>
        )}
        {session.state === "closed" && (
          <button className="btn" disabled={busy} onClick={publish}>
            {session.confluencePageId ? "Publish again" : "Publish to Confluence"}
          </button>
        )}
      </header>
      {error && <div className="error-text">{error}</div>}
      {notice && <p className="ok-text">{notice}</p>}

      {session.state === "draft" && (
        <div className="review-draft">
          <SessionForm
            key={session.updatedAt}
            initial={session}
            statuses={statuses}
            plans={plans}
            saveLabel="Save settings"
            busy={busy}
            onSave={(s) => run(() => UpdateReviewSession(profileId, s))}
          />
          <SessionScope profileId={profileId} session={session} onChanged={changed} />
          <div className="review-actions">
            <button
              className="btn btn-primary"
              disabled={busy || session.items.length === 0}
              onClick={() => run(() => StartReviewSession(profileId, session.id))}
            >
              Start review
            </button>
          </div>
        </div>
      )}
      {session.state === "running" && session.items.length > 0 && (
        <SessionRun profileId={profileId} session={session} statuses={statuses} jiraUrl={jiraUrl} onChanged={changed} />
      )}
      {session.state === "closed" && <SessionRecord session={session} />}
    </div>
  );
}
