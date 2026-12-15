// A select in a view head's picker is the shared control, not a look of its
// own. jsdom applies no stylesheet, so these read the rules as text, the way
// styles.test.ts does.
import { describe, expect, it } from "vitest";
import { componentCss, coreStyle, declarationsMentioning } from "./test/cssRules";

const primitivesCss = coreStyle("primitives.css");

describe("picker selects", () => {
  // #767: the rule set a width and nothing else, so the Board and Sprint
  // pickers kept the browser's native look beside filters that were styled.
  it("a select in a view head's picker takes the shared control style", () => {
    const picker = declarationsMentioning(primitivesCss, ".board-picker select");
    expect(picker).toMatch(/border:\s*1px solid var\(--border-strong\)/);
    expect(picker).toMatch(/background:\s*var\(--surface\)/);
    expect(picker).toMatch(/color:\s*var\(--text\)/);
  });

  it("and is as wide as its options, not as wide as its row", () => {
    const picker = declarationsMentioning(primitivesCss, ".board-picker select");
    expect(picker).toMatch(/width:\s*auto/);
    expect(picker).toMatch(/margin-bottom:\s*0/);
  });

  it("the Components sort select does not pad itself apart from the filter beside it", () => {
    expect(declarationsMentioning(componentCss("components.css"), ".components-sort")).not.toMatch(/padding/);
  });
});
