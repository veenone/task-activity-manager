import { useCallback, useEffect, useState } from "react";
import {
  CreateReviewSeries,
  DeleteReviewSeries,
  GetReviewSeries,
  ListReviewSeries,
  StartReviewFromSeries,
  UpdateReviewSeries,
  emptySeries,
  errMsg,
} from "../../api";
import type { Container, ReviewSeries, SeriesStart } from "../../api";
import { useConfirm } from "../useConfirm";
import { usePrompt } from "../usePrompt";
import { SeriesForm } from "./SeriesForm";
import { SeriesHistory } from "./SeriesHistory";

interface Props {
  profileId: string;
  statuses: string[];
  plans: Container[] | null;
  // Called with the session a series started, so the view can show it.
  onStarted: (start: SeriesStart) => void;
  onOpenSession: (id: string) => void;
}

// SeriesView lists the profile's review series beside the chosen one: its
// settings, a button that starts a session from it, and its history.
export function SeriesView({ profileId, statuses, plans, onStarted, onOpenSession }: Props) {
  const [list, setList] = useState<ReviewSeries[]>([]);
  const [selected, setSelected] = useState("");
  const [detail, setDetail] = useState<ReviewSeries | null>(null);
  const [editing, setEditing] = useState<ReviewSeries | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { confirm } = useConfirm();
  const { prompt } = usePrompt();

  const reload = useCallback(async () => {
    try {
      setList(await ListReviewSeries(profileId));
      if (selected) setDetail(await GetReviewSeries(profileId, selected));
    } catch (e) {
      setError(errMsg(e));
    }
  }, [profileId, selected]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function save(s: ReviewSeries) {
    setBusy(true);
    setError("");
    try {
      if (s.id) await UpdateReviewSeries(profileId, s);
      else setSelected((await CreateReviewSeries(profileId, s)).id);
      setEditing(null);
      await reload();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function start(s: ReviewSeries) {
    const title = await prompt({
      title: `Start a session from ${s.title}`,
      placeholder: "Leave empty to use the series title and today's date",
      submitLabel: "Start",
    });
    if (title === null) return;
    setError("");
    try {
      onStarted(await StartReviewFromSeries(profileId, s.id, title.trim()));
    } catch (e) {
      setError(errMsg(e));
    }
  }

  async function remove(s: ReviewSeries) {
    if (!(await confirm({ title: "Delete this series?", message: "Its sessions stay, as sessions of no series.", confirmLabel: "Delete" }))) return;
    try {
      await DeleteReviewSeries(profileId, s.id);
      setSelected("");
      setDetail(null);
      await reload();
    } catch (e) {
      setError(errMsg(e));
    }
  }

  return (
    <div className="reviews-view">
      <aside className="reviews-list" aria-label="Review series">
        <div className="reviews-list-tools">
          <button className="btn btn-primary" onClick={() => setEditing({ ...emptySeries })}>
            New series
          </button>
        </div>
        {list.length === 0 && <p className="muted">No series yet. A series is a template for a review that recurs.</p>}
        <ul>
          {list.map((s) => (
            <li key={s.id} className="reviews-row">
              <button
                className="reviews-row-btn"
                aria-current={s.id === selected ? "true" : undefined}
                onClick={() => {
                  setEditing(null);
                  setSelected(s.id);
                }}
              >
                <span className="reviews-row-title">{s.title}</span>
                <span className="muted">
                  {s.cadence ? `${s.cadence}, ` : ""}
                  {s.sessionCount} {s.sessionCount === 1 ? "session" : "sessions"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="reviews-main">
        {error && <div className="error-text">{error}</div>}
        {editing ? (
          <div className="review-panel">
            <h2>{editing.id ? "Edit series" : "New review series"}</h2>
            <div className="review-form">
              <SeriesForm
                key={editing.id || "new"}
                profileId={profileId}
                initial={editing}
                statuses={statuses}
                plans={plans}
                saveLabel={editing.id ? "Save series" : "Create series"}
                busy={busy}
                onSave={save}
                onCancel={() => setEditing(null)}
              />
            </div>
          </div>
        ) : detail && selected ? (
          <SeriesHistory
            series={detail}
            onEdit={() => setEditing(detail)}
            onStart={() => start(detail)}
            onDelete={() => remove(detail)}
            onOpenSession={onOpenSession}
          />
        ) : (
          <p className="muted reviews-empty">
            Choose a series, or create one. A series holds a scope filter and the session defaults, starts a
            session from them, and shows how its sessions turned out over time.
          </p>
        )}
      </section>
    </div>
  );
}
