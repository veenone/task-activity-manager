import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, MouseEvent } from "react";
import type { RowPlace } from "@agile-suite/core";
import type { Issue, SprintDetail } from "../api";
import { UNASSIGNED_SPRINT_STATE } from "../api";
import { drawnIssues, rowIdOf, visibleRows } from "../lib/sprintRows";
import type { TreeRow } from "../lib/sprintRows";
import { sprintNotes } from "../lib/sprintProgress";
import { keyColumnWidth } from "../lib/keyColumn";
import { typeChipLabel } from "../lib/typeChip";
import { typeColumnWidth } from "../lib/typeColumn";
import { MOVED_FLASH_MS } from "../lib/flash";
import { drawnParents, familyPlace, subtaskCounts } from "../lib/issueFamilies";
import { SprintIssueRow } from "./SprintIssueRow";
import { SprintRow } from "./SprintRow";
import { CARD_MENU_CLASS } from "./CardMoveMenu";

interface Props {
  collapsedIssues?: Set<string>;
  onCollapsedIssuesChange?: (updater: (prev: Set<string>) => Set<string>) => void;
  details: SprintDetail[];
  // drawn is how many cards each sprint held before the view filtered it,
  // by row id. Only the "more cards are in this sprint than the view draws"
  // note reads it: that note is about the read stopping at its card budget,
  // so counting the rows a filter removed into it would blame the cap for
  // the user's own choice. Absent, every detail is taken as unfiltered.
  drawn?: ReadonlyMap<string, number>;
  selectedKey: string;
  onSelect: (key: string) => void;
  checked: ReadonlySet<string>;
  // check toggles one card, extend runs from the anchor to this one, and
  // clearTo drops the multi-selection and leaves this card as the anchor.
  onCheck: (key: string) => void;
  onExtend: (key: string, scope: string) => void;
  onClearTo: (key: string) => void;
  // movedRowId is a sprint the view has just written: it scrolls into view
  // and flashes once, the same two seconds a reparented row flashes for in
  // the Epics tree.
  movedRowId: string;
  // busyRowId is the sprint whose own write is in flight, whose menu is
  // closed for the duration.
  busyRowId: string;
  // waiting names, by sprint id, what Commit will do to a sprint.
  waiting?: ReadonlyMap<number, string>;
  denied?: string;
  onStart: (detail: SprintDetail) => void;
  onComplete: (detail: SprintDetail) => void;
  onEdit: (detail: SprintDetail) => void;
  onDelete: (detail: SprintDetail) => void;
}

