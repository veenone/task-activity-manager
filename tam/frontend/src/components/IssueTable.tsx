import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import { RowLead, toPlainText } from "@agile-suite/core";
import { GRID_COLUMNS } from "../api";
import type { Issue, SortColumn } from "../api";
import { TypeChip } from "./TypeChip";
import { JiraStatus } from "@agile-suite/core";
import { hasTime, issueTime, timeBar, timeCell, timeCellTitle, timeUnestimated } from "../lib/issueTime";
import { ProgressBar } from "@agile-suite/core";
import { keyColumnWidth } from "../lib/keyColumn";
import { typeChipLabel } from "../lib/typeChip";
import { typeColumnWidth } from "../lib/typeColumn";
import { drawnParents, familyPlace, subtaskCounts, visibleFamilyIssues } from "../lib/issueFamilies";
import { SubtaskToggle } from "./SubtaskToggle";

// The pending dot shares the key cell, so the key column has to be wide
// enough for the longest key plus the dot and its margin.
const PENDING_DOT_PX = 20;


interface Props {
  issues: Issue[];
  // The instance's own word for the sub-task level, for the type chip.
  subtaskLabel?: string;
  selectedKey: string;
  onSelect: (key: string) => void;
  // The column the store ordered these rows by, "" for its default rank
  // order, and which way. Sorting is server-side (see api.ts), so the table
  // reports a click and renders whatever comes back.
  sort: SortColumn | "";
  desc: boolean;
  onSort: (column: SortColumn) => void;
  // checked and onCheck draw a checkbox in each key cell, for a view with a
  // selection bar (the Backlog). Without them the table draws none.
  checked?: Set<string>;
  onCheck?: (key: string) => void;
  // hideOrder leaves out the line saying the order, for a view that stacks
  // several tables and says it once (the Release timeline, #691).
  hideOrder?: boolean;
}

// A checkbox and its margin, which the key column has to make room for.
const CHECK_PX = 22;

