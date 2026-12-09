import { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "@agile-suite/core";
import { useProfile } from "../../contexts/ProfileContext";
import { useCapabilities } from "../../features";
import {
  CreateReviewSession,
  ExportReviewSessions,
  ListContainers,
  ListReviewSessions,
  ListStatuses,
  PublishReviewIndex,
  ReviewSessionDefaults,
  emptySession,
  errMsg,
} from "../../api";
import type { Container, ReviewSession } from "../../api";
import { formatDate } from "../../dates";
import { REVIEWER_KEY } from "../test-detail/types";
import { SessionForm } from "./SessionForm";
import { SessionPanel } from "./SessionPanel";
import { STATE_LABEL, stateTone } from "./lists";
import { usePublish } from "./usePublish";
import { usePrompt } from "../usePrompt";
import "./reviews.css";

interface Props {
  jiraUrl: string;
  // Called after a close queues pending changes, so the Pending count follows.
  onChanged: () => void;
}

// ReviewsView is the review session history beside the chosen session (#697).
export function ReviewsView({ jiraUrl, onChanged }: Props) {
  const { activeId: profileId } = useProfile();
  const caps = useCapabilities(profileId);
  const [sessions, setSessions] = useState<ReviewSession[]>([]);
  const [selected, setSelected] = useState("");
  const [creating, setCreating] = useState<ReviewSession | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [statuses, setStatuses] = useState<string[]>([]);
  const [plans, setPlans] = useState<Container[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const hasPlans = caps.containerKinds.includes("testplan");
  const publishWithAsk = usePublish();
  const { prompt } = usePrompt();
  const checkedIds = sessions.filter((s) => checked.has(s.id)).map((s) => s.id);

  const reload = useCallback(async () => {
    if (!profileId) return;
    try {
      setSessions(await ListReviewSessions(profileId));
    } catch (e) {
      setError(errMsg(e));
    }
  }, [profileId]);

  useEffect(() => {
    setSelected("");
    setCreating(null);
    setChecked(new Set());
    void reload();
    if (!profileId) return;
    ListStatuses(profileId).then(setStatuses, () => setStatuses([]));
  }, [profileId, reload]);

  useEffect(() => {
    if (!profileId || !hasPlans) return;
    ListContainers(profileId, "testplan").then(setPlans, () => setPlans([]));
  }, [profileId, hasPlans]);

  async function startNew() {
    setError("");
    try {
      const d = await ReviewSessionDefaults(profileId);
      setCreating({ ...emptySession, ...d, facilitator: d.facilitator || (localStorage.getItem(REVIEWER_KEY) ?? "") });
      setSelected("");
    } catch (e) {
      setError(errMsg(e));
    }
  }

  async function create(s: ReviewSession) {
    setBusy(true);
    setError("");
    try {
      const made = await CreateReviewSession(profileId, s);
      setCreating(null);
      await reload();
      setSelected(made.id);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  // publishIndex writes one Confluence page linking the checked sessions'
  // pages. Each must have been published; the error names any that were not.
  async function publishIndex() {
    setError("");
    setNotice("");
    const title = (await prompt({ title: "Title of the index page", placeholder: "Test reviews, Q4", submitLabel: "Publish" }))?.trim();
    if (!title) return;
    try {
      const out = await publishWithAsk((ok) => PublishReviewIndex(profileId, title, checkedIds, ok), "the index page");
      if (out) setNotice(`Published as ${out.title}.`);
    } catch (e) {
      setError(errMsg(e));
    }
  }

  async function exportChecked() {
    setError("");
    setNotice("");
    try {
      const path = await ExportReviewSessions(profileId, checkedIds);
      if (path) setNotice(`Saved to ${path}`);
    } catch (e) {
      setError(errMsg(e));
    }
  }

  return (
    <div className="reviews-view">
      <aside className="reviews-list" aria-label="Review sessions">
        <div className="reviews-list-tools">
          <button className="btn btn-primary" onClick={startNew}>
            New session
          </button>
          <button className="btn" disabled={checked.size === 0} onClick={exportChecked}>
            Export to Excel ({checked.size})
          </button>
          <button className="btn" disabled={checked.size === 0} onClick={publishIndex}>
            Publish index…
          </button>
        </div>
        {notice && <p className="ok-text">{notice}</p>}
        {sessions.length === 0 && <p className="muted">No review sessions yet.</p>}
        <ul>
          {sessions.map((s) => (
            <li key={s.id} className="reviews-row">
              <input
                type="checkbox"
                aria-label={`Include ${s.title} in the export`}
                checked={checked.has(s.id)}
                onChange={(e) => {
                  const next = new Set(checked);
                  if (e.target.checked) next.add(s.id);
                  else next.delete(s.id);
                  setChecked(next);
                }}
              />
              <button
                className="reviews-row-btn"
                aria-current={s.id === selected ? "true" : undefined}
                onClick={() => {
                  setCreating(null);
                  setSelected(s.id);
                }}
              >
                <span className="reviews-row-title">{s.title}</span>
                <span className="muted">
                  {formatDate(s.createdAt)}, {s.decidedCount} of {s.itemCount} decided
                </span>
              </button>
              <StatusBadge tone={stateTone(s.state)} label={STATE_LABEL[s.state] ?? s.state} />
            </li>
          ))}
        </ul>
      </aside>

      <section className="reviews-main">
        {error && <div className="error-text">{error}</div>}
        {creating ? (
          <div className="review-panel">
            <h2>New review session</h2>
            <SessionForm
              initial={creating}
              statuses={statuses}
              plans={hasPlans ? plans : null}
              saveLabel="Create session"
              busy={busy}
              onSave={create}
              onCancel={() => setCreating(null)}
            />
          </div>
        ) : selected ? (
          <SessionPanel
            profileId={profileId}
            sessionId={selected}
            statuses={statuses}
            plans={hasPlans ? plans : null}
            jiraUrl={jiraUrl}
            onChanged={() => {
              void reload();
              onChanged();
            }}
            onDeleted={() => {
              setSelected("");
              void reload();
            }}
          />
        ) : (
          <p className="muted reviews-empty">
            Choose a session, or start a new one. A session scopes tests in the statuses it reviews, walks through
            them, and on close queues each decision as pending changes.
          </p>
        )}
      </section>
    </div>
  );
}
