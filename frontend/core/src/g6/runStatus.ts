// How a graph draws an Xray run's status (#711): a colour token, a dash and a
// width per kind, so a result reads by dash pattern as well as by colour. Pure,
// so a view can count and label the kinds without loading G6.

export type RunKind = "pass" | "fail" | "blocked" | "executing" | "todo";
export type RunStyle = { kind: RunKind; label: string; colour: string; dash: number[]; width: number };

// In legend order. Pass and fail are both solid; fail is thicker.
export const RUN_KINDS: RunStyle[] = [
  { kind: "pass", label: "Pass", colour: "--ok-solid", dash: [], width: 1.5 },
  { kind: "fail", label: "Fail", colour: "--danger-solid", dash: [], width: 3 },
  { kind: "blocked", label: "Blocked", colour: "--warn-solid", dash: [2, 3], width: 1.5 },
  { kind: "executing", label: "Executing", colour: "--chart-carried", dash: [10, 4], width: 1.5 },
  { kind: "todo", label: "To do", colour: "--text-muted", dash: [4, 4], width: 1.5 },
];

// runKind folds a run status into its kind. Aborted counts as a fail, the way
// Xray rolls it up; a status this does not know, or none, is still to do.
export function runKind(status?: string): RunKind {
  switch ((status ?? "").trim().toUpperCase()) {
    case "PASS":
    case "PASSED":
      return "pass";
    case "FAIL":
    case "FAILED":
    case "ABORTED":
      return "fail";
    case "BLOCKED":
      return "blocked";
    case "EXECUTING":
      return "executing";
    default:
      return "todo";
  }
}

export const runStyle = (status?: string): RunStyle => {
  const kind = runKind(status);
  return RUN_KINDS.find((k) => k.kind === kind) ?? RUN_KINDS[RUN_KINDS.length - 1];
};
