/// <reference types="node" />
// jsdom applies no stylesheet, so this reads the cascade as text: which rule
// sets a requirement type badge's text colour, and how readable that colour
// is on the badge's tint in each theme (#720).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readCss } from "../test/appCss";

const tokensCss = fs.readFileSync(path.resolve(__dirname, "../../../../frontend/core/styles/tokens.css"), "utf8");
const css = readCss();

const tokenBlock = (selector: string): Map<string, string> => {
  const open = tokensCss.indexOf("{", tokensCss.indexOf(`${selector} {`));
  const body = tokensCss.slice(open + 1, tokensCss.indexOf("\n}", open)).replace(/\/\*[\s\S]*?\*\//g, "");
  return new Map([...body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
};
const light = tokenBlock(":root");
const dark = tokenBlock(':root[data-theme="dark"]');

function rgb(name: string, theme: Map<string, string>): [number, number, number] {
  const raw = theme.get(name) ?? light.get(name) ?? "";
  const ref = raw.match(/^var\((--[\w-]+)\)$/);
  if (ref) return rgb(ref[1], theme);
  const h = raw.length === 4 ? [...raw.slice(1)].map((c) => c + c).join("") : raw.slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

const luminance = (c: [number, number, number]) => {
  const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: [number, number, number], b: [number, number, number]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

interface Rule {
  classes: string[];
  body: string;
}
// Every rule written as plain classes (`.a.b`), in source order.
const rules: Rule[] = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap((m) =>
  m[1]
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^(\.[\w-]+)+$/.test(s))
    .map((s) => ({ classes: s.slice(1).split("."), body: m[2] })),
);

/** The value of `prop` an element with these classes ends up with: the matching rule with the most classes, the later on a tie. */
function cascaded(elementClasses: string[], prop: string): string {
  const own = new RegExp(`(?:^|[;\\s])${prop}\\s*:\\s*([^;]+)`);
  let best = { weight: -1, value: "" };
  rules.forEach((r, order) => {
    const value = r.body.match(own)?.[1].trim();
    if (!value || !r.classes.every((c) => elementClasses.includes(c))) return;
    const weight = r.classes.length * 10000 + order;
    if (weight > best.weight) best = { weight, value };
  });
  return best.value;
}

const KINDS = ["story", "epic", "bug", "task"];

describe.each([
  ["light", light],
  ["dark", dark],
])("requirement type badges, %s theme", (_name, theme) => {
  it.each(KINDS)("%s badge text is its own colour and readable on its tint", (kind) => {
    const classes = ["kind-badge", "req-kind", `req-kind-${kind}`];
    const color = cascaded(classes, "color").match(/^var\((--[\w-]+)\)$/)?.[1];
    expect(color, "the badge's text colour").toBeTruthy();
    expect(color).not.toBe("--on-accent");

    const tint = cascaded(classes, "background").match(/color-mix\(in srgb, var\((--[\w-]+)\) (\d+)%, transparent\)/);
    expect(tint, "the badge's background is a tint of a token").toBeTruthy();
    const alpha = Number(tint![2]) / 100;
    const surface = rgb("--surface", theme);
    const base = rgb(tint![1], theme);
    const bg = surface.map((s, i) => Math.round(s * (1 - alpha) + base[i] * alpha)) as [number, number, number];
    expect(contrast(rgb(color!, theme), bg)).toBeGreaterThanOrEqual(4.5);
  });
});
