// The dashboard charts' sizes and colours, in one place so no chart carries
// a pixel literal or a colour of its own. The axis style and the label font
// come from core's g2/style, which TAM's report charts use too.

// BAR_ROW is the height of one horizontal bar's row, and BAR_MARGIN leaves
// the names on the left and the counts past the bar's end on the right.
export const BAR_ROW = 24;
export const BAR_MARGIN = { top: 4, right: 56, bottom: 4, left: 150 };
// NAME_CHARS is as much of a name as fits in BAR_MARGIN.left at the label
// font; the hit target and the hidden table carry the whole name.
export const NAME_CHARS = 22;

// TREND_HEIGHT is the monthly chart's height; TREND_MARGIN leaves the month
// names under the axis and the counts over the columns.
export const TREND_HEIGHT = 160;
export const TREND_MARGIN = { top: 18, right: 8, bottom: 22, left: 8 };

export const BAR_PADDING = 0.3;
export const LABEL_OFFSET = 6;
export const TICKS = 4;

// OUTCOME names the colour token of a run result or a requirement's coverage.
// Each bar is named on the axis and its count written beside it, so the
// colour repeats what the text says and is never the only signal.
const OUTCOME: Record<string, string> = {
  PASS: "--chart-completed",
  PASSED: "--chart-completed",
  FAIL: "--chart-removed",
  FAILED: "--chart-removed",
  TODO: "--chart-added",
  NOTRUN: "--chart-added",
  EXECUTING: "--chart-scope",
  ABORTED: "--chart-carried",
  BLOCKED: "--chart-carried",
  UNCOVERED: "--chart-ideal",
};

// barColour is the token a bar is filled with: the outcome's own colour when
// the chart shows outcomes, the accent otherwise.
export function barColour(label: string, outcomes: boolean): string {
  return (outcomes && OUTCOME[label.toUpperCase()]) || "--chart-remaining";
}

// shortName cuts a name to what fits beside its bar.
export function shortName(name: string): string {
  return name.length > NAME_CHARS ? `${name.slice(0, NAME_CHARS - 1)}…` : name;
}
