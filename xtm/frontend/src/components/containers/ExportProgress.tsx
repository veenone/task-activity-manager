import { ProgressBar } from "@agile-suite/core";

// ExportProgress follows an execution export, which costs a call per test whose
// step results are not cached (#661).
export function ExportProgress({ done, total }: { done: number; total: number }) {
  const text = total === 0 ? "Starting the export" : `Reading results: ${done} of ${total} tests`;
  return (
    <div className="commit-progress">
      <ProgressBar value={done} max={total} label="Export progress" valueText={text} tone="progress" />
      <p className="muted commit-progress-text">{text}</p>
    </div>
  );
}
