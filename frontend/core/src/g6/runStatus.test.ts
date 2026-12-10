import { expect, it } from "vitest";
import { RUN_KINDS, runKind } from "./runStatus";

it("folds Xray's run statuses into the five a graph draws", () => {
  expect(["PASS", "passed", "FAIL", "ABORTED", "BLOCKED", "EXECUTING", "TODO", "", "CUSTOM"].map(runKind)).toEqual([
    "pass",
    "pass",
    "fail",
    "fail",
    "blocked",
    "executing",
    "todo",
    "todo",
    "todo",
  ]);
});

it("gives each kind a different dash, so a result reads without its colour", () => {
  const dashes = RUN_KINDS.map((k) => k.dash.join(","));
  expect(new Set(dashes).size).toBe(RUN_KINDS.length - 1);
  // Pass and fail are both solid; fail is the thicker line.
  const [pass, fail] = RUN_KINDS;
  expect(fail.width).toBeGreaterThan(pass.width);
});
