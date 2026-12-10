// EXTRA_PROJECTS_NOT_KEYS is what the form says about an entry that cannot be
// a Jira project key. The backend refuses the same shape, so nothing that could
// change a JQL search is ever stored (#699).
export const EXTRA_PROJECTS_NOT_KEYS =
  "Project keys are letters, digits and underscores, starting with a letter, separated by commas.";

const KEY = /^[A-Za-z][A-Za-z0-9_]*$/;

// parseExtraProjects reads the comma-separated field: trimmed, upper-cased,
// blanks and repeats dropped. The keys it cannot accept come back in bad.
export function parseExtraProjects(text: string): { keys: string[]; bad: string[] } {
  const keys: string[] = [];
  const bad: string[] = [];
  for (const raw of text.split(",")) {
    const v = raw.trim();
    if (v === "") continue;
    if (!KEY.test(v)) bad.push(v);
    else if (!keys.includes(v.toUpperCase())) keys.push(v.toUpperCase());
  }
  return { keys, bad };
}

// inProject keeps the rows of one project, or all of them when none is picked.
export function inProject<T extends { project: string }>(rows: T[], project: string): T[] {
  return project === "" ? rows : rows.filter((r) => r.project === project);
}
