import { Fragment, useState } from "react";
import type { KeyboardEvent } from "react";
import { JiraStatus, ProgressBar, filteredEmpty } from "@agile-suite/core";
import type { LoggedWork, WorklogRow } from "../api";
import { workDuration } from "../lib/format";
import { cellEntries, dayLabel, dayState, dayTotals, isWeekend, rowGroups, seconds } from "../lib/worklogWeek";
import { TypeChip } from "./TypeChip";

export interface WorklogCell {
  key: string;
  day: string;
  // add opens the panel on the form even when the cell has time on it, for
  // the paths that are there to fill a day.
  add?: boolean;
}

interface Props {
  days: string[];
  today: string;
  rows: WorklogRow[];
  // filtered says the text filter hid every row the week has.
  filtered: boolean;
  // searching opens every group, so a match is never inside a folded one.
  searching: boolean;
  // entries is everything the reader logged in the days shown, on every
  // issue. The column totals count all of it, whatever the filter hides.
  entries: LoggedWork[];
  // target is the seconds a workday is measured against.
  target: number;
  selected: WorklogCell | null;
  onSelect: (cell: WorklogCell) => void;
}

const STEP: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

// WorklogGrid is the week: issues down the side, days across the top, and
// the reader's own time where they meet. Each cell of an issue TAM holds is
// a button that opens the form for that issue and day.
export function WorklogGrid({ days, today, rows, filtered, searching, entries, target, selected, onSelect }: Props) {
  const totals = dayTotals(entries);
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  // The cell Tab lands on. Every other one is reached with the arrow keys, so
  // the grid is one stop on the way to the panel and not a hundred.
  const [stop, setStop] = useState<WorklogCell | null>(null);
  const groups = rowGroups(rows, entries).map((g) => ({ ...g, open: searching || !folded.has(g.id) }));
  const drawn = groups.flatMap((g) => (g.open ? g.rows : []));
  const reachable = (c: WorklogCell | null) => !!c && days.includes(c.day) && drawn.some((r) => r.cached && r.issue.key === c.key);
  const firstKey = drawn.find((r) => r.cached)?.issue.key ?? "";
  const tabCell = [stop, selected].find(reachable) ?? { key: firstKey, day: days.includes(today) ? today : days[0] };

  function toggle(id: string) {
    setFolded((cur) => {
      const next = new Set(cur);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  // The arrow keys walk the cells the way they walk a spreadsheet. A row
  // with no buttons (an issue the cache does not hold) is stepped over
  // rather than stopped at.
  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const step = STEP[e.key];
    const from = e.currentTarget;
    const table = from.closest("table");
    if (!step || !table) return;
    let row = Number(from.dataset.row);
    const col = Number(from.dataset.col) + step[1];
    for (;;) {
      row += step[0];
      if (row < 0 || row >= drawn.length || col < 0 || col >= days.length) return;
      const next = table.querySelector<HTMLElement>(`[data-row="${row}"][data-col="${col}"]`);
      if (next) {
        e.preventDefault();
        next.focus();
        return;
      }
      if (step[0] === 0) return;
    }
  }

  function renderRow(r: WorklogRow, index: number) {
    const { issue } = r;
    const rowEntries = entries.filter((e) => e.key === issue.key);
    const isSelected = selected?.key === issue.key;
    return (
      <tr key={issue.key} className={isSelected ? "worklog-row-selected" : undefined}>
        <th scope="row" className="worklog-issue">
          <div className="worklog-issue-box">
            <div className="worklog-issue-line">
              <span className="mono worklog-key">{issue.key}</span>
              {issue.type && <TypeChip type={issue.type} />}
              <span className="worklog-summary" title={issue.summary}>{issue.summary}</span>
              {issue.status && <JiraStatus status={issue.status} category={issue.statusCategory} />}
              {!r.cached && <span className="muted small" title="TAM does not hold this issue, so it is read only here">read only</span>}
            </div>
          </div>
        </th>
        {days.map((day, col) => {
          const cell = cellEntries(rowEntries, issue.key, day);
          const logged = seconds(cell);
          const pending = cell.some((e) => e.log.pending);
          const cls = `worklog-cell${day === today ? " worklog-today" : ""}${isWeekend(day) ? " worklog-weekend" : ""}`;
          const spoken = logged > 0 ? `${workDuration(logged)} logged${cell.length > 1 ? ` in ${cell.length} entries` : ""}` : "nothing logged";
          if (!r.cached) {
            return <td key={day} className={cls}>{logged > 0 ? workDuration(logged) : ""}</td>;
          }
          return (
            <td key={day} className={cls}>
              <button
                type="button"
                className="worklog-cell-btn"
                data-row={index}
                data-col={col}
                tabIndex={tabCell.key === issue.key && tabCell.day === day ? 0 : -1}
                onFocus={() => setStop({ key: issue.key, day })}
                aria-pressed={isSelected && selected?.day === day}
                aria-label={`${issue.key}, ${dayLabel(day)}, ${spoken}`}
                onKeyDown={onKeyDown}
                onClick={() => onSelect({ key: issue.key, day })}
              >
                {logged > 0 ? workDuration(logged) : <span className="worklog-add" aria-hidden="true">+</span>}
                {cell.length > 1 && <span className="worklog-count" aria-hidden="true">{`×${cell.length}`}</span>}
                {pending && <span className="pending-dot" role="img" aria-label="Pending changes" />}
              </button>
            </td>
          );
        })}
        <td className="worklog-sum">{rowEntries.length > 0 && workDuration(seconds(rowEntries))}</td>
      </tr>
    );
  }

  return (
    <div className="backlog-grid">
      <div className="worklog-scroll">
        <table className="worklog-table" aria-label="Your logged time by issue and day">
          <thead>
            <tr>
              <th scope="col" className="worklog-issue-head">Issue</th>
              {days.map((day) => {
                const logged = totals.get(day) ?? 0;
                const weekend = isWeekend(day);
                const state = dayState(logged, target, day, today, workDuration);
                return (
                  <th
                    key={day}
                    scope="col"
                    className={`worklog-day${day === today ? " worklog-today" : ""}${weekend ? " worklog-weekend" : ""}${weekend && logged === 0 ? " worklog-idle" : ""}`}
                  >
                    <span className="worklog-day-name">{dayLabel(day)}</span>
                    {day === today && <span className="muted small">today</span>}
                    {weekend ? (
                      logged > 0 && <span className="worklog-day-state">{workDuration(logged)}</span>
                    ) : (
                      <>
                        <ProgressBar
                          value={logged}
                          max={target}
                          label={`Logged on ${dayLabel(day)}`}
                          valueText={state.text}
                          tone={state.tone === "complete" ? "complete" : logged > 0 ? "progress" : "muted"}
                        />
                        <span className={`worklog-day-state worklog-state-${state.tone}`}>{state.text}</span>
                      </>
                    )}
                  </th>
                );
              })}
              <th scope="col" className="worklog-sum">Week</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={days.length + 2} className="muted worklog-empty">
                  {filtered
                    ? filteredEmpty("issues")
                    : "No open issue is assigned to you, and nothing was logged in these days."}
                </td>
              </tr>
            )}
            {groups.map((g) => (
              <Fragment key={g.id}>
                <tr className="worklog-group">
                  <th colSpan={days.length + 2} scope="colgroup">
                    <button type="button" className="detail-section-toggle" aria-expanded={g.open} onClick={() => toggle(g.id)}>
                      <span className="detail-section-chevron" aria-hidden="true">{g.open ? "▾" : "▸"}</span>
                      {g.title} <span className="detail-section-count">{g.rows.length}</span>
                    </button>
                  </th>
                </tr>
                {g.open && g.rows.map((r) => renderRow(r, drawn.indexOf(r)))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <p className="worklog-foot muted small">
        Arrow keys move between cells and Enter opens the day. The hours are yours only.
      </p>
    </div>
  );
}
