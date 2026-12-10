import { ISSUE_TYPES } from "../api";
import type { DraftType, IssueType, ProjectType } from "../api";

// CREATABLE are the types this app can draft on its own. A sub-task is not
// among them: it cannot exist without a parent, so it is only drafted from an
// issue, through lockType with that issue as the parent.
const CREATABLE: IssueType[] = ["task", "epic", "story", "bug", "requirement"];

// TypeOption is one entry in the Type select: the value a draft carries and
// the name the reader sees, which is the project's own word for the type.
export interface TypeOption {
  value: DraftType;
  label: string;
}

// offeredTypes is what the Type select lists: the project's own types when a
// sync has recorded them, minus the sub-task levels, since a sub-task is
// drafted from the issue it belongs to and never chosen here. A type TAM
// maps onto one of its own carries that logical type, so the grid chip, the
// filter bar and the epic tree go on working; a type TAM has no concept of
// carries the project's own name, which the Jira backend accepts because
// the project's type list has it.
export function offeredTypes(types: ProjectType[] | undefined): TypeOption[] {
  const own = (types ?? []).filter((t) => !t.subtask);
  if (own.length === 0) {
    return ISSUE_TYPES.filter((t) => CREATABLE.includes(t.id)).map((t) => ({ value: t.id, label: t.label }));
  }
  return own.map((t) => ({ value: t.logical || t.name, label: t.name }));
}
