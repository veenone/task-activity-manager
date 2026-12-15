import { useRef } from "react";
import type { KeyboardEvent } from "react";

export type WorklogTab = "mine" | "team";

export const worklogTabId = (t: WorklogTab) => `worklog-tab-${t}`;
export const WORKLOG_PANEL_ID = "worklog-panel";

// WorklogTabs gives a team leader two weeks to read: their own, and the
// team's. They were one row of the screen before, the team's entries a column
// squeezed between the grid and the day panel, and neither had room.
//
// members is null until the team has been read, so the tab does not claim
// a team of none while it loads.
//
// A tablist with a roving tabindex, the pattern EpicsTabs and ReportTabs use.
export function WorklogTabs({ current, onSelect, members }: { current: WorklogTab; onSelect: (t: WorklogTab) => void; members: number | null }) {
  const refs = useRef<Partial<Record<WorklogTab, HTMLButtonElement | null>>>({});
  const tabs: { id: WorklogTab; label: string; name: string }[] = [
    { id: "mine", label: "My week", name: "My week" },
    { id: "team", label: "Team", name: members === null ? "Team" : `Team, ${members} members` },
  ];

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next: WorklogTab = current === "mine" ? "team" : "mine";
    onSelect(next);
    refs.current[next]?.focus();
  }

  return (
    <div className="richfield-tabs worklog-tabs" role="tablist" aria-label="Whose week">
      {tabs.map((t) => (
        <button
          key={t.id}
          ref={(el) => {
            refs.current[t.id] = el;
          }}
          type="button"
          role="tab"
          id={worklogTabId(t.id)}
          className="richfield-tab"
          aria-label={t.name}
          aria-selected={current === t.id}
          aria-controls={WORKLOG_PANEL_ID}
          tabIndex={current === t.id ? 0 : -1}
          onClick={() => onSelect(t.id)}
          onKeyDown={onKeyDown}
        >
          {t.label}
          {t.id === "team" && members !== null && <span className="epics-tab-count">{members}</span>}
        </button>
      ))}
    </div>
  );
}
