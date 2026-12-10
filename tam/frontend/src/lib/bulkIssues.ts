// The text format of Bulk add and of presets: one issue per line, a line
// indented under another is its sub-task, and [type] before the summary sets
// that line's type. Blank lines are skipped. A leading "-" or "*" is
// ignored so a pasted list works. Indentation is a tab or two spaces per
// level, and sub-tasks go one level deep, the depth Jira allows.

export interface BulkItem {
  type: string;
  summary: string;
  // Index of the item this is a sub-task of, -1 for a top-level issue.
  parent: number;
  // The line it came from, counted from 1, for messages.
  line: number;
}

export interface BulkError {
  line: number;
  message: string;
}

export interface BulkParse {
  items: BulkItem[];
  errors: BulkError[];
  issues: number;
  subtasks: number;
}

export interface BulkOptions {
  types: { value: string; label: string }[];
  // The type of a line with no prefix.
  defaultType: string;
  // What {sprint} becomes; "" means no sprint is chosen.
  sprintName: string;
}

export const SUBTASK = "subtask";
// Jira refuses a summary over 255 characters.
export const SUMMARY_MAX = 255;
const SPRINT_TOKEN = "{sprint}";

function indentLevel(lead: string): number {
  const width = [...lead].reduce((n, c) => n + (c === "\t" ? 2 : 1), 0);
  return Math.ceil(width / 2);
}

export function parseBulk(text: string, o: BulkOptions): BulkParse {
  const items: BulkItem[] = [];
  const errors: BulkError[] = [];
  // The item sub-tasks currently attach to: -1 before any line, -2 after a
  // top-level line that was refused, whose sub-tasks stay silent.
  let top = -1;
  let topIsEpic = false;
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = i + 1;
    if (raw.trim() === "") return;
    const fail = (message: string) => errors.push({ line, message });
    if (raw.includes(SPRINT_TOKEN) && !o.sprintName) {
      fail(`${SPRINT_TOKEN} needs a sprint; choose one`);
      if (indentLevel(/^\s*/.exec(raw)![0]) === 0) top = -2;
      return;
    }
    const expanded = raw.split(SPRINT_TOKEN).join(o.sprintName);
    const lead = /^\s*/.exec(expanded)![0];
    let rest = expanded.slice(lead.length).replace(/^[-*]\s+/, "");
    const depth = indentLevel(lead);
    const prefix = /^\[([^\]]*)\]\s*/.exec(rest);
    const typeName = prefix ? prefix[1].trim() : "";
    if (prefix) rest = rest.slice(prefix[0].length);
    const summary = rest.trim();

    if (depth > 1) return fail("sub-tasks cannot have sub-tasks");
    if (depth === 1) {
      if (top === -2) return;
      if (top === -1) return fail("a sub-task needs an issue above it");
      if (prefix) return fail("a sub-task has no type of its own");
      if (topIsEpic) return fail("an epic cannot have sub-tasks");
      if (summary === "") return fail("needs a summary");
      if (summary.length > SUMMARY_MAX) return fail(`a summary holds at most ${SUMMARY_MAX} characters`);
      items.push({ type: SUBTASK, summary, parent: top, line });
      return;
    }
    top = -2;
    let type = o.defaultType;
    if (prefix) {
      const want = typeName.toLowerCase();
      const hit = o.types.find((t) => t.value.toLowerCase() === want || t.label.toLowerCase() === want);
      if (!hit) return fail(`unknown type "${typeName}"`);
      type = hit.value;
    }
    if (summary === "") return fail("needs a summary");
    if (summary.length > SUMMARY_MAX) return fail(`a summary holds at most ${SUMMARY_MAX} characters`);
    items.push({ type, summary, parent: -1, line });
    top = items.length - 1;
    topIsEpic = type === "epic";
  });
  const subtasks = items.filter((it) => it.parent >= 0).length;
  return { items, errors, issues: items.length - subtasks, subtasks };
}
