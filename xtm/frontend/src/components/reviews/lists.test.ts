import { describe, it, expect } from "vitest";
import { splitKeys, splitLabels, splitVersions, stateTone } from "./lists";

describe("review list fields", () => {
  it("splits labels on commas and spaces, once each", () => {
    expect(splitLabels(" reviewed, smoke  regression,smoke ")).toEqual(["reviewed", "smoke", "regression"]);
  });

  it("keeps spaces inside a version name", () => {
    expect(splitVersions("Release 1, 1.6.0,, Release 1")).toEqual(["Release 1", "1.6.0"]);
  });

  it("reads pasted keys in any separator and case", () => {
    expect(splitKeys("qa-1\nQA-2, QA-3;QA-1")).toEqual(["QA-1", "QA-2", "QA-3"]);
  });

  it("maps a running session to the active tone", () => {
    expect([stateTone("draft"), stateTone("running"), stateTone("closed")]).toEqual(["draft", "active", "closed"]);
  });
});