// IssueTable renders one page of issues in the mockup's columns.
//
// Two things this used to get wrong, both of them layout:
//
// The key column was a fixed 84px, about eleven characters. Jira DC allows a
// ten-character project key, so a legal key overflowed, wrapped inside a 34px
// row, and was painted over by the type chip's opaque background, with no
// ellipsis to say so. It is now sized from the keys on the page (see
// lib/keyColumn.ts) and handed to every row as one custom property, because
// each row is its own grid container and a per-row max-content track would
// stop the columns lining up.
//
// The header used to be a sibling of the scrolling body, which meant its
// own position:sticky never fired (its scrolling ancestor was not its
// sibling) and its columns sat a scrollbar's width off the body's whenever
// the list scrolled. It now lives inside the scroller, so it sticks, and
// both grids are laid out in the same content box.
//
// The rows are no longer virtualised. A page is 25 rows and the overscan was
// 30, so the virtualiser rendered every row of every page anyway: it bought
// nothing and cost absolutely positioned rows, which is what forced the
// header outside the scroller in the first place.
export function IssueTable({ issues, subtaskLabel, selectedKey, onSelect, sort, desc, onSort, checked, onCheck, hideOrder }: Props) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState(new Set<string>());
  const counts = subtaskCounts(issues);
  const rows = visibleFamilyIssues(issues, collapsed);
  function toggleChildren(key: string) {
    if (!collapsed.has(key) && issues.some((i) => i.key === selectedKey && i.type === "subtask" && i.parentKey === key)) onSelect(key);
    setCollapsed((prev) => { const next = new Set(prev); if (!next.delete(key)) next.add(key); return next; });
  }

  // moveFocus walks the roving tabindex to a neighbouring row.
  function moveFocus(from: number, delta: number) {
    bodyRef.current?.querySelector<HTMLElement>(`[data-row-index="${from + delta}"]`)?.focus();
  }

  const keyWidth = keyColumnWidth(issues.map((i) => i.key), PENDING_DOT_PX + (onCheck ? CHECK_PX : 0));
  const typeWidth = typeColumnWidth(issues.map((i) => typeChipLabel(i.type, subtaskLabel)));
  const sortedLabel = GRID_COLUMNS.find((c) => c.id === sort)?.label;
  const parentKeys = drawnParents(issues);

  return (
    <div
      className="issue-table"
      // A treegrid, not a grid: the rows are a hierarchy the arrow keys
      // already walk and the toggles already open, and aria-level and
      // aria-expanded on a row mean nothing in a plain grid.
      role="treegrid"
      aria-label="Issues"
      aria-multiselectable="false"
      aria-rowcount={rows.length + 1}
      style={{ "--issue-key-w": keyWidth, "--type-col-w": typeWidth } as CSSProperties}
    >
      {/* The order was otherwise invisible, and rank order is the whole point
          of a backlog: a row's position means something, so say so. */}
      {!hideOrder && (
        <p className="issue-order muted small" role="status">
          {sortedLabel
            ? `Sorted by ${sortedLabel} ${desc ? "descending" : "ascending"}, drafts first. Click the column again to clear.`
            : "In Jira rank order, drafts first."}
          {" Subtasks stay under their parent. Filters include the whole group."}
        </p>
      )}
      <div className="issue-body" ref={bodyRef} role="rowgroup">
        <div className="issue-row issue-head" role="row" aria-rowindex={1}>
          {GRID_COLUMNS.map((col) => {
            const active = sort === col.id;
            return (
              <span
                key={col.id}
                role="columnheader"
                // aria-sort belongs on the header cell, not the button, and
                // "none" on the others is what says they are sortable but
                // not currently sorted.
                aria-sort={active ? (desc ? "descending" : "ascending") : "none"}
              >
                <button
                  type="button"
                  className={`issue-sort${active ? " issue-sort-active" : ""}`}
                  onClick={() => onSort(col.id)}
                  // The visible label is just the column name, so the button
                  // says what clicking it does. The visible text is contained
                  // in the accessible name, as WCAG 2.5.3 requires.
                  aria-label={`Sort by ${col.label}`}
                  title={`Sort by ${col.label}`}
                >
                  {col.label}
                  <span className="issue-sort-caret" aria-hidden="true">
                    {active ? (desc ? "▾" : "▴") : "▸"}
                  </span>
                </button>
              </span>
            );
          })}
        </div>
        {rows.map((iss, index) => {
          const selected = iss.key === selectedKey;
          const place = familyPlace(iss, parentKeys);
          const nested = place === "child";
          const summary = toPlainText(iss.summary, "summary");
          return (
            <div
              key={iss.key}
              role="row"
              aria-selected={selected}
              aria-rowindex={index + 2}
              aria-level={place === "root" ? 1 : 2}
              aria-expanded={counts.has(iss.key) ? !collapsed.has(iss.key) : undefined}
              aria-label={`${iss.key} ${summary}${iss.type === "subtask" && iss.parentKey ? `, subtask of ${iss.parentKey}` : ""}`}
              data-row-index={index}
              className={`issue-row${selected ? " issue-row-selected" : index % 2 ? " issue-row-alt" : ""}`}
              onClick={() => onSelect(iss.key)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" && counts.has(iss.key)) {
                  e.preventDefault();
                  if (collapsed.has(iss.key)) toggleChildren(iss.key);
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  if (counts.has(iss.key) && !collapsed.has(iss.key)) toggleChildren(iss.key);
                  else if (nested) bodyRef.current?.querySelector<HTMLElement>(`[data-row-index="${rows.findIndex((p) => p.key === iss.parentKey)}"]`)?.focus();
                } else if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(iss.key);
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  moveFocus(index, 1);
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  moveFocus(index, -1);
                }
              }}
              tabIndex={selected || (selectedKey === "" && index === 0) ? 0 : -1}
            >
              <span role="gridcell" className="issue-key" title={iss.key}>
                {onCheck && (
                  <input
                    type="checkbox"
                    className="issue-check"
                    // Out of the tab order, as on the Sprints view: the grid
                    // is one tab stop and the arrows walk it.
                    tabIndex={-1}
                    checked={checked?.has(iss.key) ?? false}
                    aria-label={`Check ${iss.key}`}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => onCheck(iss.key)}
                  />
                )}
                {iss.key}
                {iss.pending && <span className="pending-dot" role="img" aria-label="Pending changes" title="Has pending changes" />}
              </span>
              <span role="gridcell"><TypeChip type={iss.type} subtaskLabel={subtaskLabel} /></span>
              <span role="gridcell" className="issue-summary row-summary">
                <RowLead
                  place={place}
                  toggle={<SubtaskToggle issueKey={iss.key} count={counts.get(iss.key) ?? 0} expanded={!collapsed.has(iss.key)} onToggle={() => toggleChildren(iss.key)} />}
                />
                <span className="row-summary-text" title={summary}>{summary}</span>
              </span>
              <span role="gridcell">
                {iss.draft
                  ? <span className="chip chip-draft">Draft</span>
                  : <JiraStatus status={iss.status} category={iss.statusCategory} />}
              </span>
              <span role="gridcell" title={iss.assignee || undefined}>{iss.assignee || "-"}</span>
              <span role="gridcell" title={iss.sprintName}>{iss.sprintName || iss.sprintId || "-"}</span>
              <span role="gridcell">{iss.storyPoints ?? "-"}</span>
              {/* Blank, not a dash and not a zero: most projects estimate in
                  nothing but points, and a column of "0h" over all of them
                  would report a habit as a measurement. A row estimated
                  through its sub-tasks reads as the family, marked, which
                  is what lib/issueTime decides. */}
              <TimeCell issue={iss} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// TimeCell is the Backlog's Time column: a bar for how much of the
// estimate is gone, with the figures beside it.
//
// The bar is what makes the column readable at a glance; it is never the
// only carrier, so the figures sit next to it and the whole phrase,
// remaining included, is in the cell's title. A row with no estimate has
// nothing to fill a track against: it is marked with a stripe in its own
// colour instead, and the figures beside it say how long.
function TimeCell({ issue }: { issue: Issue }) {
  const time = issueTime(issue);
  const bar = timeBar(time);
  const text = timeCell(issue);
  if (!hasTime(time)) return <span role="gridcell" className="issue-time" />;
  return (
    <span role="gridcell" className="issue-time" title={timeCellTitle(issue) || undefined}>
      {bar && (
        <span className="issue-time-bar">
          <ProgressBar value={bar.value} max={bar.max} label={bar.label} valueText={bar.valueText} tone={bar.tone} />
        </span>
      )}
      {!bar && timeUnestimated(time) && (
        <span className="issue-time-bar">
          {/* Marking, not measuring: see lib/issueTime.timeUnestimated. */}
          <span className="progress-bar progress-bar-unestimated" aria-hidden="true" />
        </span>
      )}
      <span className="issue-time-text">{text}</span>
    </span>
  );
}
