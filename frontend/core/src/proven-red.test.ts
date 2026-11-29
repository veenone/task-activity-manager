// Tests scripts/proven-red.sh on dependency bumps (#626), against a scratch repo.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const script = path.resolve(__dirname, "../../../scripts/proven-red.sh");
const dirs: string[] = [];

// A repo with one base commit and one head commit that writes the given files.
function scratch(changes: Record<string, string>) {
  const dir = mkdtempSync(path.join(tmpdir(), "proven-red-"));
  dirs.push(dir);
  const git = (...a: string[]) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], {
      cwd: dir,
      encoding: "utf8",
    }).trim();
  git("init", "-q");
  writeFileSync(path.join(dir, "go.mod"), "module m\n\ngo 1.26.0\n");
  writeFileSync(path.join(dir, "main.go"), "package main\n\nfunc main() {}\n");
  git("add", ".");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD");
  for (const [f, body] of Object.entries(changes)) writeFileSync(path.join(dir, f), body);
  git("add", ".");
  git("commit", "-qm", "head");
  return { dir, base, head: git("rev-parse", "HEAD") };
}

function provenRed(changes: Record<string, string>, title: string) {
  const { dir, base, head } = scratch(changes);
  return spawnSync("sh", [script, base, head, "--title", title], { cwd: dir, encoding: "utf8" });
}

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("proven-red.sh", () => {
  it("skips a change that touches only dependency manifests", () => {
    const run = provenRed(
      {
        "go.mod": "module m\n\ngo 1.26.0\n\nrequire golang.org/x/time v0.16.0\n",
        "go.sum": "golang.org/x/time v0.16.0 h1:x=\n",
        "package.json": "{}\n",
        "package-lock.json": "{}\n",
      },
      "deps: bump golang.org/x/time",
    );
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("no source file changed");
  });

  it("skips a bump that also regenerates the third-party notices (#628)", () => {
    const run = provenRed(
      {
        "go.mod": "module m\n\ngo 1.26.0\n\nrequire golang.org/x/time v0.16.0\n",
        "third-party.json": "{}\n",
      },
      "deps: bump golang.org/x/time",
    );
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("no source file changed");
  });

  it("still fails a source change with no test, even titled as a bump", () => {
    const run = provenRed(
      { "main.go": "package main\n\nfunc main() { println(1) }\n" },
      "deps: bump golang.org/x/time",
    );
    expect(run.status).toBe(1);
    expect(run.stdout).toContain("no changed test");
  });
});
