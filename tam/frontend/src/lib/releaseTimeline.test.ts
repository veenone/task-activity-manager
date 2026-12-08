import { describe, expect, it } from "vitest";
import type { CanvasNode } from "@agile-suite/core";
import type { Issue, VersionSummary } from "../api";
import { implemented, releaseState, timelineGraph } from "./releaseTimeline";

const TODAY = "2026-06-15";
// The release boxes alone, without the axis's ticks.
const releaseNodes = (list: VersionSummary[], today: string) => timelineGraph(list, today).nodes.filter((n) => !n.tick);
const ticks = (list: VersionSummary[], today: string) => timelineGraph(list, today).nodes.filter((n) => n.tick && n.label);

const release = (id: number, over: Partial<VersionSummary> = {}): VersionSummary => ({
  id, project: "PLAT", name: `R${id}`, description: "", startDate: "", releaseDate: "",
  released: false, archived: false, draft: false, done: 0, total: 0, ...over,
});
const issue = (key: string, type: string, statusCategory: string): Issue =>
  ({ key, summary: key, type, status: statusCategory === "done" ? "Done" : "To Do", statusCategory, assignee: "", sprintId: "", sprintName: "" }) as Issue;

const byId = (nodes: CanvasNode[], id: number) => {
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
    const nodes = releaseNodes([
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

  it("centres a release with only a release date on that date", () => {
    const nodes = releaseNodes([
      release(1, { startDate: "2026-01-01", releaseDate: "2026-06-01" }),
      release(2, { releaseDate: "2026-06-01" }),
      // A start after the release is read as no start.
      release(3, { startDate: "2026-07-01", releaseDate: "2026-06-01" }),
    ], TODAY);
    const a = byId(nodes, 1);
    const b = byId(nodes, 2);
    const c = byId(nodes, 3);
    expect(b.x).toBeCloseTo(a.x! + a.width! / 2);
    expect(b.width).toBeLessThan(a.width!);
    expect(c).toMatchObject({ x: b.x, width: b.width });
  });

  it("keeps short releases whose labels would collide in separate lanes", () => {
    const nodes = releaseNodes([
      release(1, { startDate: "2026-08-25", releaseDate: "2026-09-01" }),
      release(2, { startDate: "2026-09-03", releaseDate: "2026-09-10" }),
    ], TODAY);
    expect(byId(nodes, 1).y).not.toBe(byId(nodes, 2).y);
  });

  it("moves overlapping releases to separate lanes, and undated ones to a lane after them all", () => {
    const nodes = releaseNodes([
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
    const nodes = releaseNodes([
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
    const one = releaseNodes([release(1, { releaseDate: "2026-03-01" })], TODAY);
    const same = releaseNodes([release(1, { releaseDate: "2026-03-01" }), release(2, { releaseDate: "2026-03-01" })], TODAY);
    for (const n of [...one, ...same]) {
      expect(Number.isFinite(n.x)).toBe(true);
      expect(Number.isFinite(n.y)).toBe(true);
    }
    expect(same[0].y).not.toBe(same[1].y);
  });
});

describe("the timeline's date axis (#691)", () => {
  it("labels each month along the top, above every release", () => {
    const list = [
      release(1, { startDate: "2026-01-10", releaseDate: "2026-02-20", released: true }),
      release(2, { startDate: "2026-03-01", releaseDate: "2026-04-20" }),
    ];
    const t = ticks(list, "2026-04-01").filter((n) => n.label !== "Today");
    // From the month holding the earliest date, so January is labelled too.
    expect(t.map((n) => n.label)).toEqual(["Jan 2026", "Feb 2026", "Mar 2026", "Apr 2026"]);
    expect(t[0].x!).toBeLessThan(t[1].x!);
    // March 1st is the left edge of release 2's box.
    const r2 = byId(releaseNodes(list, "2026-04-01"), 2);
    expect(t[2].x).toBeCloseTo(r2.x! - r2.width! / 2);
    const top = Math.min(...releaseNodes(list, "2026-04-01").map((n) => n.y!));
    expect(t.every((n) => n.y! < top)).toBe(true);
  });

  // The demo profile's releases, which the first axis drew out of line:
  // each box's edges must fall on its dates as the ticks measure them.
  it("puts each box's edges on its dates as the month ticks place them", () => {
    const list = [
      release(1, { releaseDate: "2026-07-03", released: true }),
      release(2, { releaseDate: "2026-08-18", released: true }),
      release(3, { startDate: "2026-08-25", releaseDate: "2026-09-15" }),
    ];
    const today = "2026-12-08";
    const at = Object.fromEntries(ticks(list, today).map((n) => [n.label, n.x!]));
    expect(at["Jul 2026"]).toBeDefined();
    const day = (at["Sep 2026"] - at["Aug 2026"]) / 31;
    const boxes = releaseNodes(list, today);
    const v12 = byId(boxes, 3);
    expect(v12.x! - v12.width! / 2).toBeCloseTo(at["Aug 2026"] + 24 * day);
    expect(v12.x! + v12.width! / 2).toBeCloseTo(at["Sep 2026"] + 14 * day);
    // A release with only a release date is centred on it.
    expect(byId(boxes, 2).x).toBeCloseTo(at["Aug 2026"] + 17 * day);
    expect(byId(boxes, 1).x).toBeCloseTo(at["Jul 2026"] + 2 * day);
  });

  it("labels quarters when the releases span more than a year and a half", () => {
    const list = [release(1, { releaseDate: "2025-01-15" }), release(2, { releaseDate: "2026-12-01" })];
    const labels = ticks(list, "2026-06-15").map((n) => n.label).filter((l) => l !== "Today");
    expect(labels[0]).toBe("Q1 2025");
    expect(labels).toContain("Q4 2026");
    expect(labels).not.toContain("May 2025");
  });

  it("draws a dashed Today line from the axis to below the lanes, at today's date", () => {
    const list = [release(1, { startDate: "2026-05-01", releaseDate: TODAY }), release(2)];
    const g = timelineGraph(list, TODAY);
    expect(g.edges).toHaveLength(1);
    const [line] = g.edges;
    expect(line.directed).toBe(false);
    const from = g.nodes.find((n) => n.id === line.source)!;
    const to = g.nodes.find((n) => n.id === line.target)!;
    expect(to.label).toBe("Today");
    const r1 = byId(g.nodes, 1);
    expect(from.x).toBeCloseTo(r1.x! + r1.width! / 2);
    expect(to.x).toBe(from.x);
    expect(to.y!).toBeGreaterThan(byId(g.nodes, 2).y!);
  });

  it("draws no axis when no release has a date", () => {
    const g = timelineGraph([release(1), release(2)], TODAY);
    expect(g.nodes.filter((n) => n.tick)).toEqual([]);
    expect(g.edges).toEqual([]);
  });

  it("asks for a canvas as tall as its lanes, within bounds", () => {
    const one = timelineGraph([release(1, { releaseDate: "2026-03-01" })], TODAY).height;
    const many = timelineGraph(Array.from({ length: 6 }, (_, i) => release(i + 1, { releaseDate: "2026-03-01" })), TODAY).height;
    const lots = timelineGraph(Array.from({ length: 40 }, (_, i) => release(i + 1, { releaseDate: "2026-03-01" })), TODAY).height;
    expect(one).toBeGreaterThanOrEqual(220);
    expect(many).toBeGreaterThan(one);
    expect(lots).toBe(560);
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
