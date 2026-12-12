// The three bugs in issue #56 are cascade bugs: jsdom applies no stylesheet, so
// no render test can see them. These assertions read the stylesheet text and
// pin the rules whose absence caused each one. They fail against the code
// before the fix, which is what makes them worth keeping.
import { describe, expect, it } from "vitest";
import { appCss as readApp, componentCss, coreStyle, declarationsMentioning, declarationsOf, valueOf } from "./test/cssRules";

const appCss = readApp();
const sprintsCss = componentCss("sprints.css");
const primitivesCss = coreStyle("primitives.css");
const allCss = [appCss, coreStyle("primitives.css"), coreStyle("tokens.css")].join("\n");

/** Declarations of every rule whose selector mentions `selector`, joined. */
const rulesFor = (css: string, selector: string) => declarationsMentioning(css, selector);

describe("edit-row layout", () => {
  it("the description head spans the whole row instead of the 96px label track", () => {
    const head = rulesFor(appCss, ".edit-row-head");
    expect(head).toMatch(/grid-column:\s*1\s*\/\s*-1/);
  });

  it("the description head wraps rather than overflowing its track", () => {
    const head = rulesFor(appCss, ".edit-row-head");
    expect(head).toMatch(/flex-wrap:\s*wrap/);
    expect(head).toMatch(/min-width:\s*0/);
  });
});

describe("ritual prose", () => {
  const prose = rulesFor(allCss, "ritual-editor-content");

  it("plain bullet and numbered lists keep the padding their markers live in", () => {
    const lists = `${rulesFor(allCss, "ritual-editor-content ul")} ${rulesFor(allCss, "ritual-editor-content ol")}`;
    expect(lists).toMatch(/padding-inline-start:/);
  });

  it("paragraphs and headings are separated", () => {
    expect(rulesFor(allCss, "ritual-editor-content p")).toMatch(/margin-block:/);
    expect(rulesFor(allCss, "ritual-editor-content h2")).toMatch(/margin/);
  });

  it("the text has a line height", () => {
    expect(prose).toMatch(/line-height:/);
  });

  // Issue #63 finding 3. #56 capped every prose surface at 72 characters,
  // the editor included, so a wide pane drew the text in a column with a
  // band of empty pane beside it and nothing to say where the field ended.
  // The cap belongs to prose someone reads, not to the box they type in.
  it("the editor is an outlined box whose text uses the width of the pane", () => {
    // The exact selector: .ritual-editor-content th sets a border of its
    // own, so mentioning the name would pass on the table's rule.
    const box = declarationsOf(appCss, ".ritual-editor-content");
    expect(box).toMatch(/border:\s*1px solid var\(--border-strong\)/);
    expect(prose).not.toMatch(/max-width:\s*\d+ch/);
    expect(prose).not.toMatch(/margin-inline:\s*auto/);
  });

  it("keeps the measure on the prose that is only read", () => {
    expect(rulesFor(allCss, ".rich-text")).toMatch(/max-width:\s*\d+ch/);
    expect(rulesFor(allCss, ".ritual-page-body")).toMatch(/max-width:\s*\d+ch/);
  });

  it("removing the editor outline leaves a visible focus indicator behind", () => {
    // The reader returns declarations, so the pseudo-class is asked for as a
    // selector of its own rather than searched for in a body.
    expect(declarationsOf(appCss, ".ritual-editor-content:focus-within")).toMatch(/box-shadow|outline/);
  });
});

