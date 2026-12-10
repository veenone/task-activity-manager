import { describe, expect, it } from "vitest";
import type { Issue, VersionSummary } from "../api";
import { releasesDocument } from "./releasesDocument";

const release = (over: Partial<VersionSummary>): VersionSummary =>
  ({ id: 1, name: "v1.2", startDate: "", releaseDate: "", released: false, archived: false, draft: false, done: 0, total: 0, ...over }) as VersionSummary;
const issue = (key: string, type: string, status = "To Do", summary = `${key} summary`): Issue =>
  ({ key, type, status, summary, statusCategory: status === "Done" ? "done" : "new" }) as Issue;

describe("releasesDocument", () => {
  it("has nothing to say for no releases", () => {
    expect(releasesDocument("PLAT releases", [])).toBeNull();
  });

  it("makes one section per release, in the order given, with its dates, status and progress", () => {
    const doc = releasesDocument("PLAT releases", [
      { release: release({ name: "v1.2", startDate: "2026-08-01", releaseDate: "2026-09-15", done: 4, total: 17 }), issues: [] },
      { release: release({ id: 2, name: "v1.1", released: true, releaseDate: "2026-08-18", done: 10, total: 10 }), issues: [] },
    ])!;
    expect(doc.title).toBe("PLAT releases");
    expect(doc.sections.map((s) => s.heading)).toEqual(["v1.2", "v1.1"]);
    expect(doc.sections[0].lines).toEqual([
      "Status: Unreleased",
      "Dates: 2026-08-01 to 2026-09-15",
      "Progress: 4 of 17 issues done",
      "No issue TAM holds is in this release.",
    ]);
    expect(doc.sections[1].lines.slice(0, 3)).toEqual(["Status: Released", "Dates: Release 2026-08-18", "Progress: 10 of 10 issues done"]);
  });

  it("groups a release's issues by type, the largest group first, and counts them", () => {
    const doc = releasesDocument("r", [
      {
        release: release({ done: 1, total: 4 }),
        issues: [issue("PLAT-9", "bug"), issue("PLAT-2", "story"), issue("PLAT-1", "story", "Done"), issue("PLAT-5", "")],
      },
    ])!;
    const [s] = doc.sections;
    expect(s.table.columns).toEqual(["Type", "Key", "Summary", "Status"]);
    expect(s.table.rows.map((r) => r.slice(0, 2))).toEqual([
      ["Story", "PLAT-1"],
      ["Story", "PLAT-2"],
      ["Bug", "PLAT-9"],
      ["No type", "PLAT-5"],
    ]);
    expect(s.table.rows[0]).toEqual(["Story", "PLAT-1", "PLAT-1 summary", "Done"]);
    expect(s.lines).toContain("By type: Story 2, Bug 1, No type 1");
  });

  it("says a draft or archived release is one", () => {
    const doc = releasesDocument("r", [
      { release: release({ name: "d", draft: true }), issues: [] },
      { release: release({ name: "a", archived: true, released: true }), issues: [] },
    ])!;
    expect(doc.sections.map((s) => s.lines[0])).toEqual(["Status: Draft", "Status: Archived"]);
  });
});
