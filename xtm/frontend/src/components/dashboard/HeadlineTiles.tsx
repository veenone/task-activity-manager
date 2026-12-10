import type { Statistics } from "../../api";
import type { DashboardTarget } from "./targets";

// HeadlineTiles is the row the dashboard opens with: how many tests there
// are, how many have run, how many requirements pass, and what is waiting to
// be committed. Each tile is a button that opens the list behind it.

interface Tile {
  value: string;
  label: string;
  target: DashboardTarget;
  accent?: boolean;
}

function tiles(stats: Statistics): Tile[] {
  const total = stats.total.toLocaleString();
  const ran = stats.total > 0 ? Math.round((stats.executedTests / stats.total) * 100) : 0;
  const requirements = stats.byCoverage.reduce((n, b) => n + b.count, 0);
  const passed = stats.byCoverage.find((b) => b.label === "PASSED")?.count ?? 0;
  const out: Tile[] = [
    { value: total, label: "Tests", target: "tests" },
    { value: `${stats.executedTests.toLocaleString()} of ${total}`, label: `Executed (${ran}%)`, target: "plans" },
  ];
  if (requirements > 0) {
    out.push({
      value: `${passed.toLocaleString()} of ${requirements.toLocaleString()}`,
      label: "Requirements passed",
      target: "requirements",
    });
  }
  out.push({
    value: stats.pendingChanges.toLocaleString(),
    label: "Pending changes",
    target: "pending",
    accent: stats.pendingChanges > 0,
  });
  return out;
}

export function HeadlineTiles({ stats, onOpen }: { stats: Statistics; onOpen: (t: DashboardTarget) => void }) {
  return (
    <ul className="stat-tiles" aria-label="Headline figures">
      {tiles(stats).map((t) => (
        <li key={t.label}>
          <button
            type="button"
            className={`stat-tile${t.accent ? " stat-tile-accent" : ""}`}
            onClick={() => onOpen(t.target)}
          >
            <span className="stat-tile-value">{t.value}</span>{" "}
            <span className="stat-tile-label">{t.label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
