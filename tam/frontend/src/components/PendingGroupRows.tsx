import type { ReactNode } from "react";
import { useConfirm } from "@agile-suite/core";
import { ENTITY_COMPONENT_CREATE, ENTITY_VERSION_CREATE, fieldLabel } from "../api";
import type { Component, PendingChange, Version } from "../api";
import { catalogNames } from "../lib/catalog";
import type { PendingGroup } from "../queries/pending";
import { moveWords } from "../lib/moveValue";
import { worklogEntryLine } from "./WorkLogSection";
import { attachmentLine } from "./AttachmentsSection";
import { boardDraftLine, draftLine, sprintChangeLine, sprintChangeName, sprintChangeNote, sprintDraftLine } from "./pendingWords";
import { releaseChangeLine, releaseChangeName, releaseChangeNote } from "./releaseWords";
import { componentChangeLine, componentChangeName, componentChangeNote } from "./componentWords";

interface Props {
  group: PendingGroup;
  project: string;
  heldReasons: string[];
  unpushableIds: Set<number>;
  busy: boolean;
  onDiscard: (row: PendingChange) => void;
  // The cached releases and components, to name the ids a field edit holds.
  catalog?: Catalog;
}

interface Catalog {
  versions: Version[];
  components: Component[];
}

// A Line is one row of the table: what changed, from what, to what, the
// notes that qualify it, and the Discard that throws it away.
interface Line {
  row: PendingChange;
  field: string;
  before: string;
  after: ReactNode;
  notes?: ReactNode[];
  discardLabel: string;
  // lost names what a discard throws away when it is a whole draft rather
  // than one field, so the row asks first (#535). Undefined discards at once.
  lost?: string;
}

const note = (text: string, className = "muted small") => <p key={text} className={className}>{text}</p>;

// PendingGroupRows is one issue, sprint or board in the Pending changes
// table: a row group labelled with its name, whose first cell spans every
// row and carries the name and its chips. The columns are XTM's: Field,
// Before struck through, After marked, and the row's Discard.
export function PendingGroupRows({ group: g, project, heldReasons, unpushableIds, busy, onDiscard, catalog }: Props) {
  const { name, chips, lines } = describe(g, project, heldReasons, unpushableIds, catalog);
  const { confirm } = useConfirm();
  async function discard(l: Line) {
    if (l.lost) {
      const ok = await confirm({ title: `Discard ${name}?`, message: `${l.lost} exists only here, so this cannot be undone.`, confirmLabel: "Discard", danger: true });
      if (!ok) return;
    }
    onDiscard(l.row);
  }
  return (
    <tbody aria-label={name}>
      {lines.map((l, i) => (
        <tr key={l.row.id}>
          {i === 0 && (
            <th scope="rowgroup" rowSpan={lines.length} className="pending-issue">
              <span className="b">{name}</span>
              {chips}
            </th>
          )}
          <td>{l.field}</td>
          <td className="pending-before">{l.before}</td>
          <td>
            <span className="pending-after">{l.after}</span>
            {l.notes}
          </td>
          <td className="pending-row-actions">
            <button type="button" className="btn" disabled={busy} aria-label={l.discardLabel} onClick={() => void discard(l)}>
              Discard
            </button>
          </td>
        </tr>
      ))}
    </tbody>
  );
}

// editValue is a field edit's value as the table shows it: components and
// fix versions by name, everything else as journaled.
function editValue(field: string, value: string, catalog?: Catalog): string {
  if (catalog && field === "components") return catalogNames(catalog.components, value);
  if (catalog && field === "fixVersions") return catalogNames(catalog.versions, value);
  return value;
}

// describeRelease is one release's rows (#605): a draft wears the chip a
// draft sprint does, and each row reads as words with what Commit does.
function describeRelease(rows: PendingChange[], project: string) {
  const name = releaseChangeName(rows[0]);
  const draft = rows.some((r) => r.entityType === ENTITY_VERSION_CREATE);
  return {
    name,
    chips: draft ? <span className="chip chip-draft">Draft release</span> : null,
    lines: rows.map((row): Line => ({
      row, field: "Release", before: "", after: releaseChangeLine(row, project),
      notes: [note(releaseChangeNote(row))],
      discardLabel: row.entityType === ENTITY_VERSION_CREATE ? `Discard ${name}` : `Discard the change to ${name}`,
      lost: row.entityType === ENTITY_VERSION_CREATE ? "This draft release" : undefined,
    })),
  };
}

// describeComponent is describeRelease for a component's rows.
function describeComponent(rows: PendingChange[], project: string) {
  const name = componentChangeName(rows[0]);
  const draft = rows.some((r) => r.entityType === ENTITY_COMPONENT_CREATE);
  return {
    name,
    chips: draft ? <span className="chip chip-draft">Draft component</span> : null,
    lines: rows.map((row): Line => ({
      row, field: "Component", before: "", after: componentChangeLine(row, project),
      notes: [note(componentChangeNote(row))],
      discardLabel: row.entityType === ENTITY_COMPONENT_CREATE ? `Discard ${name}` : `Discard the change to ${name}`,
      lost: row.entityType === ENTITY_COMPONENT_CREATE ? "This draft component" : undefined,
    })),
  };
}

