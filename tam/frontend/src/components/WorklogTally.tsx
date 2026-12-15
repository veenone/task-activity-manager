// The Worklog view's tally action: bring Jira level with the Confluence
// worklog pages after Jira's worklog feature is turned back on (#773).
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { errMsg, useConfirm, useNotice } from "@agile-suite/core";
import { TallyWorklogPages } from "../api";
import type { LoggedWork, WorklogTallyResult } from "../api";
import { plural, workDuration } from "../lib/format";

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
  if (t.missing.length > 0) parts.push(`${plural(t.missing.length, "entry", "entries")} changed on the pages after the list was shown and were left out. Tally again to see them.`);
  if (t.added > 0) parts.push("Sync to read the added entries.");
  return {
    title: short > 0 ? `Jira is ${workDuration(short)} short of the pages` : "The pages and Jira agree",
    message: parts.join(" "),
    tone: short > 0 ? "error" : "info",
  };
}

// entryLine is one entry as the question lists it: what Jira will be sent.
// The day carries its year, because the tally reaches into last year.
function entryLine(e: LoggedWork): string {
  const what = `${e.key}, ${e.log.started.slice(0, 10)}, ${workDuration(e.log.seconds)}`;
  return e.log.comment ? `${what}: ${e.log.comment}` : what;
}

// TallyQuestion is the body of the question: every entry that would be added,
// none left out, since anyone who can edit the pages can put one there.
function TallyQuestion({ preview }: { preview: WorklogTallyResult }) {
  return (
    <>
      <p>These are on your Confluence worklog pages and not in Jira. They are added to Jira under your name. The pages are left as they are.</p>
      <ul className="worklog-tally-list">
        {preview.missing.map((e, i) => <li key={i}>{entryLine(e)}</li>)}
      </ul>
      {preview.failed.length > 0 && <p>Cannot be added: {preview.failed.join("; ")}.</p>}
    </>
  );
}

// WorklogTally is the button. It reads both sides, lists what it would add,
// and writes to Jira only the entries listed, once the reader agrees.
export function WorklogTally({ profileId }: { profileId: string }) {
  const { confirm } = useConfirm();
  const { notice } = useNotice();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const preview = await TallyWorklogPages(profileId, []);
      if (preview.missing.length === 0) {
        await notice(tallyLines(preview));
        return;
      }
      const go = await confirm({
        title: `Add ${plural(preview.missing.length, "entry", "entries")} to Jira?`,
        message: <TallyQuestion preview={preview} />,
        confirmLabel: "Add to Jira",
        danger: false,
      });
      if (!go) return;
      const done = await TallyWorklogPages(profileId, preview.missing);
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
