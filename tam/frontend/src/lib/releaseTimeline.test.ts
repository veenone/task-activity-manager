import { describe, expect, it } from "vitest";
import type { Issue, VersionSummary } from "../api";
import { implemented, releaseState, timelineNodes } from "./releaseTimeline";

const TODAY = "2026-06-15";

const release = (id: number, over: Partial<VersionSummary> = {}): VersionSummary => ({
  id, project: "PLAT", name: `R${id}`, description: "", startDate: "", releaseDate: "",
  released: false, archived: false, draft: false, done: 0, total: 0, ...over,
});
const issue = (key: string, type: string, statusCategory: string): Issue =>
  ({ key, summary: key, type, status: statusCategory === "done" ? "Done" : "To Do", statusCategory, assignee: "", sprintId: "", sprintName: "" }) as Issue;

const byId = (nodes: ReturnType<typeof timelineNodes>, id: number) => {
  const n = nodes.find((x) => x.id === String(id));
  if (!n) throw new Error(`no node ${id}`);
  return n;
};

describe("the release timeline (#691)", () => {
  it("calls a past-due unreleased release overdue, and a released one released, whatever its date", () => {
    expect(releaseState(release(1, { releaseDate: "2026-06-14" }), TODAY)).toBe("overdue");
    expect(releaseState(release(1, { releaseDate: TODAY }), TODAY)).toBe("unreleased");
    expect(releaseState(release(1, { releaseDate: "2026-01-01", released: true }), TODAY)).toBe("released");
    expect(releaseState(release(1), TODAY)).toBe("unreleased");
    // An archived release is shelved, not late.
    expect(releaseState(release(1, { releaseDate: "2026-01-01", archived: true }), TODAY)).toBe("unreleased");
  });

  it("places releases left to right by date, a span as wide as its days", () => {
    const nodes = timelineNodes([
      release(1, { startDate: "2026-01-01", releaseDate: "2026-03-01", released: true }),
      release(2, { startDate: "2026-03-10", releaseDate: "2026-05-10" }),
    ], TODAY);
    const a = byId(nodes, 1);
    const b = byId(nodes, 2);
    expect(a.x!).toBeLessThan(b.x!);
    // 59 and 61 days at the same scale.
    expect(b.width! / a.width!).toBeCloseTo(61 / 59, 2);
    // Neither overlaps, so both share the first lane.
    expect(a.y).toBe(b.y);
  });

  it("gives a release with only a release date the narrowest box, ending on that date", () => {
    const nodes = timelineNodes([
      release(1, { startDate: "2026-01-01", releaseDate: "2026-06-01" }),
      release(2, { releaseDate: "2026-06-01" }),
      // A start after the release is read as no start.
      release(3, { startDate: "2026-07-01", releaseDate: "2026-06-01" }),
    ], TODAY);
    const a = byId(nodes, 1);
    const b = byId(nodes, 2);
    const c = byId(nodes, 3);
    expect(a.x! + a.width! / 2).toBeCloseTo(b.x! + b.width! / 2);
    expect(b.width).toBeLessThan(a.width!);
    expect(c.width).toBe(b.width);
  });

  it("moves overlapping releases to separate lanes, and undated ones to a lane after them all", () => {
    const nodes = timelineNodes([
      release(1, { startDate: "2026-01-01", releaseDate: "2026-04-01" }),
      release(2, { startDate: "2026-02-01", releaseDate: "2026-05-01" }),
      release(3, { startDate: "2026-02-01" }),
      release(4),
    ], TODAY);
    const lanes = [1, 2, 3, 4].map((id) => byId(nodes, id).y!);
    expect(lanes[0]).not.toBe(lanes[1]);
    expect(lanes[2]).toBe(lanes[3]);
    expect(lanes[2]).toBeGreaterThan(Math.max(lanes[0], lanes[1]));
    expect(byId(nodes, 3).x).not.toBe(byId(nodes, 4).x);
  });

  it("says each release's state in its label and outline as well as its colour", () => {
    const nodes = timelineNodes([
      release(1, { releaseDate: "2026-03-01", released: true }),
      release(2, { releaseDate: "2026-04-01" }),
      release(3, { releaseDate: "2026-09-01" }),
      release(-4, { releaseDate: "2026-10-01", draft: true }),
      release(5),
    ], TODAY);
    expect(byId(nodes, 1)).toMatchObject({ label: "R1", sub: "Released 2026-03-01", status: "done", dashed: false });
    expect(byId(nodes, 2)).toMatchObject({ sub: "Overdue, due 2026-04-01", lit: true, dashed: false });
    expect(byId(nodes, 3)).toMatchObject({ sub: "Due 2026-09-01", dashed: true });
    expect(byId(nodes, -4)).toMatchObject({ badge: "Draft", dashed: true });
    expect(byId(nodes, 5).sub).toBe("No release date");
  });

  it("draws one release, or several on one day, at a finite place", () => {
    const one = timelineNodes([release(1, { releaseDate: "2026-03-01" })], TODAY);
    const same = timelineNodes([release(1, { releaseDate: "2026-03-01" }), release(2, { releaseDate: "2026-03-01" })], TODAY);
    for (const n of [...one, ...same]) {
      expect(Number.isFinite(n.x)).toBe(true);
      expect(Number.isFinite(n.y)).toBe(true);
    }
    expect(same[0].y).not.toBe(same[1].y);
  });
});

describe("what a release implemented (#691)", () => {
  it("groups the finished issues by type, largest first, and counts the rest as open", () => {
    const got = implemented([
      issue("A-1", "bug", "done"),
      issue("A-2", "story", "done"),
      issue("A-3", "story", "done"),
      issue("A-4", "story", "indeterminate"),
      issue("A-5", "task", "new"),
      issue("A-6", "", "done"),
    ]);
    expect(got.groups.map((g) => [g.label, g.issues.map((i) => i.key)])).toEqual([
      ["Story", ["A-2", "A-3"]],
      ["Bug", ["A-1"]],
      ["No type", ["A-6"]],
    ]);
    expect(got.open).toBe(2);
  });
});