function describe(g: PendingGroup, project: string, heldReasons: string[], unpushableIds: Set<number>, catalog?: Catalog) {
  const sprintLines = (rows: PendingChange[], name: string): Line[] =>
    rows.map((row) => ({
      row, field: "Sprint", before: "", after: sprintChangeLine(row),
      notes: [note(sprintChangeNote(row))], discardLabel: `Discard the change to ${name}`,
    }));

  if (g.boardRow) {
    const name = g.board?.name ?? "Draft board";
    return {
      name,
      chips: <span className="chip chip-draft">Draft board</span>,
      lines: [{
        row: g.boardRow, field: "New board", before: "", after: boardDraftLine(g.board),
        notes: [note("Commit creates its filter and the board in Jira before anything else.")], discardLabel: `Discard ${name}`, lost: "This draft board",
      }],
    };
  }
  if (g.sprintRow) {
    const name = g.sprint?.name ?? "Draft sprint";
    return {
      name,
      chips: <span className="chip chip-draft">Draft sprint</span>,
      lines: [{
        row: g.sprintRow, field: "New sprint", before: "", after: sprintDraftLine(g.sprint),
        notes: [note("Commit creates it in Jira first, then moves its cards into it. Discarding it puts those cards back.")],
        discardLabel: `Discard ${name}`, lost: "This draft sprint",
      }, ...sprintLines(g.sprintChanges, name)],
    };
  }
  if (g.sprintChanges.length > 0) {
    const name = sprintChangeName(g.sprintChanges[0]);
    return { name, chips: null, lines: sprintLines(g.sprintChanges, name) };
  }
  if (g.releaseChanges.length > 0) return describeRelease(g.releaseChanges, project);
  if (g.componentChanges.length > 0) return describeComponent(g.componentChanges, project);

  const held = heldReasons.map((r) => note(`${r.charAt(0).toUpperCase()}${r.slice(1)}.`, "small pending-held"));
  const chips = (
    <>
      {g.createRow && <span className="chip chip-draft">Draft</span>}
      {heldReasons.length > 0 && <span className="chip chip-held">Waiting</span>}
    </>
  );
  if (g.draft && g.createRow) {
    return {
      name: g.key,
      chips,
      lines: [{
        row: g.createRow, field: "New issue", before: "",
        after: <span className="b">{g.draft.summary}</span>,
        notes: [
          note(draftLine(g.draft, project)),
          note("Commit creates it in Jira and swaps the temporary key for the real one."),
          ...held,
        ],
        discardLabel: `Discard ${g.key}`, lost: `"${g.draft.summary}" and every field typed into it`,
      }],
    };
  }

  const lines: Line[] = [
    ...g.links.map(({ row, link }) => ({
      row, field: link.removeId ? "Remove link" : "Link", before: "", after: `${link.type} (${link.direction}) ${link.toKey} ${link.toSummary}`,
      discardLabel: link.removeId ? `Discard the removal of the link to ${link.toKey}` : `Discard link to ${link.toKey}`,
    })),
    ...g.worklogs.map(({ row, log, was }) => ({
      row, field: "Work log", before: was ? worklogEntryLine(was) : "", after: log.deleted ? "Delete the entry" : worklogEntryLine(log),
      discardLabel: was ? `Discard the change to the ${was.timeSpent} entry on ${g.key}` : `Discard the ${log.timeSpent} entry on ${g.key}`,
    })),
    ...g.attachments.map(({ row, file }) => ({
      row, field: "Attachment", before: "", after: attachmentLine(file.name, file.size),
      notes: [note(`Uploaded from ${file.path} on Commit, so the file has to stay there until then.`)],
      discardLabel: `Discard ${file.name} on ${g.key}`,
    })),
    ...g.moves.map((row) => {
      const { label, from, to } = moveWords(row.entityType, row.beforeVal, row.afterVal);
      return { row, field: label, before: from, after: to, discardLabel: `Discard the ${label.toLowerCase()} move on ${row.entityKey}` };
    }),
    ...g.edits.map((row) => ({
      row, field: fieldLabel(row.field), before: editValue(row.field, row.beforeVal, catalog) || "(none)", after: editValue(row.field, row.afterVal, catalog) || "(none)",
      notes: unpushableIds.has(row.id)
        ? [note(`Jira will not take ${fieldLabel(row.field)} on ${g.key}: the field is not on that issue's edit screen. The change is kept here until you discard it.`, "small pending-unpushable")]
        : undefined,
      discardLabel: `Discard ${row.field} on ${g.key}`,
    })),
  ];
  // What the issue waits for belongs on the issue, so it rides on its first row.
  if (held.length > 0 && lines.length > 0) lines[0] = { ...lines[0], notes: [...(lines[0].notes ?? []), ...held] };
  return { name: g.key, chips, lines };
}
