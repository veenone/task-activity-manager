import type { CanvasEdge, CanvasNode } from "@agile-suite/core";
import { ISSUE_TYPES } from "../api";
import type { Issue, VersionSummary } from "../api";
import { unfinishedIssues } from "./releases";

// The Release timeline's rules (#691), kept out of the view so they can be
// tested without a canvas. Releases sit left to right by date, each as wide
// as its start to release span; overlapping ones take the next lane down,
// and releases with no release date share one lane below them all.

export type ReleaseState = "released" | "unreleased" | "overdue";

// One day's width, a milestone's box (wide enough for "Overdue, due" and a
// date, and the room any label takes in its lane), the gap between boxes in
// a lane, and the height of a lane.
const DAY_PX = 6;
const MIN_PX = 168;
const GAP_PX = 16;
const LANE_PX = 64;

// releaseState is what the timeline says about a release on the day given
// (YYYY-MM-DD, the reader's local day). Overdue is unreleased past its date;
// an archived release is shelved, not late.
export function releaseState(v: VersionSummary, today: string): ReleaseState {
  if (v.released) return "released";
  if (!v.archived && v.releaseDate && v.releaseDate < today) return "overdue";
  return "unreleased";
}

const dayNumber = (ymd: string) => Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10)) / 86_400_000;

