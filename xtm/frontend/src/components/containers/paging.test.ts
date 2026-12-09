import { describe, expect, it } from "vitest";
import { pageMemberRows } from "./paging";

// The parent's rows and its child executions' runs page as one list, so a
// child run shows on exactly one page (#688).
describe("pageMemberRows", () => {
  const own = ["a", "b", "c"];
  const child = ["x", "y", "z", "w"];

  it("fills a page with the parent's rows first, then child runs", () => {
    expect(pageMemberRows(own, child, 0, 5)).toEqual({ own: ["a", "b", "c"], child: ["x", "y"], total: 7 });
  });

  it("puts each child run on one page only", () => {
    expect(pageMemberRows(own, child, 1, 5)).toEqual({ own: [], child: ["z", "w"], total: 7 });
  });

  it("starts child runs on a later page when the parent fills the first", () => {
    expect(pageMemberRows(own, child, 0, 2)).toEqual({ own: ["a", "b"], child: [], total: 7 });
    expect(pageMemberRows(own, child, 1, 2)).toEqual({ own: ["c"], child: ["x"], total: 7 });
  });
});
