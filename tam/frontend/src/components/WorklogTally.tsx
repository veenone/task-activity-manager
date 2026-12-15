// The Worklog view's tally action: bring Jira level with the Confluence
// worklog pages after Jira's worklog feature is turned back on (#773).
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { errMsg, useConfirm, useNotice } from "@agile-suite/core";
import { TallyWorklogPages } from "../api";
import type { WorklogTallyResult } from "../api";
import { workDuration } from "../lib/format";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// tallyLines is the notice a finished tally shows: whether the two sides
// agree, the counts, and each entry Jira refused with its reason.
export function tallyLines(t: WorklogTallyResult): { title: string; message: string; tone: "info" | "error" } {
  const short = t.pageSeconds - t.jiraSeconds;
  const parts = [
    `${plural(t.onPage, "entry", "entries")} on the pages (${workDuration(t.pageSeconds)}).`,
    `${t.inJira} already in Jira, ${t.added} added, ${t.failed.length} refused.`,
    `Jira now holds ${workDuration(t.jiraSeconds)} of them.`,
  ];
  if (t.failed.length > 0) parts.push(`Refused: ${t.failed.join("; ")}.`);
  if (t.added > 0) parts.push("Sync to read the added entries.");
  return {
    title: short > 0 ? `Jira is ${workDuration(short)} short of the pages` : "The pages and Jira agree",
    message: parts.join(" "),
    tone: short > 0 ? "error" : "info",
  };
}

// WorklogTally is the button. It asks first, because the tally writes
// worklogs to Jira, then shows what it found and did.
export function WorklogTally({ profileId }: { profileId: string }) {
  const { confirm } = useConfirm();
  const { notice } = useNotice();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function run() {
    const go = await confirm({
      title: "Tally the worklog pages with Jira?",
      message: "Every entry on your Confluence worklog pages since the start of last year that Jira does not hold is added to Jira. The pages are left as they are.",
      confirmLabel: "Tally",
    });
    if (!go) return;
    setBusy(true);
    try {
      const done = await TallyWorklogPages(profileId);
      void client.invalidateQueries({ queryKey: [profileId] });
      await notice(tallyLines(done));
    } catch (e) {
      await notice({ title: "Could not tally the worklog pages", message: errMsg(e), tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className="btn" disabled={busy} title="Add to Jira the entries kept on Confluence while Jira's worklog feature was off" onClick={() => void run()}>
      {busy ? "Tallying" : "Tally with Jira"}
    </button>
  );
}
