import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { call } from "@agile-suite/core";
import {
  AddLink,
  ListWorklogs,
  LogWork,
  DiscardAllPendingChanges,
  DiscardPendingChange,
  EditIssue,
  ENTITY_SPRINT_CREATE,
  GetCreateFields,
  GetEditableFields,
  GetLinkTypes,
  ListActivity,
  ListPendingChanges,
  ListUnpushableEdits,
} from "../api";
import { ENTITY_BOARD_CREATE, ENTITY_SPRINT_COMPLETE, ENTITY_SPRINT_DELETE, ENTITY_SPRINT_START, SPRINT_ENTITIES, VERSION_ENTITIES, COMPONENT_ENTITIES, isMoveEntity } from "../api";
import { ENTITY_ATTACHMENT, ENTITY_WORKLOG, ENTITY_WORKLOG_CHANGE } from "../api";
import type { AttachmentDraft, DraftBoard, DraftSprint, IssueDraft, LinkDraft, PendingChange, Worklog } from "../api";
import { keys } from "./keys";
import { invalidateWrites } from "./invalidate";
import { invalidateSprintWrites } from "./sprints";

const ACTIVITY_LIMIT = 200;

export function usePendingChanges(profileId: string) {
  return useQuery({
    queryKey: keys.pending(profileId),
    queryFn: () => call(() => ListPendingChanges(profileId)),
    enabled: !!profileId,
  });
}

export function useActivity(profileId: string, key: string) {
  return useQuery({
    queryKey: keys.activity(profileId, key),
    queryFn: () => call(() => ListActivity(profileId, key, ACTIVITY_LIMIT)),
    enabled: !!profileId && !!key,
    retry: false,
  });
}

// CREATE_FIELDS_FRESH_FOR is how long a type's required-field list is served
// without asking Jira again. The list only changes when someone edits the
// project's screens, and the create dialog gates its submit button on this
// query, so refetching it on every open and every type toggle made the dialog
// wait on a round trip whose answer had not changed.
const CREATE_FIELDS_FRESH_FOR = 10 * 60 * 1000;

export function useCreateFields(profileId: string, type: string, project = "") {
  return useQuery({
    queryKey: keys.createFields(profileId, type, project),
    queryFn: () => call(() => GetCreateFields(profileId, type, project)),
    enabled: !!profileId && !!type,
    staleTime: CREATE_FIELDS_FRESH_FOR,
    retry: false,
  });
}

// useEditableFields is what Jira says an issue of this type may be edited
// with. It is keyed by the type, not by the issue, because that is what Jira
// decides an edit screen by, and held as fresh as the create fields for the
// same reason: the answer only changes when someone edits the project's
// screens, and the panel would otherwise wait on a round trip per issue.
export function useEditableFields(profileId: string, type: string, key: string) {
  return useQuery({
    queryKey: keys.editableFields(profileId, type),
    queryFn: () => call(() => GetEditableFields(profileId, key)),
    enabled: !!profileId && !!type && !!key,
    staleTime: CREATE_FIELDS_FRESH_FOR,
    retry: false,
  });
}

// useUnpushableEdits is the journal rows Jira's screens say a Commit would
// refuse. The rows are kept; this only names them.
export function useUnpushableEdits(profileId: string) {
  return useQuery({
    queryKey: keys.unpushableEdits(profileId),
    queryFn: () => call(() => ListUnpushableEdits(profileId)),
    enabled: !!profileId,
    retry: false,
  });
}

export function useEditIssue(profileId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, field, value }: { key: string; field: string; value: string }) =>
      call(() => EditIssue(profileId, key, field, value)),
    onSuccess: (_, v) => invalidateWrites(qc, profileId, v.key),
  });
}

export function useDiscardChange(profileId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (change: PendingChange) => call(() => DiscardPendingChange(profileId, change.id)),
    onSuccess: (_, change) => {
      invalidateWrites(qc, profileId, change.entityKey);
      // Discarding a draft sprint removes it from every picker and puts the
      // cards moved into it back, and discarding a sprint edit puts the old
      // name and dates back, so the sprint lists refresh too.
      if (SPRINT_ENTITIES.includes(change.entityType)) invalidateSprintWrites(qc, profileId);
    },
  });
}

