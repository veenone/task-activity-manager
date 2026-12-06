import { useState } from "react";
import { EventsOn, ExportContainerTests, ExportExecutionResults, errMsg } from "../../api";
import { useNotice } from "../useNotice";
import type { ContainerState } from "./useContainerState";

// useContainerExport writes the selected container to a workbook: a plan's or
// set's tests with their steps (#656, #657), or an execution's with its run and
// step results (#661). progress is non-null while an execution export runs.
export function useContainerExport(s: ContainerState) {
  const { kind, selected, setError, profileId } = s;
  const { notice } = useNotice();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  async function exportExecution() {
    const stop = EventsOn("export:progress", setProgress);
    setProgress({ done: 0, total: 0 });
    try {
      const { path, missing } = await ExportExecutionResults(profileId, selected);
      if (!path) return;
      const gaps = missing?.length ? ` Step results could not be read, and are missing for ${missing.join(", ")}.` : "";
      await notice({ title: "Export saved", message: gaps ? `${path}.${gaps}` : path });
    } finally {
      stop();
      setProgress(null);
    }
  }

  async function exportToExcel() {
    if (!selected) return;
    setError("");
    try {
      if (kind === "testexec") return await exportExecution();
      const path = await ExportContainerTests(profileId, selected);
      if (path) await notice({ title: "Export saved", message: path });
    } catch (e) {
      setError(errMsg(e));
    }
  }

  return { exportToExcel, exportProgress: progress };
}
