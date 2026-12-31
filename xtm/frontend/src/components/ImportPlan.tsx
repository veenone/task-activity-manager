import type { ImportResult, ImportRowPlan } from "../api";

// ImportPlan is the part of the import validation that says what each
// imported test will do: create a test, update an existing one (and which
// fields and how many steps change), leave one unchanged (#658), or skip a row
// whose test is already here (#786).
export function ImportPlan({ result }: { result: ImportResult }) {
  const rows = result.rows ?? [];
  return (
    <>
      <p className={result.errors.length ? "warn-text" : "ok-text"}>{planSummary(result)}</p>
      {rows.length > 0 && (
        <ul className="commit-fail-list">
          {rows.slice(0, MAX_LISTED_ROWS).map((p) => (
            <li key={p.row}>{describePlan(p)}</li>
          ))}
        </ul>
      )}
    </>
  );
}

// The plan list stops here so a large sheet does not push the buttons away;
// the summary line still counts every row.
const MAX_LISTED_ROWS = 50;

function planSummary(r: ImportResult): string {
  const parts = [`${r.created} to create`];
  if ((r.updated ?? 0) > 0) parts.push(`${r.updated} to update`);
  if ((r.unchanged ?? 0) > 0) parts.push(`${r.unchanged} unchanged`);
  const present = (r.rows ?? []).filter((p) => p.action === "skip").length;
  if (present > 0) parts.push(`${present} already here`);
  if (r.errors.length > 0) parts.push(`${r.errors.length} skipped`);
  return `${parts.join(", ")}.`;
}

// describePlan renders one row's plan, e.g.
// "row 2: update QA-1 (Priority; steps: 1 added, 2 removed)".
function describePlan(p: ImportRowPlan): string {
  if (p.action === "create") return `row ${p.row}: create ${p.summary}`;
  if (p.action === "skip") return `row ${p.row}: skip, ${p.key} is already here`;
  if (p.action === "unchanged") return `row ${p.row}: ${p.key} unchanged`;
  const steps = [
    p.stepsAdded > 0 ? `${p.stepsAdded} added` : "",
    p.stepsChanged > 0 ? `${p.stepsChanged} changed` : "",
    p.stepsRemoved > 0 ? `${p.stepsRemoved} removed` : "",
  ].filter(Boolean);
  const details = [
    (p.fields ?? []).join(", "),
    steps.length > 0 ? `steps: ${steps.join(", ")}` : "",
  ].filter(Boolean);
  return `row ${p.row}: update ${p.key} (${details.join("; ")})`;
}