export function releaseDateLabel(v: VersionSummary, state: ReleaseState): string {
  if (!v.releaseDate) return "No release date";
  if (state === "released") return `Released ${v.releaseDate}`;
  if (state === "overdue") return `Overdue, due ${v.releaseDate}`;
  return `Due ${v.releaseDate}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// Past about a year and a half, month labels crowd each other: quarters then.
const QUARTERS_AFTER_DAYS = 548;
const AXIS_Y = -LANE_PX * 0.75;
const MIN_HEIGHT = 220;
const MAX_HEIGHT = 560;

// axisTicks labels the first day of each month (or quarter), from the one
// holding the earliest date to the last day drawn, as text nodes on the axis
// row above the lanes. Each label is centred on its first day, the same x
// scale the boxes use, so a box's edges read against the ticks.
function axisTicks(origin: number, end: number): CanvasNode[] {
  const quarters = end - origin > QUARTERS_AFTER_DAYS;
  const step = quarters ? 3 : 1;
  const first = new Date(origin * 86_400_000);
  let y = first.getUTCFullYear();
  let m = Math.floor(first.getUTCMonth() / step) * step;
  const out: CanvasNode[] = [];
  for (;;) {
    if (m > 11) {
      y += 1;
      m -= 12;
    }
    const day = Date.UTC(y, m, 1) / 86_400_000;
    if (day > end) return out;
    const label = quarters ? `Q${m / 3 + 1} ${y}` : `${MONTHS[m]} ${y}`;
    out.push({ id: `tick:${y}-${m + 1}`, label, x: (day - origin) * DAY_PX, y: AXIS_Y, tick: true });
    m += step;
  }
}

// timelineGraph places every release for G6Canvas with no layout, under a
// date axis with a Today line, and says how tall a canvas the lanes need.
// The state shows three ways, so it never rests on colour: the second label
// line says it, a released box is solid green, an overdue one solid red,
// and an unreleased one dashed. A draft (not in Jira yet) wears a Draft badge.
export function timelineGraph(list: VersionSummary[], today: string): { nodes: CanvasNode[]; edges: CanvasEdge[]; height: number } {
  const releases = releaseBoxes(list, today);
  const dated = list.filter((v) => v.releaseDate);
  const bottom = Math.max(0, ...releases.map((n) => n.y!)) + LANE_PX * 0.75;
  const height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, bottom - AXIS_Y + 80));
  if (!dated.length) return { nodes: releases, edges: [], height };
  const origin = originOf(dated);
  const now = dayNumber(today);
  const end = Math.max(now, ...dated.map((v) => dayNumber(v.releaseDate)));
  const x = (now - origin) * DAY_PX;
  const line: CanvasNode[] = [
    { id: "tick:today-top", label: "", x, y: AXIS_Y, width: 2, tick: true },
    { id: "tick:today", label: "Today", x, y: bottom, tick: true },
  ];
  return {
    nodes: [...releases, ...axisTicks(origin, end), ...line],
    edges: [{ id: "today", source: "tick:today-top", target: "tick:today", type: "", directed: false }],
    height,
  };
}

const startOf = (v: VersionSummary) => (v.startDate && v.startDate <= v.releaseDate ? v.startDate : v.releaseDate);
const originOf = (dated: VersionSummary[]) => Math.min(...dated.map((v) => dayNumber(startOf(v))));

function releaseBoxes(list: VersionSummary[], today: string): CanvasNode[] {
  const dated = list.filter((v) => v.releaseDate);
  const origin = originOf(dated);
  const boxes = new Map<number, { left: number; width: number }>();
  for (const v of dated) {
    const right = (dayNumber(v.releaseDate) - origin) * DAY_PX;
    // A start after the release is read as no start.
    const start = (dayNumber(startOf(v)) - origin) * DAY_PX;
    // A span runs exactly from start to release, so its edges sit on its
    // dates. A release with no span is a milestone centred on its date.
    boxes.set(v.id, start < right ? { left: start, width: Math.max(DAY_PX, right - start) } : { left: right - MIN_PX / 2, width: MIN_PX });
  }
  // The room a box takes in its lane: the box, or its label when that is wider.
  const extent = (b: { left: number; width: number }) => {
    const half = Math.max(b.width, MIN_PX) / 2;
    const mid = b.left + b.width / 2;
    return { from: mid - half, to: mid + half };
  };
  // Greedy lanes: each box takes the first lane it fits in after the last box there.
  const laneEnds: number[] = [];
  const lane = new Map<number, number>();
  for (const v of [...dated].sort((a, b) => extent(boxes.get(a.id)!).from - extent(boxes.get(b.id)!).from)) {
    const e = extent(boxes.get(v.id)!);
    let i = laneEnds.findIndex((end) => end + GAP_PX <= e.from);
    if (i < 0) i = laneEnds.push(0) - 1;
    laneEnds[i] = e.to;
    lane.set(v.id, i);
  }
  const left = dated.length ? Math.min(...[...boxes.values()].map((b) => b.left)) : 0;
  // The undated lane sits one extra lane lower, so it reads as apart.
  const undatedY = laneEnds.length ? (laneEnds.length + 0.5) * LANE_PX : 0;
  let undated = 0;
  return list.map((v) => {
    const state = releaseState(v, today);
    const b = boxes.get(v.id);
    const place = b
      ? { x: b.left + b.width / 2, y: lane.get(v.id)! * LANE_PX, width: b.width }
      : { x: left + MIN_PX / 2 + undated++ * (MIN_PX + GAP_PX), y: undatedY, width: MIN_PX };
    return {
      id: String(v.id),
      label: v.name,
      sub: releaseDateLabel(v, state),
      ...place,
      status: state === "released" ? "done" : undefined,
      lit: state === "overdue",
      dashed: state === "unreleased",
      badge: v.draft ? "Draft" : undefined,
    };
  });
}

export interface TypeGroup {
  // label is the type as the grid's filter names it, "No type" for none.
  label: string;
  issues: Issue[];
}

// implemented is what a release delivered: its finished issues grouped by
// issue type, largest group first, and how many of its issues are not
// finished. Finished is backend.Finished's rule, as the Releases view counts.
export function implemented(issues: Issue[]): { groups: TypeGroup[]; open: number } {
  const open = new Set(unfinishedIssues(issues));
  const byType = new Map<string, Issue[]>();
  for (const i of issues) {
    if (open.has(i)) continue;
    const label = ISSUE_TYPES.find((t) => t.id === i.type)?.label ?? (i.type || "No type");
    byType.set(label, [...(byType.get(label) ?? []), i]);
  }
  const groups = [...byType].map(([label, list]) => ({ label, issues: list }));
  groups.sort((a, b) => b.issues.length - a.issues.length || a.label.localeCompare(b.label));
  return { groups, open: open.size };
}