export function useDiscardAll(profileId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => call(() => DiscardAllPendingChanges(profileId)),
    onSuccess: () => {
      invalidateWrites(qc, profileId);
      // A discarded draft sprint among the rows removes it from every
      // picker, so Discard all refreshes the sprint lists too.
      invalidateSprintWrites(qc, profileId);
    },
  });
}

export function useLinkTypes(profileId: string) {
  return useQuery({
    queryKey: keys.linkTypes(profileId),
    queryFn: () => call(() => GetLinkTypes(profileId)),
    enabled: !!profileId,
    staleTime: 10 * 60 * 1000,
  });
}

export function useAddLink(profileId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, link }: { key: string; link: LinkDraft }) => call(() => AddLink(profileId, key, link)),
    onSuccess: (_, v) => invalidateWrites(qc, profileId, v.key),
  });
}

// useWorklogs is one issue's worklog, Jira's entries and the pending ones
// together. open is what makes it fetch on expand: the section is closed by
// default and a closed one has no reason to cost a round trip.
export function useWorklogs(profileId: string, key: string, open: boolean) {
  return useQuery({
    queryKey: keys.worklogs(profileId, key),
    queryFn: () => call(() => ListWorklogs(profileId, key)),
    enabled: !!profileId && !!key && open,
    retry: false,
  });
}

export function useLogWork(profileId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, timeSpent, comment, started }: { key: string; timeSpent: string; comment: string; started: string }) =>
      call(() => LogWork(profileId, key, timeSpent, comment, started)),
    onSuccess: (_, v) => invalidateWrites(qc, profileId, v.key),
  });
}

// worklogTotal is the seconds the section adds up: Jira's own numbers for the
// entries it holds, plus TAM's reading of each pending one. A pending entry's
// seconds are worked out from Jira's default day and week, so an instance
// setting its own reads a pending "1d" a little high until Commit replaces it
// with Jira's number.
export function worklogTotal(logs: Worklog[]): number {
  return logs.reduce((sum, l) => sum + (l.seconds || 0), 0);
}

// useDiscardById discards a journal row known only by id and issue key,
// which is what the Links tab has for a pending link.
export function useDiscardById(profileId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: number; key: string }) => call(() => DiscardPendingChange(profileId, id)),
    onSuccess: (_, v) => invalidateWrites(qc, profileId, v.key),
  });
}

// A PendingGroup is one issue's rows, one sprint's, or one draft board's
// with its decoded DraftBoard. A draft group
// carries its decoded draft; a draft sprint group its decoded DraftSprint;
// a real sprint's group its edit or delete row in sprintChanges; an edit
// group carries one row per field; a link group one row per journaled link,
// and a worklog group one row per journalled entry;
// a move group the board rows, which are their own kind because they are
// pushed their own way and read as places rather than as field values.
//
// id is the group's own identity and key the entity key it shows. They
// differ because a sprint's key is its id and a draft board's is its
// negative id, so a draft sprint -1 and a draft board -1 share a key and
// must not share a group.
export interface PendingGroup {
  id: string;
  key: string;
  kind: "board" | "sprint" | "release" | "component" | "issue";
  draft: IssueDraft | null;
  createRow: PendingChange | null;
  sprint: DraftSprint | null;
  sprintRow: PendingChange | null;
  sprintChanges: PendingChange[];
  // releaseChanges are a release's rows, its create among them (#605).
  releaseChanges: PendingChange[];
  // componentChanges are a component's rows, the same way.
  componentChanges: PendingChange[];
  board: DraftBoard | null;
  boardRow: PendingChange | null;
  edits: PendingChange[];
  links: { row: PendingChange; link: LinkDraft }[];
  // was is the entry in Jira that a worklog change is a change to.
  worklogs: { row: PendingChange; log: Worklog; was?: Worklog }[];
  attachments: { row: PendingChange; file: AttachmentDraft }[];
  moves: PendingChange[];
}

// groupKind is the namespace a row's group lives in.
function groupKind(entityType: string): PendingGroup["kind"] {
  if (SPRINT_ENTITIES.includes(entityType)) return "sprint";
  if (entityType === ENTITY_BOARD_CREATE) return "board";
  if (VERSION_ENTITIES.includes(entityType)) return "release";
  if (COMPONENT_ENTITIES.includes(entityType)) return "component";
  return "issue";
}

