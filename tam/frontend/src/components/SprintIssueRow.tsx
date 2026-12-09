// One card in the Sprints tree: checkbox, type, key, summary with its family
// lead, status, owner and points, in the Backlog's column order.
import type { KeyboardEvent, MouseEvent } from "react";
import { JiraStatus, RowLead, toPlainText } from "@agile-suite/core";
import type { RowPlace } from "@agile-suite/core";
import type { Issue } from "../api";
import { SubtaskToggle } from "./SubtaskToggle";
import { TypeChip } from "./TypeChip";

interface Props {
  issue: Issue;
  place: RowPlace;
  index: number | undefined;
  selected: boolean;
  checked: boolean;
  focused: boolean;
  // subtasks is how many subtasks the card has, 0 for none, and expanded
  // whether they are drawn; both are only read when subtasks > 0.
  subtasks: number;
  expanded: boolean;
  onToggleChildren: () => void;
  onCheck: () => void;
  onClick: (e: MouseEvent) => void;
  onKeyDown: (e: KeyboardEvent) => void;
}

// SprintIssueRow draws a card and does nothing else: the tree owns focus,
// selection and the keyboard, and hands each row the outcome.
export function SprintIssueRow({
  issue, place, index, selected, checked, focused, subtasks, expanded, onToggleChildren, onCheck, onClick, onKeyDown,
}: Props) {
  const summary = toPlainText(issue.summary, "summary");
  return (
    <div
      role="treeitem"
      aria-selected={selected}
      aria-label={`${issue.key} ${summary}`}
      aria-level={place === "root" ? 2 : 3}
      aria-expanded={subtasks > 0 ? expanded : undefined}
      tabIndex={focused ? 0 : -1}
      data-tree-index={index}
      data-tree-key={issue.key}
      className={`folder-item sprint-issue-row${selected ? " folder-selected" : ""}`}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <input
        type="checkbox"
        className="sprint-check"
        // Out of the tab order: the tree is one tab stop, and a checkbox per
        // card would make it one stop per card. Space on the row checks it.
        tabIndex={-1}
        checked={checked}
        aria-label={`Check ${issue.key}`}
        onClick={(e) => e.stopPropagation()}
        onChange={onCheck}
      />
      <TypeChip type={issue.type} />
      <span className="sprint-cell epic-cell-key accent-text" title={issue.key}>{issue.key}</span>
      <span className="sprint-cell epic-cell-summary row-summary">
        <RowLead
          place={place}
          toggle={<SubtaskToggle issueKey={issue.key} count={subtasks} expanded={expanded} onToggle={onToggleChildren} />}
        />
        <span className="row-summary-text" title={summary}>{summary}</span>
      </span>
      <span className="sprint-cell">
        <JiraStatus status={issue.status} category={issue.statusCategory} />
      </span>
      {/* Every card names its owner, a subtask included, the way a Backlog
          row does; "-" is the Backlog's word for nobody. */}
      <span className="sprint-cell sprint-cell-assignee" title={issue.assignee || undefined}>{issue.assignee || "-"}</span>
      <span className="sprint-cell epic-cell-points">{issue.storyPoints ?? "-"}</span>
      {issue.pending && <span className="pending-dot" role="img" aria-label="Pending changes" />}
    </div>
  );
}
