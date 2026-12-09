import type { Bucket, RunRollup } from "../../api";
import { RunBadge } from "./RunCells";

// rollupBuckets turns a roll-up into the result buckets a RunBar or the badges
// draw, in the usual order and without empty ones.
export function rollupBuckets(r: RunRollup): Bucket[] {
  return (
    [
      ["PASS", r.passed],
      ["FAIL", r.failed],
      ["EXECUTING", r.executing],
      ["ABORTED", r.aborted],
      ["BLOCKED", r.blocked],
      ["(not run)", r.notRun],
    ] as const
  )
    .filter(([, n]) => n > 0)
    .map(([label, count]) => ({ label, count }));
}

// ConsolidatedResults is the card's "Consolidated results across N
// executions" line: a plan's or set's tests across every execution, or an
// execution's tests across itself and every execution under it (#688).
export function ConsolidatedResults({ rollup, kindLabel, nested, onPick }: { rollup: RunRollup; kindLabel: string; nested: boolean; onPick: (status: string) => void }) {
  const runs = `${rollup.execCount} Test Execution${rollup.execCount === 1 ? "" : "s"}`;
  const scope = nested
    ? `Each test in this execution or in the executions under it gets one combined result across the ${runs} that ran it. `
    : `Each test in this ${kindLabel} gets one combined result across the ${runs} that ran it. `;
  return (
    <div className="container-rollup">
      <span
        className="container-rollup-label"
        title={
          scope +
          `The worst result wins, so any FAIL makes the test FAIL overall. These badges count ` +
          `tests by that combined result; "(not run)" means no execution has recorded a result yet. ` +
          `Click a badge to see which tests are behind it.`
        }
      >
        Consolidated results across {rollup.execCount} execution{rollup.execCount === 1 ? "" : "s"}
        <span className="rollup-info" aria-hidden="true">ⓘ</span>
      </span>
      <div className="board-counts">
        {rollupBuckets(rollup).map((b) => (
          <RunBadge key={b.label} status={b.label} count={b.count} onPick={() => onPick(b.label)} pickHint="See the tests behind this result" />
        ))}
      </div>
    </div>
  );
}
