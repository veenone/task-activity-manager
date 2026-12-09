// Helpers for the list-valued fields a review session edits as text.

// splitLabels reads labels typed as text. Jira labels hold no spaces, so
// commas and whitespace both separate them.
export function splitLabels(text: string): string[] {
  return unique(text.split(/[\s,]+/));
}

// splitVersions reads fix versions typed as text. A version name can hold
// spaces ("Release 1"), so only commas separate them.
export function splitVersions(text: string): string[] {
  return unique(text.split(","));
}

// splitKeys reads test keys pasted as text, one per line or separated by
// commas or spaces.
export function splitKeys(text: string): string[] {
  return unique(text.split(/[\s,;]+/).map((k) => k.toUpperCase()));
}

function unique(parts: string[]): string[] {
  const out: string[] = [];
  for (const p of parts.map((s) => s.trim())) {
    if (p && !out.includes(p)) out.push(p);
  }
  return out;
}

// stateTone maps a session state to the shared status badge tone.
export function stateTone(state: string): "draft" | "active" | "closed" {
  return state === "running" ? "active" : state === "closed" ? "closed" : "draft";
}

export const STATE_LABEL: Record<string, string> = {
  draft: "Draft",
  running: "Running",
  closed: "Closed",
};

export const DECISION_LABEL: Record<string, string> = {
  "": "Undecided",
  approve: "Approved",
  rework: "Needs rework",
  defer: "Deferred",
};

// decisionClass is the run badge a decision is shown with.
export function decisionClass(decision: string): string {
  return decision === "approve"
    ? "run-badge run-pass"
    : decision === "rework"
      ? "run-badge run-fail"
      : "run-badge";
}
