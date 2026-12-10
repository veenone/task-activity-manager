import { describe, expect, it } from "vitest";
import type { Issue, VersionSummary } from "../api";
import { timelineDocument } from "./timelineDocument";

const release = (over: Partial<VersionSummary>): VersionSummary =>
  ({ id: 1, name: "v1.2", startDate: "", releaseDate: "2026-09-15", released: false, archived: false, draft: false, done: 1, total: 1, ...over }) as VersionSummary;
const issue = { key: "PLAT-1", type: "bug", summary: "Crash", status: "Done" } as Issue;
const PNG = "data:image/png;base64,iVBORw0KGgo=";

describe("timelineDocument", () => {
  it("has nothing to say for no releases", () => {
    expect(timelineDocument("t", [], PNG)).toBeNull();
  });

  it("leads with the timeline picture, then one section per release", () => {
    const doc = timelineDocument("PLAT release timeline", [{ release: release({}), issues: [issue] }], PNG)!;
    expect(doc.sections.map((s) => s.heading)).toEqual(["Timeline", "v1.2"]);
    expect(doc.sections[0].images).toEqual([
      { name: "release-timeline.png", alt: "Release timeline: releases by date, left to right.", data: "iVBORw0KGgo=" },
    ]);
    expect(doc.sections[1].table.rows).toEqual([["Bug", "PLAT-1", "Crash", "Done"]]);
  });

  it("still exports the releases when the picture could not be drawn, and says so", () => {
    const doc = timelineDocument("t", [{ release: release({}), issues: [] }], "")!;
    expect(doc.sections.map((s) => s.heading)).toEqual(["Timeline", "v1.2"]);
    expect(doc.sections[0].images).toEqual([]);
    expect(doc.sections[0].lines).toEqual(["The timeline picture could not be drawn. The releases below are complete."]);
  });
});
