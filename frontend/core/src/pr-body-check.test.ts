// Tests scripts/pr-body-check.sh, the pr-acceptance CI job's body check (#621).
import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

const script = path.resolve(__dirname, "../../../scripts/pr-body-check.sh");

function check(env: Record<string, string>) {
  return spawnSync("sh", [script], {
    env: { ...process.env, ...env },
    encoding: "utf8",
  });
}

const dependabotBody = "Bumps golang.org/x/time from 0.15.0 to 0.16.0.";

describe("pr-body-check.sh", () => {
  it("lets a Dependabot PR through without an Acceptance section", () => {
    const run = check({
      PR_TITLE: "deps: bump golang.org/x/time",
      PR_BODY: dependabotBody,
      PR_AUTHOR: "dependabot[bot]",
    });
    expect(run.status).toBe(0);
  });

  it("still fails anyone else's PR that has no Acceptance section", () => {
    const run = check({
      PR_TITLE: "deps: bump golang.org/x/time",
      PR_BODY: dependabotBody,
      PR_AUTHOR: "veenone",
    });
    expect(run.status).toBe(1);
    expect(run.stdout).toContain("No acceptance lines");
  });

  it("still fails a feat PR with no Spec section from anyone else", () => {
    const run = check({
      PR_TITLE: "feat: x",
      PR_BODY: "## Acceptance\n\n- a line",
      PR_AUTHOR: "veenone",
    });
    expect(run.status).toBe(1);
    expect(run.stdout).toContain("No spec");
  });
});