// SprintList is the Sprints view's tree, and it is the Epics tree's shape:
// one roving tab stop, arrows to walk it, a caret per branch, and the same
// folder classes. Two things differ, both because this tree has a
// multi-selection and that one does not: Space checks a card here, where the
// Epics tree binds Space and Enter both to select, and a checked card wears
// a real checkbox rather than a tint, since the tint that would have said
// "checked" is already what says "selected" and amber is already what says
// "waiting for Commit".
export function SprintList({
  details, drawn, selectedKey, onSelect, checked, onCheck, onExtend, onClearTo,
  movedRowId, busyRowId, waiting, denied, onStart, onComplete, onEdit, onDelete,
  collapsedIssues, onCollapsedIssuesChange,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const seenRef = useRef<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [flashId, setFlashId] = useState("");
  const [focusId, setFocusId] = useState("");
  const [localCollapsed, setLocalCollapsed] = useState(new Set<string>());
  const collapsed = collapsedIssues ?? localCollapsed;
  const setCollapsed = onCollapsedIssuesChange ?? setLocalCollapsed;
  const allIssues = details.flatMap((d) => d.issues);
  const counts = subtaskCounts(allIssues);
  function toggleChildren(key: string) {
    if (!collapsed.has(key)) {
      for (const child of allIssues.filter((i) => i.type === "subtask" && i.parentKey === key)) {
        if (child.key === selectedKey) onSelect(key);
        if (checked.has(child.key)) onCheck(child.key);
      }
    }
    setCollapsed((prev) => { const next = new Set(prev); if (!next.delete(key)) next.add(key); return next; });
    setFocusId(key);
  }

  // Only the active sprint opens by itself. A board carries every sprint it
  // has ever run, so opening what has not been seen before, the way the
  // Epics tree opens a new epic, would open the whole of last quarter on the
  // first render. A sprint the user has collapsed stays collapsed, which is
  // what seenRef is for.
  useEffect(() => {
    const toOpen = details
      .filter((d) => d.state === "active" && !seenRef.current.has(rowIdOf(d)))
      .map((d) => rowIdOf(d));
    if (toOpen.length === 0) return;
    for (const id of toOpen) seenRef.current.add(id);
    setExpanded((prev) => {
      const next = new Set(prev);
      for (const id of toOpen) next.add(id);
      return next;
    });
  }, [details]);

  // A sprint the view has just written flashes, which is the one report a
  // create gets on this screen besides its announcement.
  useEffect(() => {
    if (!movedRowId) return;
    setFlashId(movedRowId);
    const t = setTimeout(() => setFlashId(""), MOVED_FLASH_MS);
    return () => clearTimeout(t);
  }, [movedRowId]);

  // The scroll is an effect of its own because a created sprint is named
  // before this tree has it: the write invalidates the board's sprints and
  // the row arrives with that refetch, a round trip after the id does, so
  // a scroll that ran only on the id would look for a row that is not there
  // yet and quietly do nothing. Watching the details as well means the row
  // is scrolled to when it turns up. A row already in view is not moved,
  // so the repeat a refetch causes costs nothing.
  useEffect(() => {
    if (!movedRowId) return;
    rootRef.current
      ?.querySelector<HTMLElement>(`[data-tree-key="${movedRowId}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [movedRowId, details]);

  const rows = visibleRows(details, expanded, collapsed);
  const indexOf = new Map(rows.map((r, i) => [r.id, i] as const));
  // One key width for the whole tree, for the reason lib/keyColumn gives:
  // every row is its own grid container, so a per-row track would size each
  // row to its own key and the columns would stop lining up.
  const keyWidth = keyColumnWidth(details.flatMap((d) => d.issues.map((i) => i.key)));
  // The cards carry no subtaskLabel, so the chip shows TAM's own word here
  // and the measurer is handed the same one.
  const typeWidth = typeColumnWidth(details.flatMap((d) => d.issues.map((i) => typeChipLabel(i.type))));

  // Exactly one row keeps tabIndex 0. It follows the selection, and falls
  // back to the first row whenever a collapse or a refetch takes away
  // whichever row was holding it.
  useEffect(() => {
    setFocusId((prev) => {
      if (indexOf.has(prev)) return prev;
      if (indexOf.has(selectedKey)) return selectedKey;
      return rows[0]?.id ?? "";
    });
  }, [details, expanded, collapsed, selectedKey]);

  function toggle(id: string, focus?: boolean) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
    if (focus) setFocusId(id);
  }

  function moveFocus(index: number, shift: boolean) {
    const target = rows[index];
    if (!target) return;
    setFocusId(target.id);
    rootRef.current?.querySelector<HTMLElement>(`[data-tree-index="${index}"]`)?.focus();
    // A shift gesture from the keyboard checks the run it walks, the same
    // one a shift click draws, and stops at a sprint header rather than
    // pretending a header is part of the run.
    if (shift && target.kind === "issue") onExtend(target.id, target.scope);
  }

  // openMenu is the keyboard's way into a sprint's actions: the menu key and
  // Shift with F10 open the menu the mouse opens. The trigger belongs to the
  // Menu primitive, so its class is the only handle there is.
  function openMenu(id: string) {
    rootRef.current
      ?.querySelector<HTMLElement>(`[data-tree-key="${id}"] .${CARD_MENU_CLASS}`)
      ?.click();
  }

  function onKeyDown(e: KeyboardEvent, row: TreeRow) {
    const index = indexOf.get(row.id) ?? 0;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveFocus(Math.min(rows.length - 1, index + 1), e.shiftKey);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveFocus(Math.max(0, index - 1), e.shiftKey);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (row.kind === "sprint") setExpanded((prev) => new Set(prev).add(row.id));
      else if (counts.has(row.id) && collapsed.has(row.id)) toggleChildren(row.id);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (row.kind === "sprint") {
        setExpanded((prev) => {
          const next = new Set(prev);
          next.delete(row.id);
          return next;
        });
      } else {
        if (counts.has(row.id) && !collapsed.has(row.id)) toggleChildren(row.id);
        else moveFocus(indexOf.get(row.parentKey ?? row.scope) ?? index, false);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (row.kind === "sprint") toggle(row.id, true);
      else {
        onClearTo(row.id);
        onSelect(row.id);
        setFocusId(row.id);
      }
    } else if (e.key === " ") {
      // The deliberate divergence from the Epics tree, which binds Space and
      // Enter both to select. A tree with a multi-selection needs a key for
      // checking, Space is that key everywhere else in this app, and one key
      // cannot mean two things on one row.
      e.preventDefault();
      if (row.kind === "issue") onCheck(row.id);
    } else if (e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) {
      e.preventDefault();
      if (row.kind === "sprint") openMenu(row.id);
    }
  }

  // A click on a card is one of three gestures, the same three the board
  // reads: control checks it, shift runs from the anchor, and a plain click
  // is the one that is about a single card, so it opens the panel and leaves
  // that card as the anchor.
  function clickIssue(e: MouseEvent, row: TreeRow) {
    if (e.shiftKey) {
      onExtend(row.id, row.scope);
      setFocusId(row.id);
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      onCheck(row.id);
      setFocusId(row.id);
      return;
    }
    onClearTo(row.id);
    onSelect(row.id);
    setFocusId(row.id);
  }

  function issueRow(issue: Issue, scope: string, place: RowPlace) {
    const row: TreeRow = { id: issue.key, kind: "issue", scope, parentKey: place === "child" ? issue.parentKey : undefined };
    return (
      <SprintIssueRow
        key={issue.key}
        issue={issue}
        place={place}
        index={indexOf.get(issue.key)}
        selected={issue.key === selectedKey}
        checked={checked.has(issue.key)}
        focused={focusId === issue.key}
        subtasks={counts.get(issue.key) ?? 0}
        expanded={!collapsed.has(issue.key)}
        onToggleChildren={() => toggleChildren(issue.key)}
        onCheck={() => onCheck(issue.key)}
        onClick={(e) => clickIssue(e, row)}
        onKeyDown={(e) => onKeyDown(e, row)}
      />
    );
  }

  // body is an open sprint's cards, in board order, and one short line when
  // it has none. The caveats on its figures are in the notes under the tree.
  function body(detail: SprintDetail, id: string) {
    const parents = drawnParents(detail.issues);
    return (
      <div className="folder-children" role="group">
        {drawnIssues(detail, collapsed).map((issue) => issueRow(issue, id, familyPlace(issue, parents)))}
        {detail.total === 0 && <p className="muted small sprint-empty">{emptyLine(detail)}</p>}
      </div>
    );
  }

  const notes = sprintNotes(details, drawn);

  return (
    <>
    <div
      className="folder-tree sprint-tree"
      aria-label="Sprints"
      role="tree"
      tabIndex={-1}
      ref={rootRef}
      style={{ "--sprint-key-w": keyWidth, "--type-col-w": typeWidth } as CSSProperties}
    >
      {details.map((detail) => {
        const id = rowIdOf(detail);
        const open = expanded.has(id);
        return (
          <div className="folder-node" key={id}>
            <SprintRow
              detail={detail}
              rowId={id}
              index={indexOf.get(id)}
              open={open}
              focused={focusId === id}
              flashed={flashId === id}
              busy={busyRowId === id}
              waiting={waiting?.get(detail.id)}
              denied={denied}
              onToggle={() => toggle(id, true)}
              onKeyDown={(e) => onKeyDown(e, { id, kind: "sprint", scope: id })}
              actions={{
                onStart: () => onStart(detail),
                onComplete: () => onComplete(detail),
                onEdit: () => onEdit(detail),
                onDelete: () => onDelete(detail),
              }}
            />
            {open && body(detail, id)}
          </div>
        );
      })}
    </div>
    {notes.length > 0 && (
      <ul className="sprint-notes muted small" aria-label="Notes on these figures">
        {notes.map((note) => <li key={note}>{note}</li>)}
      </ul>
    )}
    </>
  );
}

// emptyLine is what an open sprint with no cards says, in one short line.
function emptyLine(detail: SprintDetail): string {
  if (detail.notSynced > 0) return "Nothing here has been synced yet.";
  if (detail.state === UNASSIGNED_SPRINT_STATE) return "Every card on this board is in a sprint.";
  if (detail.membershipCached) return "Nothing is in this sprint.";
  return "This sprint's cards have not been read yet. A later sync fills them in.";
}
