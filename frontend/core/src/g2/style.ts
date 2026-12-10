import type { Token } from "./ChartCanvas";

// style is what every chart drawn through ChartCanvas sets on G2 alike, so
// TAM's report charts and XTM's dashboard look the same: the plot inset by
// fixed margins, so the hit targets each chart places in its own pixels land
// on the marks G2 draws, and axes coloured from the --chart-* tokens.

// LABEL_FONT is the size of the numbers and names a chart writes, in the
// canvas pixels G2 takes: a canvas has no stylesheet to read an em from.
export const LABEL_FONT = 11;

export interface Margin { top: number; right: number; bottom: number; left: number }

export function inset(m: Margin) {
  return { paddingTop: m.top, paddingRight: m.right, paddingBottom: m.bottom, paddingLeft: m.left };
}

// font is the body's own family, which a canvas has no page to inherit from.
export function font(): string {
  return getComputedStyle(document.body).fontFamily;
}

// text is the style of every number and name a chart writes.
export function text(token: Token, fill = "--chart-label") {
  return { fill: token(fill), fillOpacity: 1, opacity: 1, fontSize: LABEL_FONT, fontFamily: font() };
}

const label = (token: Token) => ({
  labelFill: token("--chart-label"),
  labelFontSize: LABEL_FONT,
  labelFontFamily: font(),
  labelFillOpacity: 1,
  labelOpacity: 1,
});

// baseAxis is the axis under the marks: a line, its labels, no ticks.
export function baseAxis(token: Token, more: Record<string, unknown> = {}) {
  return {
    title: false, tick: false, grid: false,
    line: true, lineStroke: token("--chart-axis"), lineLineWidth: 1, lineStrokeOpacity: 1,
    ...label(token), ...more,
  };
}

// valueAxis is the axis of amounts: labels and a solid grid line per tick.
export function valueAxis(token: Token, more: Record<string, unknown> = {}) {
  return {
    title: false, tick: false, line: false,
    grid: true, gridStroke: token("--chart-grid"), gridLineWidth: 1, gridLineDash: [0, 0], gridStrokeOpacity: 1,
    ...label(token), ...more,
  };
}

// valueScale is an amount axis from zero to the last tick the chart chose,
// so G2 draws the same ticks the chart's hit targets were placed against.
export function valueScale(ticks: number[]) {
  return { type: "linear", domain: [0, Math.max(ticks[ticks.length - 1], 1)], nice: false, tickMethod: () => ticks };
}
