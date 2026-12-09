import type { ChildExecRun } from "../../api";
import { ExecRunCells } from "./RunCells";

// ChildRunRows are the runs of a parent execution's child executions (#688),
// drawn under its own rows when "Including child executions" is chosen. They
// line up with the member table's columns but edit nothing: a result, a
// defect or a remark is changed on the child's own card, which the execution
// key under the test opens.
export function ChildRunRows({ runs, activeFixVersion, onOpen }: { runs: ChildExecRun[]; activeFixVersion: string; onOpen: (execKey: string) => void }) {
  return (
    <>
      {runs.map((r) => (
        <tr key={`${r.execKey}:${r.testKey}`} className="child-run-row">
          <td className="board-check-col" />
          <td className="mono">
            {r.testKey}
            <button className="child-run-exec" onClick={() => onOpen(r.execKey)} title={`Open ${r.execKey}: ${r.execSummary}`}>
              in {r.execKey}
            </button>
          </td>
          <td>{r.summary}</td>
          <td>{r.status || "(none)"}</td>
          <td>
            {r.runStatus ? (
              <span className={`run-badge run-${r.runStatus.toLowerCase()}`}>{r.runStatus}</span>
            ) : (
              <span className="muted">not run</span>
            )}
          </td>
          <ExecRunCells run={r} activeFixVersion={activeFixVersion} />
          <td className="muted">{(r.defects ?? []).join(", ") || "(none)"}</td>
          <td className="muted">{r.comment || "(none)"}</td>
          <td />
        </tr>
      ))}
    </>
  );
}
