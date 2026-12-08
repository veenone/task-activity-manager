import { useState } from "react";
import { JiraStatus } from "@agile-suite/core";
import { AddExecChildren, RemoveExecChildren, errMsg } from "../../api";
import type { Capabilities, Container } from "../../api";
import { useExecChildLinkType, useExecChildren } from "../../queries/containers";
import { MultiAddSelect } from "../MultiAddSelect";
import { RunBar } from "./RunCells";
import { rollupBuckets } from "./ConsolidatedResults";

// useExecNesting says whether the selected Test Execution can hold other
// executions (an Xray profile with a link type picked, #688) and loads its
// children. Off for Zephyr and Kiwi, whose backends do not declare it.
export function useExecNesting(profileId: string, selected: string, kind: string, caps: Capabilities) {
  const possible = kind === "testexec" && caps.supportsExecChildren;
  const linkType = useExecChildLinkType(profileId, possible).data ?? "";
  const on = possible && linkType !== "";
  const children = useExecChildren(profileId, selected, on).data ?? [];
  return { on, children };
}

// ChildExecutions is the card's list of child executions: each with its own
// results, opened on click, removed with its ✕, and added from a picker of the
// synced executions. Both go through the pending-change journal and reach Jira
// as issue links on commit.
export function ChildExecutions({
  profileId,
  parentKey,
  execs,
  onOpen,
  onChanged,
}: {
  profileId: string;
  parentKey: string;
  execs: Container[];
  onOpen: (key: string) => void;
  onChanged: () => void;
}) {
  const query = useExecChildren(profileId, parentKey, true);
  const children = query.data ?? [];
  const [message, setMessage] = useState("");

  async function run(change: () => Promise<{ refused: { reason: string }[] }>) {
    setMessage("");
    try {
      const res = await change();
      setMessage(res.refused.map((r) => r.reason).join(" "));
      await query.refetch();
      onChanged();
    } catch (e) {
      setMessage(errMsg(e));
    }
  }

  const options = execs
    .filter((c) => c.key !== parentKey && !children.some((ch) => ch.key === c.key))
    .map((c) => ({ value: c.key, label: `${c.key}: ${c.summary}` }));

  return (
    <div className="child-execs">
      <span className="container-env-label">Child executions</span>
      {children.length === 0 ? (
        <span className="muted">None</span>
      ) : (
        <ul className="container-bugs-list child-execs-list">
          {children.map((c) => (
            <li key={c.key} className="container-bug">
              <button className="mono container-bug-key" onClick={() => onOpen(c.key)} title={`Open ${c.key}`}>
                {c.key}
              </button>
              <span className="container-bug-summary">{c.summary}</span>
              {c.status && <JiraStatus status={c.status} className="container-bug-status" />}
              <span className="child-execs-runbar">
                {c.rollup.total > 0 ? <RunBar counts={rollupBuckets(c.rollup)} /> : <span className="muted">No tests</span>}
              </span>
              <button
                className="btn btn-ghost pre-remove"
                onClick={() => run(() => RemoveExecChildren(profileId, parentKey, [c.key]))}
                title={`Remove ${c.key} from this execution`}
                aria-label={`Remove ${c.key} from this execution`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="pre-add">
        <MultiAddSelect
          placeholder="+ Add child execution…"
          title="Add child execution"
          options={options}
          onAdd={(keys) => run(() => AddExecChildren(profileId, parentKey, keys))}
        />
      </div>
      {message && <div className="error-text">{message}</div>}
    </div>
  );
}
