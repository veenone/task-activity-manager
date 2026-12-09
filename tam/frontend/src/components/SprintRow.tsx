import type { KeyboardEvent } from "react";
import { Menu, ProgressBar, StatusBadge } from "@agile-suite/core";
import type { BadgeTone, MenuItem } from "@agile-suite/core";
import type { SprintDetail } from "../api";
import { UNASSIGNED_SPRINT_STATE } from "../api";
import { DRAFT_SPRINT_HINT } from "../lib/sprintOptions";
import { sprintProgress, sprintWhen } from "../lib/sprintProgress";
import { CARD_MENU_CLASS } from "./CardMoveMenu";

// The four things a sprint row can open, each of them a dialog. The row
// itself performs none of them.
export interface SprintActions {
  onStart: () => void;
  onComplete: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

interface Props {
  detail: SprintDetail;
  // rowId is the tree's own id for this row, which is not the sprint id: it
  // is namespaced so it can never collide with an issue key, and the
  // unassigned node has no sprint id to be named by at all.
  rowId: string;
  index: number | undefined;
  open: boolean;
  focused: boolean;
  flashed: boolean;
  // busy is this sprint's own write in flight. Every other row's menu stays
  // usable: the lock is per profile, so a second write would be refused, but
  // greying out the whole tree for one rename would be a worse lie than
  // letting Jira answer.
  busy: boolean;
  // waiting names what Commit will do to this sprint, "Deleting on Commit",
  // or is empty when nothing waits.
  waiting?: string;
  // denied is why this account cannot manage sprints, empty when it can.
  denied?: string;
  onToggle: () => void;
  onKeyDown: (e: KeyboardEvent) => void;
  actions: SprintActions;
}

// DRAFT_GOAL is what stands in for a draft sprint's goal. A draft is not in
// Jira yet, so it has no goal to have recorded, and the blank the row would
// otherwise leave says nothing about why.
const DRAFT_GOAL = "not created in Jira yet";

// stateLabel prints Jira's lowercase state as a word rather than a shout.
// The badge's capitals are text-transform in the stylesheet: this string is
// also the row's accessible name, and a screen reader spells an uppercased
// one out letter by letter.
function stateLabel(state: string): string {
  return state.charAt(0).toUpperCase() + state.slice(1);
}

// badgeTone maps Jira's states onto the badge's four. Jira has no state for
// a sprint TAM has not created yet, so a draft is decided before this.
function badgeTone(state: string): BadgeTone {
  if (state === "active") return "active";
  if (state === "closed") return "closed";
  return "future";
}

// SprintRow is one sprint's header, on two lines. The first carries the
// caret, the name and state, the dates with the days left, and the menu; the
// second the goal, which wraps, and one bar of work done with its figures
// beside it. The dates sit over the bar in one column, so a reader runs an
// eye down the list and compares sprints.
//
// The goal is drawn here and nowhere else: the open sprint used to repeat it
// above its cards. There is no separate count of what the sprint holds
// either. An earlier cell called total - done "carried over" while done came
// from each card's status today, so it read 0 for almost every closed
// sprint; the close-time answer is the sprint report's.
export function SprintRow({
  detail, rowId, index, open, focused, flashed, busy, waiting, denied = "", onToggle, onKeyDown, actions,
}: Props) {
  // The board's own unassigned work arrives in the same list and under the
  // same shape, and is not a sprint: it has no state to badge, no dates to
  // print, and nothing that can be started, edited or deleted.
  const isSprint = detail.state !== UNASSIGNED_SPRINT_STATE;
  const when = sprintWhen(detail);
  const progress = sprintProgress(detail);

  // A draft is local until Commit, so it can still be rewritten or thrown
  // away by an account Jira would not let manage sprints.
  const held = detail.draft ? "" : denied;
  const items: MenuItem[] = [];
  // A draft can be started, since Commit creates it before it starts it,
  // but a sprint that is not in Jira cannot have run, so Complete is shown
  // and held back to say what Commit unlocks.
  if (detail.draft || detail.state === "future") {
    items.push({ key: "start", label: "Start sprint…", disabled: busy || !!denied, title: denied || undefined, onClick: actions.onStart });
  }
  if (detail.draft) {
    items.push({ key: "complete", label: "Complete sprint…", disabled: true, title: DRAFT_SPRINT_HINT });
  } else if (detail.state === "active") {
    items.push({ key: "complete", label: "Complete sprint…", disabled: busy || !!denied, title: denied || undefined, onClick: actions.onComplete });
  }
  if (items.length > 0) items.push({ key: "manage", divider: true });
  items.push({ key: "edit", label: "Edit sprint…", disabled: busy || !!held, title: held || undefined, onClick: actions.onEdit });
  items.push({ key: "delete", label: "Delete sprint…", danger: true, disabled: busy || !!held, title: held || undefined, onClick: actions.onDelete });
  // A draft reads "Draft" in the badge and the tree's own label, in the
  // amber every other thing waiting for Commit wears.
  const label = detail.draft ? "Draft" : stateLabel(detail.state);
  const goal = detail.draft ? DRAFT_GOAL : detail.goal;
  // A treeitem with an explicit label is announced by that label and
  // nothing else, so everything the row draws about where the sprint is and
  // how much of it is done has to be in the name or it is decoration for
  // sighted readers only (I3).
  const name = [detail.name, isSprint ? label : "", ...when, ...progress.figures].filter(Boolean).join(", ");

  return (
    <div
      role="treeitem"
      aria-selected={false}
      aria-expanded={open}
      aria-label={name}
      tabIndex={focused ? 0 : -1}
      data-tree-index={index}
      data-tree-key={rowId}
      className={`folder-item sprint-row${flashed ? " epic-row-moved" : ""}`}
      onClick={onToggle}
      onKeyDown={onKeyDown}
    >
      <span
        className="folder-caret folder-caret-toggle"
        role="presentation"
        onClick={(e) => { e.stopPropagation(); onToggle(); }}
      >
        {open ? "▾" : "▸"}
      </span>
      <span className="sprint-row-title">
        <span className="sprint-row-name" title={detail.name}>{detail.name}</span>
        {isSprint && <StatusBadge tone={detail.draft ? "draft" : badgeTone(detail.state)} label={label} />}
        {waiting && <span className="chip chip-draft">{waiting}</span>}
      </span>
      <span className="sprint-row-when">{when.join(" · ")}</span>
      {isSprint && goal && <span className="sprint-row-goal">{goal}</span>}
      <span className="sprint-row-progress">
        {progress.bar && (
          <ProgressBar
            value={progress.bar.value}
            max={progress.bar.max}
            label={`Work done in ${detail.name}`}
            valueText={progress.figures[0]}
            marker={progress.bar.marker}
            tone={progress.bar.tone}
          />
        )}
        <span className="sprint-row-figures">{progress.figures.join(" · ")}</span>
      </span>
      <span className="sprint-row-actions">
        {isSprint && (
          // The row answers its own keys and toggles on click, so the menu
          // stops both before either reaches it, exactly as the board card's
          // menu does. It carries that menu's class and its tab index too:
          // the tree is one tab stop, so a trigger per row would add one
          // stop per sprint, and the class is the handle the keyboard path
          // clicks, since a trigger the Menu primitive owns has no other.
          <span
            className="board-card-menu-wrap"
            role="presentation"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <Menu
              label="Actions"
              items={items}
              align="right"
              title={`Actions on ${detail.name}`}
              triggerLabel={`Actions on ${detail.name}`}
              triggerClassName={`btn ${CARD_MENU_CLASS}`}
              triggerTabIndex={-1}
            />
          </span>
        )}
      </span>
    </div>
  );
}