describe("family row indentation", () => {
  it("the step a child is indented by is written once, as a custom property", () => {
    expect(rulesFor(allCss, ":root")).toMatch(/--subtask-indent:\s*\d+px/);
    expect(rulesFor(allCss, ".row-lead")).toMatch(
      /padding-inline-start:\s*calc\(\s*var\(--subtask-indent\)/,
    );
  });

  it("the toggle fills the slot the lead reserves rather than sizing itself", () => {
    // Its own 32px min-width plus a 6px margin is what made a parent's
    // summary start further right than its own subtask's.
    const toggle = rulesFor(appCss, ".subtask-toggle");
    expect(toggle).not.toMatch(/min-width:/);
    expect(toggle).not.toMatch(/margin-inline-end:/);
  });

  // Naming the selectors to check was the wrong shape: two of the three were
  // deleted along with their rules, so the assertion ran against an empty
  // string and passed whatever the stylesheet said. This reads every rule in
  // the app's own sheet instead, so a literal indent fails wherever it lands
  // and under whatever new name.
  it("no rule in the app indents anything with a pixel literal", () => {
    // Pixels only. The prose lists set their padding in em, which scales
    // with the text rather than standing in for the family indent.
    const offenders = [appCss, sprintsCss].join("\n")
      .split("}")
      .filter((rule) => /(padding|margin)-inline-start:\s*[\d.]+px/.test(rule))
      .map((rule) => rule.trim().split("\n").pop()?.trim());
    expect(offenders, `indent literals: ${offenders.join(" | ")}`).toEqual([]);
  });

  it("the shared token is what the family indent is spelled with", () => {
    expect(rulesFor(appCss, ".board-card-subtask")).toMatch(
      /margin-inline-start:\s*var\(--subtask-indent\)/,
    );
  });
});

// The chip states are pinned in appearance.test.ts, which compares the two
// opacity values rather than matching one of them by pattern.

// Issue #63 finding 1. The Reports view put a scrollbar on the window even
// though .main clips and .report-body scrolls inside it. The escapee was
// visually hidden content: .sr-only positions absolutely, nothing between it
// and the page is positioned, so its containing block is the page itself.
// ChartFrame's screen-reader data table is 300px tall whatever .sr-only says
// (width, height and overflow do not constrain a table box), so laid out at
// the foot of a scrolled report it grew the document's own scroll area, and
// the velocity table's 1px caption kept it alive after that.
describe("the app frame", () => {
  it("defines the visually hidden helper in one stylesheet", () => {
    const defining = [
      [".sr-only in App.css", declarationsOf(appCss, ".sr-only")],
      [".sr-only in primitives.css", declarationsOf(primitivesCss, ".sr-only")],
    ].filter(([, body]) => body !== "");
    expect(defining.map(([where]) => where)).toEqual([".sr-only in primitives.css"]);
  });

  it("takes visually hidden content out of every scroll container", () => {
    // The app's sheet is imported last, so its copy is the one that runs.
    const effective = declarationsOf(appCss, ".sr-only") || declarationsOf(primitivesCss, ".sr-only");
    expect(valueOf(effective, "position")).toBe("fixed");
  });

  it("clips the main pane rather than letting it scroll", () => {
    const main = declarationsOf(appCss, ".main");
    expect(valueOf(main, "overflow")).toBe("hidden");
    expect(valueOf(main, "min-height")).toBe("0");
  });
});

describe("the two main panes", () => {
  it("frame the rituals page the way the report frame is framed", () => {
    // Exact selector: mentioning .ritual-page also collects .ritual-page-body
    // th, which has a border of its own and made this pass before the fix.
    const page = declarationsOf(appCss, ".ritual-page");
    const frame = declarationsOf(appCss, ".report-frame");
    for (const prop of ["border", "border-radius", "background"]) {
      // A leading boundary, so `border:` does not read `border-radius:`.
      const want = new RegExp(`(?:^|[; ])${prop}: *([^;]+)`).exec(frame)?.[1];
      expect(want, `.report-frame sets no ${prop}`).toBeTruthy();
      expect(page, `.ritual-page ${prop}`).toContain(`${prop}: ${want}`);
    }
  });
});

// Issue #63 finding 2. The description read as bare text in a panel where
// every other field is a bordered box, so nothing said where it began or
// that it was a field at all.
describe("the description in the detail panel", () => {
  it("is drawn as a bordered field, the way the panel's other fields are", () => {
    const box = declarationsOf(appCss, ".detail-description");
    const field = declarationsOf(primitivesCss, ".detail-input");
    for (const prop of ["border", "border-radius", "background"]) {
      const want = new RegExp(`(?:^|[; ])${prop}: *([^;]+)`).exec(field)?.[1];
      expect(want, `.detail-input sets no ${prop}`).toBeTruthy();
      expect(box, `.detail-description ${prop}`).toContain(`${prop}: ${want}`);
    }
  });
});

describe("classes the components already reference", () => {
  it.each([".ritual-banner-actions", ".ritual-page-body"])("%s resolves to a rule", (selector) => {
    expect(rulesFor(allCss, selector)).not.toBe("");
  });
});

// The sprint row's narrow layout is a cascade rule too: jsdom applies no
// stylesheet and has no viewport, so nothing a render test can see says
// whether the dates and the bar stack or stay in a track too narrow for them.
describe("the sprint row", () => {
  const areas = () =>
    [...declarationsOf(sprintsCss, ".sprint-row").matchAll(/grid-template-areas: *([^;]+)/g)].map((m) => m[1].trim());

  it("keeps the dates over the progress in one column beside the name and goal", () => {
    expect(areas()[0]).toMatch(/"caret title when actions"\s*"\. goal progress \."/);
  });

  it("stacks the dates and the progress under the name below 900px", () => {
    // The narrow block comes after the wide one, so it is the second.
    expect(areas()).toHaveLength(2);
    expect(areas()[1]).toMatch(/"\. when when"/);
    expect(areas()[1]).toMatch(/"\. progress progress"/);
  });

  it("lets the goal wrap rather than clipping it to one line", () => {
    const goal = declarationsOf(sprintsCss, ".sprint-row-goal");
    expect(valueOf(goal, "white-space")).toBe("normal");
    expect(valueOf(goal, "text-overflow")).toBeUndefined();
  });
});

// Issue #65 item 1. The bar is the same flex row in the Backlog, Assigned to
// me and Epics views, and the critique found three things that stopped it
// reading as one strip: the controls sat on different centre lines, they
// were four different heights, and the search field's fixed width wrapped
// the bar long before the pane ran out of room.
describe("the filter bar", () => {
  it("drops the stacked-field margin the detail panel's inputs carry", () => {
    // .detail-input carries margin-bottom: 12px for the panel's stacked
    // fields. In a centred flex row that margin is counted in the item's
    // outer size, so the search box and the sprint select rode 6px above
    // the chips and the buttons beside them.
    // The bar is core's since #541, shared with XTM.
    expect(valueOf(declarationsOf(primitivesCss, ".filter-bar .detail-input"), "margin-bottom")).toBe("0");
  });

  it("lets the search field give way before the bar wraps", () => {
    // A fixed 300px search box plus the type chips plus the sprint select
    // wrapped the Backlog bar at about 1000px, which is a normal window.
    const search = declarationsOf(appCss, ".filter-search");
    expect(valueOf(search, "width")).toBeUndefined();
    expect(valueOf(search, "flex")).toBeTruthy();
  });

  it("ends every bar on its primary action", () => {
    // The Backlog bar pushed Import and + New to the end; the Epics bar's
    // + New epic sat wherever the buttons before it left it, so the two
    // bars ended differently.
    expect(valueOf(declarationsOf(appCss, ".filter-new"), "margin-left")).toBe("auto");
  });

  it("keeps its rows apart once it does wrap", () => {
    const bar = declarationsOf(primitivesCss, ".filter-bar");
    expect(valueOf(bar, "row-gap")).toMatch(/^\d+px$/);
  });
});

// Issue #79. The chip is drawn in cells that clip, and in tracks that were
// sized before the sync started returning the project's whole vocabulary.
describe("chips", () => {
  it("is a box of its own, so the cells that clip do not cut its border", () => {
    // A chip is a span with padding and a border. As an inline box neither
    // contributes to the line box, so in a cell with overflow: hidden and a
    // row locked at 34px the top and bottom border were cut off. An
    // inline-flex box is atomic: the line box is its full height.
    const chip = declarationsOf(appCss, ".chip");
    expect(valueOf(chip, "display")).toBe("inline-flex");
    expect(valueOf(chip, "align-items")).toBe("center");
  });

  const TRACKED = [
    [".issue-row", "the Backlog grid"],
    [".sprint-issue-row", "the sprint tree"],
    [".epic-row", "the Epics tree"],
  ] as const;

  it.each(TRACKED)("%s sizes its type track from the page, not a literal", (selector) => {
    // 104px in the Backlog and 44px in both trees, against names like
    // Improvement and Sub Test Execution that the sync now returns.
    const css = selector === ".epic-row" ? primitivesCss : selector === ".sprint-issue-row" ? sprintsCss : appCss;
    const tracks = valueOf(declarationsOf(css, selector), "grid-template-columns");
    expect(tracks).toContain("var(--type-col-w");
  });
});

describe("sprint notes", () => {
  it("sit apart from the tree they qualify", () => {
    // The caveats used to be paragraphs inside the open sprint, read as one
    // more row. Under the tree they get a rule of their own above them.
    const notes = declarationsOf(sprintsCss, ".sprint-notes");
    expect(valueOf(notes, "border-top")).toMatch(/var\(--border/);
  });
});

// Issue #85. The view is fixed height: only the velocity table scrolls, and
// the page itself does not. A critique measured the budget at roughly 640px
// against about 1050px of content.
/** The stylesheet with every @media block removed, for asserting on a base
 *  rule that a media query deliberately overrides. */
function withoutMediaBlocks(css: string): string {
  let out = "";
  for (let i = 0; i < css.length; i++) {
    if (!css.startsWith("@media", i)) {
      out += css[i];
      continue;
    }
    let depth = 0;
    for (; i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}" && --depth === 0) break;
    }
  }
  return out;
}

describe("reports view fits its frame", () => {
  it("the body scrolls and lays its children out in a column", () => {
    // #768: it did not scroll, and at 1280x800 the lower band was left with
    // room for the capacity heading and none of its rows.
    const body = declarationsOf(withoutMediaBlocks(appCss), ".report-body");
    expect(valueOf(body, "overflow")).toBe("auto");
    expect(valueOf(body, "display")).toBe("flex");
    expect(valueOf(body, "flex-direction")).toBe("column");
    expect(valueOf(body, "min-height")).toBe("0");
  });

  it("the velocity table's panel can scroll inside its own box", () => {
    const wrap = declarationsOf(appCss, ".report-table-wrap");
    expect(valueOf(wrap, "overflow")).toBe("auto");
    expect(valueOf(wrap, "flex")).toBe("1");
    expect(valueOf(wrap, "min-height")).toBe("0");
  });

  it("does not make the panel scroll sideways as well", () => {
    // .report-table carried min-width: 420px, which gave the panel a second
    // axis to scroll on inside a column already narrow enough.
    expect(valueOf(declarationsOf(appCss, ".report-table"), "min-width")).toBeUndefined();
  });

  it("keeps the table's header visible while its rows scroll under it", () => {
    expect(declarationsMentioning(appCss, ".report-table thead")).toMatch(/position:\s*sticky/);
  });

  it("shows the panel's own focus ring, since it is a scroller and takes focus", () => {
    expect(declarationsMentioning(appCss, ".report-table-wrap:focus-visible")).toMatch(/box-shadow|outline/);
  });

  it("gives the loading and unavailable states the frame rather than stretching them", () => {
    // They are single children of a flex column, so without this they are
    // stretched down the page by the panel's flex: 1 sibling.
    const centred = declarationsMentioning(appCss, ".report-body > .report-unavailable");
    expect(centred).toMatch(/place-content:\s*center/);
  });

  // The critique's third defect. .report-velocity was the only shrinkable
  // child of an overflow: hidden body, so anything that grew above it was
  // paid for by the velocity table: three publishers failing at once, each
  // with its own unbounded error text, collapsed the panel and then clipped
  // it. The outputs bar is now a sibling of the body with a ceiling of its
  // own, so a wall of errors scrolls inside the bar instead of eating the
  // report it is reporting on.
  it("bounds the outputs bar rather than letting it eat the velocity panel", () => {
    const bar = declarationsOf(appCss, ".report-outputs");
    expect(valueOf(bar, "flex")).toBe("none");
    expect(bar).toMatch(/max-height:/);
    expect(valueOf(bar, "overflow-y")).toBe("auto");
  });

  // Defect 19: with the default align-items: stretch, an idle cell drew its
  // 2px rule the full height of whatever multi-line failure sat beside it.
  it("does not stretch an idle ribbon cell down a neighbour's error", () => {
    expect(valueOf(declarationsOf(appCss, ".report-ribbon"), "align-items")).toBe("flex-start");
  });

  // Defect 5: every interval in the band fell between 16px and 20px, so a
  // structural boundary read no stronger than a wrap artifact. The charts
  // open the evidence, so that edge is the one break that gets room.
  it("separates the evidence from the summary by more than the summary's own gaps", () => {
    const charts = valueOf(declarationsOf(appCss, ".report-charts"), "margin-top");
    const inside = valueOf(declarationsMentioning(appCss, ".report-summary p.muted"), "margin");
    expect(parseInt(charts ?? "0", 10)).toBeGreaterThan(2 * parseInt((inside ?? "0 0 0").split(" ")[2], 10));
  });

  // Defect 6: .report-caveats declared max-width: 78ch to match its parent,
  // but it renders at 11px while the parent's 78ch resolves against 13px, so
  // the two identical numbers drew right edges about 78px apart. The parent
  // already caps the measure; the child needed no rule at all.
  it("leaves the caveats' measure to the summary that already caps it", () => {
    expect(appCss).not.toMatch(/\.report-caveats/);
  });

  // Issue #113: velocity was the only band that could shrink, so at 1280x800
  // it collapsed and its unclipped head painted over the capacity heading.
  it("lays capacity beside velocity in one lower band of two columns", () => {
    const lower = declarationsOf(withoutMediaBlocks(appCss), ".report-lower");
    // #768: the band's basis is its content and it does not shrink, so
    // neither panel is drawn shorter than what is in it.
    expect([valueOf(lower, "grid-auto-flow"), valueOf(lower, "flex")]).toEqual(["column", "1 0 auto"]);
    // flex: none, or a kanban report's capacity shows its heading alone (#768).
    const capacity = declarationsOf(appCss, ".report-capacity");
    expect([valueOf(capacity, "overflow-y"), valueOf(capacity, "flex")]).toEqual(["auto", "none"]);
    expect(valueOf(capacity, "max-height")).toBeUndefined();
  });

  it("stacks the two panels in a narrow window", () => {
    const at = appCss.slice(appCss.indexOf("@media (max-width: 900px"));
    expect(at.slice(0, 600)).toMatch(/\.report-lower\s*\{[^}]*grid-auto-flow:\s*row/);
  });

  // The short-window fallback was the body scrolling, which is now what it
  // does at every height, so no query on height is left.
  it("asks nothing about the window's height", () => {
    expect(appCss).not.toMatch(/@media \(max-height/);
  });

  it("draws no rule or gap for an outputs bar with nothing in it", () => {
    expect(declarationsMentioning(appCss, ".report-outputs:not(:has(")).toMatch(/border-top:\s*0/);
  });
});