// pendingGroupId is the id of the group a journal row folds into.
export function pendingGroupId(row: PendingChange): string {
  return `${groupKind(row.entityType)}:${row.entityKey}`;
}

// groupPending folds the journal (newest first) into one group per key and
// kind: draft boards first and draft sprints next, in the order Commit
// creates them, then the
// edits and deletes of real sprints, pushed right after, then drafts, then
// keys in the order they first appear.
export function groupPending(rows: PendingChange[]): PendingGroup[] {
  const byKey = new Map<string, PendingGroup>();
  for (const row of rows) {
    const kind = groupKind(row.entityType);
    const id = pendingGroupId(row);
    let g = byKey.get(id);
    if (!g) {
      g = { id, key: row.entityKey, kind, draft: null, createRow: null, sprint: null, sprintRow: null, sprintChanges: [], releaseChanges: [], componentChanges: [], board: null, boardRow: null, edits: [], links: [], worklogs: [], attachments: [], moves: [] };
      byKey.set(id, g);
    }
    if (row.entityType === "issue_create") {
      g.createRow = row;
      try {
        g.draft = JSON.parse(row.afterVal) as IssueDraft;
      } catch {
        g.draft = null;
      }
    } else if (row.entityType === ENTITY_SPRINT_CREATE) {
      g.sprintRow = row;
      try {
        g.sprint = JSON.parse(row.afterVal) as DraftSprint;
      } catch {
        g.sprint = null;
      }
    } else if (row.entityType === ENTITY_BOARD_CREATE) {
      g.boardRow = row;
      try {
        g.board = JSON.parse(row.afterVal) as DraftBoard;
      } catch {
        g.board = null;
      }
    } else if (VERSION_ENTITIES.includes(row.entityType)) {
      g.releaseChanges.push(row);
    } else if (COMPONENT_ENTITIES.includes(row.entityType)) {
      g.componentChanges.push(row);
    } else if (SPRINT_ENTITIES.includes(row.entityType)) {
      g.sprintChanges.push(row);
    } else if (isMoveEntity(row.entityType)) {
      g.moves.push(row);
    } else if (row.entityType === "link") {
      try {
        g.links.push({ row, link: JSON.parse(row.afterVal) as LinkDraft });
      } catch {
        g.edits.push(row);
      }
    } else if (row.entityType === ENTITY_WORKLOG || row.entityType === ENTITY_WORKLOG_CHANGE) {
      try {
        const was = row.entityType === ENTITY_WORKLOG_CHANGE ? (JSON.parse(row.beforeVal) as Worklog) : undefined;
        const log = row.afterVal ? (JSON.parse(row.afterVal) as Worklog) : { ...(was as Worklog), deleted: true };
        g.worklogs.push({ row, log, was });
      } catch {
        g.edits.push(row);
      }
    } else if (row.entityType === ENTITY_ATTACHMENT) {
      try {
        g.attachments.push({ row, file: JSON.parse(row.afterVal) as AttachmentDraft });
      } catch {
        g.edits.push(row);
      }
    } else {
      g.edits.push(row);
    }
  }
  const groups = [...byKey.values()];
  return [
    ...groups.filter((g) => g.kind === "board"),
    ...groups.filter((g) => g.kind === "sprint" && g.sprintRow),
    ...groups.filter((g) => g.kind === "sprint" && !g.sprintRow),
    ...groups.filter((g) => g.kind === "release"),
    ...groups.filter((g) => g.kind === "component"),
    ...groups.filter((g) => g.kind === "issue" && g.createRow),
    ...groups.filter((g) => g.kind === "issue" && !g.createRow),
  ];
}

// WAITING_LABELS is the chip a sprint wears while a start, a completion or a
// delete of it waits for Commit.
const WAITING_LABELS: Record<string, string> = {
  [ENTITY_SPRINT_START]: "Starting on Commit",
  [ENTITY_SPRINT_COMPLETE]: "Completing on Commit",
  [ENTITY_SPRINT_DELETE]: "Deleting on Commit",
};

// sprintWaiting maps each sprint id to the chip it wears, from the journal.
// A sprint has at most one of the three, since each refuses the others.
export function sprintWaiting(rows: PendingChange[]): Map<number, string> {
  const out = new Map<number, string>();
  for (const row of rows) {
    const label = WAITING_LABELS[row.entityType];
    if (label) out.set(Number(row.entityKey), label);
  }
  return out;
}
