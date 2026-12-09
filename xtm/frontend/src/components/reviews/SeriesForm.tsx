import { useEffect, useState } from "react";
import { ListSavedViews } from "../../api";
import type { Container, ReviewSeries, ReviewSession } from "../../api";
import { emptySession } from "../../api";
import { SessionForm } from "./SessionForm";

interface Props {
  profileId: string;
  initial: ReviewSeries;
  statuses: string[];
  plans: Container[] | null;
  saveLabel: string;
  busy: boolean;
  onSave: (s: ReviewSeries) => void;
  onCancel: () => void;
}

const ALL_TESTS = "{}";

// SeriesForm edits a series: its cadence label, the browse filter a session
// starts with, and the session defaults, which SessionForm already edits.
export function SeriesForm({ profileId, initial, statuses, plans, saveLabel, busy, onSave, onCancel }: Props) {
  const [cadence, setCadence] = useState(initial.cadence);
  const [filter, setFilter] = useState(initial.filter || ALL_TESTS);
  const [views, setViews] = useState<{ id: string; name: string; query: string }[]>([]);

  useEffect(() => {
    ListSavedViews(profileId).then(setViews, () => setViews([]));
  }, [profileId]);

  // A saved filter that was later renamed or deleted still shows, by what it
  // matches, so editing a series never drops its filter silently.
  const known = filter === ALL_TESTS || views.some((v) => v.query === filter);

  return (
    <>
      <label className="bulk-row">
        <span>Cadence</span>
        <input className="detail-input" value={cadence} onChange={(e) => setCadence(e.target.value)} placeholder="e.g. every sprint" />
      </label>
      <label className="bulk-row">
        <span>Tests a session starts with</span>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value={ALL_TESTS}>All tests</option>
          {views.map((v) => (
            <option key={v.id} value={v.query}>
              {v.name}
            </option>
          ))}
          {!known && <option value={filter}>A filter that is no longer saved</option>}
        </select>
      </label>
      <p className="muted">Save a filter from Browse to choose it here. A test in a status the series does not review is left out.</p>
      <SessionForm
        initial={{ ...emptySession, ...initial } as ReviewSession}
        statuses={statuses}
        plans={plans}
        saveLabel={saveLabel}
        hideNotes
        busy={busy}
        onSave={(s) => onSave({ ...initial, ...s, cadence, filter })}
        onCancel={onCancel}
      />
    </>
  );
}
