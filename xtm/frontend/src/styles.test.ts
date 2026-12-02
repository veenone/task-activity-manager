/// <reference types="node" />
// jsdom applies no stylesheet, so these read App.css as text, with the
// stylesheets it imports inlined (test/appCss.ts).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { appImports, readCss } from "./test/appCss";

const appCss = readCss();

// The selector of every rule in the sheet, as written.
const selectors = [...appCss.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim());

describe("rules core already owns", () => {
  it("reads the stylesheet it checks", () => {
    expect(selectors).toContain(".table-footer");
  });

  // XTM kept its own .btn-danger and .board-head, so a change to core's
  // version never reached XTM and the two apps drew them differently (#542).
  it.each([".btn-danger", ".btn-danger:hover:not(:disabled)", ".board-head", ".bulk-toolbar"])("does not redefine %s", (selector) => {
    expect(selectors).not.toContain(selector);
  });
});

// Requirements drew its New and More actions buttons in a left-aligned row of
// its own, so the right-aligned menu opened past the panel's left edge and was
// cut in half. Preconditions' toolbar is the reference both panels share (#591).
describe("the Requirements toolbar", () => {
  const src = (file: string) => fs.readFileSync(path.join(__dirname, "components", file), "utf8");
  const requirements = src("RequirementsView.tsx");
  const preconditions = src(path.join("preconditions", "PreconditionList.tsx"));

  it("uses the Preconditions toolbar and button classes", () => {
    for (const cls of ['className="precond-list-toolbar"', 'className="btn btn-primary precond-new"', 'triggerClassName="btn precond-new"']) {
      expect(preconditions).toContain(cls);
      expect(requirements).toContain(cls);
    }
  });

  it("keeps no toolbar rules of its own", () => {
    expect(selectors).not.toContain(".reqs-list-toolbar");
    expect(selectors).not.toContain(".reqs-sources-btn");
  });
});

// A view's rules moved out of App.css are imported at its top (#644), so they
// now come before every rule App.css keeps. A kept rule with the same selector
// and property would win where the moved one used to, so none may share both.
describe("the stylesheets App.css imports", () => {
  const rules = (css: string) =>
    [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].flatMap((m) => {
      const props = [...m[2].matchAll(/([a-z-]+)\s*:/g)].map((p) => p[1]);
      return m[1].split(",").map((s) => ({ selector: s.trim().replace(/\s+/g, " "), props }));
    });
  const own = rules(fs.readFileSync(path.join(__dirname, "App.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, " "));
  // Same property, or a shorthand and a longhand it resets. These share the
  // prefix but are not reset by it: flex leaves flex-wrap alone.
  const notReset = new Set(["flex-wrap", "flex-direction", "flex-flow", "border-radius", "border-collapse", "border-spacing", "outline-offset"]);
  const overlap = (p: string, q: string) =>
    p === q || (p.startsWith(`${q}-`) && !notReset.has(p)) || (q.startsWith(`${p}-`) && !notReset.has(q));

  it("are found", () => {
    expect(appImports()).toContain("./components/misspellings.css");
  });

  it.each(appImports())("%s shares no selector and property with a rule App.css keeps", (file) => {
    const clashes = rules(readCss(file)).flatMap((moved) =>
      own
        .filter((kept) => kept.selector === moved.selector)
        .flatMap((kept) => moved.props.filter((p) => kept.props.some((q) => overlap(p, q))))
        .map((p) => `${moved.selector} { ${p} }`),
    );
    expect(clashes).toEqual([]);
  });
});