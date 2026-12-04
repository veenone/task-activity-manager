import { useEffect, useRef, useState } from "react";
import { Menu } from "@agile-suite/core";
import { plural, workDuration } from "../lib/format";
import { dayLabel } from "../lib/worklogWeek";
import type { Gap } from "../lib/worklogWeek";

interface Props {
  // gaps is the workdays under the target, newest first.
  gaps: Gap[];
  target: number;
  lookbackDays: number;
  // openDay is the day the panel is on, or "".
  openDay: string;
  onPick: (day: string) => void;
}

// The space between two days, and the width kept for the button that holds
// the ones that do not fit. Both match .worklog-gap-days and
// .worklog-gaps-more in App.css.
const SPACE = 8;
const MORE_WIDTH = 160;

// fitting is how many of the days go in a row of the given width. All of them
// when they fit as they are, else as many as leave room for the button.
function fitting(widths: number[], available: number): number {
  const all = widths.reduce((sum, w) => sum + w + SPACE, -SPACE);
  if (all <= available) return widths.length;
  let used = MORE_WIDTH - SPACE;
  let count = 0;
  for (const w of widths) {
    used += w + SPACE;
    if (used > available) break;
    count++;
  }
  return count;
}

// WorklogGaps is the strip of days to fill. It stays one row: the newest days
// are in it and the ones that do not fit are in a menu at its end, so none is
// reached by scrolling. Every day is laid out so it can be measured, and the
// ones past the fold are hidden from everybody, not only clipped.
export function WorklogGaps({ gaps, target, lookbackDays, openDay, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(gaps.length);
  const short = (g: Gap) => (g.logged > 0 ? `${workDuration(target - g.logged)} short` : "nothing logged");
  // What the days say decides how wide they are.
  const said = gaps.map((g) => g.day + short(g)).join();

  useEffect(() => {
    const outer = box.current;
    const inner = row.current;
    if (!outer || !inner || typeof ResizeObserver === "undefined") return;
    // Observing reports once straight away, so this measures on arrival too.
    const ro = new ResizeObserver(() => {
      setFit(fitting(Array.from(inner.children, (c) => (c as HTMLElement).offsetWidth), outer.clientWidth));
    });
    ro.observe(outer);
    return () => ro.disconnect();
  }, [said]);

  const rest = gaps.slice(fit);
  const openInRest = rest.some((g) => g.day === openDay);

  return (
    <div className="worklog-gaps" role="group" aria-label="Days to fill">
      <span className="worklog-gaps-title">{`${plural(gaps.length, "workday", "workdays")} to fill`}</span>
      <span className="muted small">{`last ${lookbackDays} days`}</span>
      <div ref={box} className="worklog-gaps-fit">
        <div ref={row} className="worklog-gap-days">
          {gaps.map((g, i) => (
            <button
              key={g.day}
              type="button"
              className="btn worklog-gap"
              style={i < fit ? undefined : { visibility: "hidden" }}
              aria-pressed={openDay === g.day}
              onClick={() => onPick(g.day)}
            >
              <strong>{dayLabel(g.day)}</strong>
              {short(g)}
            </button>
          ))}
        </div>
        {rest.length > 0 && (
          <div className={`worklog-gaps-more${openInRest ? " worklog-gaps-more-open" : ""}`}>
            <Menu
              align="right"
              triggerClassName="btn worklog-gap"
              title="The other days to fill"
              label={openInRest
                ? `${dayLabel(openDay)}${rest.length > 1 ? `, +${rest.length - 1} more` : ""}`
                : `+${rest.length} more`}
              items={rest.map((g) => ({
                key: g.day,
                checked: g.day === openDay,
                label: <span className="worklog-gap-item"><strong>{dayLabel(g.day)}</strong><span>{short(g)}</span></span>,
                onClick: () => onPick(g.day),
              }))}
            />
          </div>
        )}
      </div>
    </div>
  );
}
