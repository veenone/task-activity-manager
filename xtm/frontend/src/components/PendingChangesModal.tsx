import { useState } from "react";
import type {
  PendingChange,
  CommitResult,
  ConflictDecision,
} from "../api";
import { useConfirm } from "./useConfirm";
import { Modal } from "./Modal";
import { CommitProgress } from "./CommitProgress";
import { formatComponentsValue } from "../lib/components";
import { discardAsksFirst } from "../lib/pendingDiscard";

// committedItems is "5 tests", or "7 items (5 tests, 2 new folders)" when a
// commit pushed more than one kind.
function committedItems(r: CommitResult): string {
  const parts = (r.counts ?? []).map((c) => `${c.count} ${c.kind}${c.count === 1 ? "" : "s"}`);
  return parts.length === 1 ? parts[0] : `${r.succeeded.length} items (${parts.join(", ")})`;
}

interface Props {
  changes: PendingChange[];
  onDiscard: (id: number) => Promise<void> | void;
  onDiscardAll: () => Promise<void> | void;
  onCommit: () => Promise<void> | void;
  onCommitIds: (ids: number[]) => Promise<void> | void;
  onJumpTo: (testKey: string) => void;
  // Opens a Test Execution: a child-execution change is keyed by its parent
  // execution, which onJumpTo would look up as a test (#688).
  onOpenExecution?: (execKey: string) => void;
  onResolveOverride: (testKey: string, remoteVersion: string) => void;
  onResolveKeepRemote: (testKey: string) => void;
  onResolveMerge: (
    testKey: string,
    remoteVersion: string,
    decisions: ConflictDecision[],
  ) => void;
  onResolveRecreate: (testKey: string) => void;
  onClose: () => void;
  committing: boolean;
  lastResult: CommitResult | null;
}

export function PendingChangesModal({
  changes,
  onDiscard,
  onDiscardAll,
  onCommit,
  onCommitIds,
  onJumpTo,
  onOpenExecution,
  onResolveOverride,
  onResolveKeepRemote,
  onResolveMerge,
  onResolveRecreate,
  onClose,
  committing,
  lastResult,
}: Props) {
  const { confirm } = useConfirm();
  // Per-field resolution choice, keyed by the pending-change id. Defaults to
  // "mine" until the user picks otherwise.
  const [choices, setChoices] = useState<Record<number, "mine" | "theirs">>({});
  const choiceFor = (id: number): "mine" | "theirs" => choices[id] ?? "mine";
  const setChoice = (id: number, v: "mine" | "theirs") =>
    setChoices((prev) => ({ ...prev, [id]: v }));

  // commitItem commits only this one row. The backend re-bases the Test's other
  // pending edits onto the new remote version afterward, so committing a single
  // item doesn't make the rest conflict.
  function commitItem(c: PendingChange) {
    onCommitIds([c.id]);
  }

  // discardAll confirms first — it reverts every uncommitted edit and can't be
  // undone. Uses the in-app themed confirm, not the bare window.confirm().
  async function discardAll() {
    const ok = await confirm({
      title: "Discard all pending changes?",
      message: `This reverts all ${changes.length} uncommitted edit${
        changes.length === 1 ? "" : "s"
      } and cannot be undone.`,
      confirmLabel: "Discard all",
      danger: true,
    });
    if (ok) onDiscardAll();
  }

  // discardRow asks first only for a row that creates something: that row is
  // the whole draft, and nothing else holds a copy of it (#535).
  async function discardRow(c: PendingChange, field: string, after: string) {
    if (discardAsksFirst(c.entityType)) {
      const ok = await confirm({
        title: `Discard this ${field}?`,
        message: `"${after || c.entityKey}" exists only in this list, so discarding it cannot be undone.`,
        confirmLabel: "Discard",
        danger: true,
      });
      if (!ok) return;
    }
    onDiscard(c.id);
  }

  const hasResult =
    lastResult &&
    (lastResult.succeeded.length > 0 ||
      lastResult.conflicted.length > 0 ||
      lastResult.failed.length > 0);

  return (
    <>
    <Modal
      onClose={onClose}
      className="modal pending-modal"
      labelledBy="pending-changes-title"
    >
        <div className="pending-head">
          <h2 id="pending-changes-title">
            Pending changes ({changes.length})
          </h2>
          <button className="btn btn-ghost" onClick={onClose} title="Close" aria-label="Close">
            ✕
          </button>
        </div>

        <CommitProgress committing={committing} />

        {hasResult && (
          <div className="commit-result">
            {lastResult!.succeeded.length > 0 && (
              <p className="ok-text" role="status">
                <span aria-hidden="true">✓</span> Committed {committedItems(lastResult!)} to Jira.
              </p>
            )}
            {lastResult!.conflicted.length > 0 && (
              <div className="conflict-text">
                <p role="alert">
                  <strong>
                    Conflict{lastResult!.conflicted.length === 1 ? "" : "s"} (
                    {lastResult!.conflicted.length})
                  </strong>
                  : someone changed {lastResult!.conflicted.length === 1 ? "this test" : "these tests"} in
                  Jira too. Non-overlapping edits were merged automatically. The
                  fields below changed on both sides, so pick which one wins.
                </p>
                <ul className="conflict-list">
                  {lastResult!.conflicted.map((c, i) => (
                    <li key={i} className="conflict-card">
                      <div className="conflict-card-head">
                        <button
                          className="link-btn mono"
                          onClick={() => onJumpTo(c.testKey)}
                          title="Open this test"
                        >
                          {c.testKey}
                        </button>{" "}
                        {c.testSummary && (
                          <span className="muted">{c.testSummary}</span>
                        )}
                      </div>

                      {c.remoteDeleted ? (
                        <div className="conflict-deleted">
                          <span>
                            This test was <strong>deleted in Jira</strong>, so your
                            local edits can&apos;t be pushed.
                          </span>
                          <span className="conflict-row-actions">
                            <button
                              className="btn btn-primary"
                              disabled={committing}
                              onClick={() => onResolveRecreate(c.testKey)}
                              title="Create a new test from your local edits"
                            >
                              Recreate as new
                            </button>
                            <button
                              className="btn"
                              disabled={committing}
                              onClick={() => onResolveKeepRemote(c.testKey)}
                            >
                              Discard my changes
                            </button>
                          </span>
                        </div>
                      ) : c.fields && c.fields.length > 0 ? (
                        <>
                          <div className="conflict-merge-bar">
                            <span className="conflict-merge-quick">
                              <button
                                className="link-btn"
                                onClick={() =>
                                  c.fields.forEach((f) =>
                                    setChoice(f.pendingId, "mine"),
                                  )
                                }
                              >
                                All mine
                              </button>
                              <button
                                className="link-btn"
                                onClick={() =>
                                  c.fields.forEach((f) =>
                                    setChoice(f.pendingId, "theirs"),
                                  )
                                }
                              >
                                All theirs
                              </button>
                            </span>
                          </div>
                          <table aria-label="Conflicting fields" className="conflict-table">
                            <thead>
                              <tr>
                                <th scope="col">Field</th>
                                <th scope="col">Theirs (remote)</th>
                                <th scope="col">Mine (local)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {c.fields.map((f) => (
                                <tr key={f.pendingId}>
                                  <td className="conflict-field-label">
                                    {f.label}
                                  </td>
                                  <td
                                    className={
                                      choiceFor(f.pendingId) === "theirs"
                                        ? "conflict-pick conflict-pick-on"
                                        : "conflict-pick"
                                    }
                                  >
                                    <label>
                                      <input
                                        type="radio"
                                        name={`c-${f.pendingId}`}
                                        checked={
                                          choiceFor(f.pendingId) === "theirs"
                                        }
                                        onChange={() =>
                                          setChoice(f.pendingId, "theirs")
                                        }
                                      />
                                      <span className="conflict-val">
                                        {f.remote || (
                                          <em className="muted">(empty)</em>
                                        )}
                                      </span>
                                    </label>
                                  </td>
                                  <td
                                    className={
                                      choiceFor(f.pendingId) === "mine"
                                        ? "conflict-pick conflict-pick-on"
                                        : "conflict-pick"
                                    }
                                  >
                                    <label>
                                      <input
                                        type="radio"
                                        name={`c-${f.pendingId}`}
                                        checked={
                                          choiceFor(f.pendingId) === "mine"
                                        }
                                        onChange={() =>
                                          setChoice(f.pendingId, "mine")
                                        }
                                      />
                                      <span className="conflict-val">
                                        {f.mine || (
                                          <em className="muted">(empty)</em>
                                        )}
                                      </span>
                                    </label>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <div className="conflict-row-actions">
                            <button
                              className="btn btn-primary"
                              disabled={committing}
                              onClick={() =>
                                onResolveMerge(
                                  c.testKey,
                                  c.remoteVersion,
                                  c.fields.map((f) => ({
                                    pendingId: f.pendingId,
                                    entityType: f.entityType,
                                    entityKey: f.entityKey,
                                    field: f.field,
                                    choice: choiceFor(f.pendingId),
                                    remoteValue: f.remote,
                                  })),
                                )
                              }
                              title="Apply your choices and re-commit"
                            >
                              Resolve &amp; re-commit
                            </button>
                            <button
                              className="btn"
                              disabled={committing}
                              onClick={() => onResolveKeepRemote(c.testKey)}
                              title="Discard all my edits for this test"
                            >
                              Discard mine
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="conflict-row-actions">
                          <span className="muted">
                            yours from{" "}
                            <code className="conflict-ts">{c.baseVersion}</code> ·
                            remote now{" "}
                            <code className="conflict-ts">
                              {c.remoteVersion}
                            </code>
                          </span>
                          <button
                            className="btn"
                            disabled={committing}
                            onClick={() =>
                              onResolveOverride(c.testKey, c.remoteVersion)
                            }
                          >
                            Keep mine
                          </button>
                          <button
                            className="btn"
                            disabled={committing}
                            onClick={() => onResolveKeepRemote(c.testKey)}
                          >
                            Keep remote
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {lastResult!.failed.length > 0 && (
              <div className="error-text" role="alert">
                <p>
                  Failed ({lastResult!.failed.length}). These changes remain
                  in pending:
                </p>
                <ul className="commit-fail-list">
                  {lastResult!.failed.map((f, i) => (
                    <li key={i}>
                      {f.testKey && (
                        <span className="mono">{f.testKey}: </span>
                      )}
                      {f.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {changes.length === 0 ? (
          <p className="muted pending-empty">No pending changes.</p>
        ) : (
          <div className="pending-table-wrap">
            <table aria-label="Pending changes" className="pending-table">
              <thead>
                <tr>
                  <th scope="col">Test</th>
                  <th scope="col">Field</th>
                  <th scope="col">Before</th>
                  <th scope="col">After</th>
                  <th scope="col" />
                </tr>
              </thead>
              <tbody>
                {changes.map((c) => {
                  // Step entity_keys are "<testKey>:<xrayID>"; route the
                  // jump-to action to the parent test and label the row so
                  // the modal makes clear which kind of step change this is
                  // (edit / add / delete).
                  const isStepLike =
                    c.entityType.startsWith("test_step") ||
                    c.entityType === "custom_field";
                  const hasStepID = isStepLike && c.entityKey.includes(":");
                  const suffixLabel =
                    c.entityType === "custom_field" ? "field" : "step";
                  // test_run keys are "<execKey>:<testKey>" — jump to the test
                  // and show the execution as context.
                  const isRun = c.entityType === "test_run";
                  const parentKey = isRun
                    ? c.entityKey.substring(c.entityKey.indexOf(":") + 1)
                    : hasStepID
                      ? c.entityKey.split(":")[0]
                      : c.entityKey;
                  const stepID = hasStepID
                    ? c.entityKey.substring(c.entityKey.indexOf(":") + 1)
                    : "";
                  const runExec = isRun ? c.entityKey.split(":")[0] : "";
                  const isExecChild = c.entityType.startsWith("exec_child_");
                  const { field, before, after } = describeChange(c);
                  return (
                    <tr key={c.id}>
                      <td>
                        {isExecChild && !onOpenExecution ? (
                          <span className="mono">{parentKey}</span>
                        ) : (
                          <button
                            className="link-btn mono"
                            onClick={() => (isExecChild ? onOpenExecution?.(parentKey) : onJumpTo(parentKey))}
                            title={isExecChild ? "Open this execution" : "Open this test"}
                          >
                            {parentKey}
                          </button>
                        )}
                        {hasStepID && (
                          <span className="muted step-suffix">
                            {` · ${suffixLabel} `}
                            <span className="mono">{stepID}</span>
                          </span>
                        )}
                        {isRun && (
                          <span className="muted step-suffix">
                            {` · in `}
                            <span className="mono">{runExec}</span>
                          </span>
                        )}
                      </td>
                      <td>{field}</td>
                      <td className="pending-before">
                        {truncate(before, 100)}
                      </td>
                      <td className="pending-after">
                        {truncate(after, 100)}
                      </td>
                      <td className="pending-row-actions">
                        <button
                          className="btn btn-primary"
                          onClick={() => commitItem(c)}
                          disabled={committing}
                          title="Commit just this item to Jira"
                          aria-label={`Commit ${field} on ${parentKey}`}
                        >
                          Commit
                        </button>
                        <button
                          className="btn"
                          onClick={() => void discardRow(c, field, after)}
                          disabled={committing}
                          aria-label={`Discard ${field} on ${parentKey}`}
                        >
                          Discard
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="pending-actions">
          <p className="muted pending-footnote-inline">
            Successful commits leave this list; failures and conflicts stay
            and can be retried or discarded.
          </p>
          <button
            className="btn btn-danger"
            onClick={discardAll}
            disabled={committing || changes.length === 0}
            title="Revert every pending change"
          >
            Discard all
          </button>
          <button
            className="btn btn-primary"
            onClick={onCommit}
            disabled={committing || changes.length === 0}
          >
            {committing
              ? "Committing…"
              : changes.length === 1
                ? "Commit 1 change"
                : `Commit ${changes.length} changes`}
          </button>
        </div>
    </Modal>
    </>
  );
}

// describeChange renders a pending row's field label and before/after for the
// table. Structural step ops (add / delete) carry the step as JSON in one
// column; we surface the action text so the row reads sensibly instead of
// dumping raw JSON.
function describeChange(c: PendingChange): {
  field: string;
  before: string;
  after: string;
} {
  switch (c.entityType) {
    case "test_case":
      if (c.field === "components") {
        return {
          field: "components",
          before: formatComponentsValue(c.beforeVal),
          after: formatComponentsValue(c.afterVal),
        };
      }
      return { field: c.field, before: c.beforeVal, after: c.afterVal };
    case "test_step":
      return { field: `step:${c.field}`, before: c.beforeVal, after: c.afterVal };
    case "test_step_add": {
      const called = calledTestKeyOf(c.afterVal);
      return {
        field: "step: new",
        before: "",
        after: called ? `calls ${called}` : stepAction(c.afterVal),
      };
    }
    case "test_step_delete":
      return { field: "step: delete", before: stepAction(c.beforeVal), after: "" };
    case "test_step_order":
      return {
        field: "steps: reorder",
        before: orderSummary(c.beforeVal),
        after: orderSummary(c.afterVal),
      };
    case "test_membership_add":
      return {
        field: "allocate",
        before: "",
        after: membershipSummary(c.afterVal),
      };
    case "test_membership_remove":
      return {
        field: "deallocate",
        before: membershipSummary(c.afterVal),
        after: "",
      };
    case "exec_child_add":
      return { field: "add child executions", before: "", after: `holds ${memberKeys(c.afterVal)}` };
    case "exec_child_remove":
      return { field: "remove child executions", before: `holds ${memberKeys(c.afterVal)}`, after: "" };
    case "test_container_add":
      return {
        field: "new container",
        before: "",
        after: containerSummary(c.afterVal),
      };
    case "test_dataset":
      return {
        field: "dataset",
        before: datasetSummary(c.beforeVal),
        after: datasetSummary(c.afterVal),
      };
    case "precondition_set":
      return {
        field: "preconditions",
        before: keyCountSummary(c.beforeVal, "precondition"),
        after: keyCountSummary(c.afterVal, "precondition"),
      };
    case "requirement_set": {
      let beforeN = 0;
      try {
        beforeN = (JSON.parse(c.beforeVal) as unknown[]).length;
      } catch {
        beforeN = 0;
      }
      return {
        field: "requirements",
        before: `${beforeN} linked`,
        after: keyCountSummary(c.afterVal, "requirement"),
      };
    }
    case "precondition_add":
      return {
        field: "new precondition",
        before: "",
        after: stepActionLike(c.afterVal, "summary"),
      };
    case "precondition_edit":
      return {
        field: `precondition:${c.field}`,
        before: c.beforeVal,
        after: c.afterVal,
      };
    case "requirement_edit":
      return {
        field: `requirement:${c.field}`,
        before: c.beforeVal,
        after: c.afterVal,
      };
    case "requirement_delete":
      return {
        field: "delete requirement",
        before: stepActionLike(c.beforeVal, "summary"),
        after: "",
      };
    case "custom_field":
      return { field: "custom field", before: c.beforeVal, after: c.afterVal };
    case "test_create":
      return {
        field: "new test",
        before: "",
        after: stepActionLike(c.afterVal, "summary"),
      };
    case "bug_create":
      return { field: "new bug", before: "", after: stepActionLike(c.afterVal, "summary") };
    case "test_review":
      return {
        field: "review",
        before: stepActionLike(c.beforeVal, "verdict"),
        after: stepActionLike(c.afterVal, "verdict"),
      };
    case "issue_comment":
      return { field: "comment", before: "", after: c.afterVal };
    case "test_run":
      return { field: "run result", before: c.beforeVal, after: c.afterVal };
    case "folder_create":
      return { field: "new folder", before: "", after: c.entityKey };
    case "folder_rename":
      return { field: "rename folder", before: "", after: c.entityKey };
    case "folder_delete":
      return { field: "delete folder", before: c.entityKey, after: "" };
    case "container_edit":
      return { field: "rename container", before: c.beforeVal, after: c.afterVal };
    case "container_delete":
      return {
        field: "delete container",
        before: stepActionLike(c.beforeVal, "summary"),
        after: "",
      };
    default:
      return { field: c.field, before: c.beforeVal, after: c.afterVal };
  }
}

// membershipSummary renders an allocation payload ({kind, members}) as
// "N tests" so the pending row reads clearly instead of showing raw JSON.
function membershipSummary(json: string): string {
  try {
    const p = JSON.parse(json) as { members?: string[] };
    const n = p.members?.length ?? 0;
    return `${n} ${n === 1 ? "test" : "tests"}`;
  } catch {
    return json;
  }
}

// memberKeys lists the keys of a membership payload, for child executions,
// where a count would not say which ones.
function memberKeys(json: string): string {
  try {
    return ((JSON.parse(json) as { members?: string[] }).members ?? []).join(", ");
  } catch {
    return json;
  }
}

// containerSummary renders a create-container payload ({kind, summary,
// members}) as 'summary (N tests)'.
function containerSummary(json: string): string {
  try {
    const p = JSON.parse(json) as { summary?: string; members?: string[] };
    const n = p.members?.length ?? 0;
    return `${p.summary ?? ""} (${n} ${n === 1 ? "test" : "tests"})`;
  } catch {
    return json;
  }
}

// orderSummary renders a step-order JSON array as a compact "N steps: a → b →
// …" line so the reorder row reads at a glance.
function orderSummary(json: string): string {
  try {
    const ids = JSON.parse(json) as string[];
    return `${ids.length} steps: ${ids.join(" → ")}`;
  } catch {
    return json;
  }
}

// calledTestKeyOf returns a step snapshot's called-test key, or "" when it's a
// normal manual step (or older data without the field).
function calledTestKeyOf(json: string): string {
  try {
    const o = JSON.parse(json) as { calledTestKey?: string };
    return typeof o.calledTestKey === "string" ? o.calledTestKey : "";
  } catch {
    return "";
  }
}

// stepAction pulls the human-readable action out of a step JSON snapshot,
// falling back to the raw string if it isn't the expected shape.
function stepAction(json: string): string {
  try {
    const s = JSON.parse(json) as { action?: string };
    return s.action ?? "";
  } catch {
    return json;
  }
}

// datasetSummary sizes a journalled dataset rather than printing it. The row
// carries the whole table as JSON, which in a table cell is unreadable and
// pushes every other column off screen (#277 W1).
function datasetSummary(json: string): string {
  try {
    const ds = JSON.parse(json) as { parameters?: unknown[]; rows?: unknown[] };
    const params = ds.parameters?.length ?? 0;
    if (params === 0) return "none";
    const rows = ds.rows?.length ?? 0;
    return `${params} parameter${params === 1 ? "" : "s"}, ${rows} row${rows === 1 ? "" : "s"}`;
  } catch {
    return json;
  }
}

// keyCountSummary renders a JSON key-list as "N <noun>(s)".
function keyCountSummary(json: string, noun: string): string {
  try {
    const keys = JSON.parse(json) as string[];
    const n = keys.length;
    return `${n} ${noun}${n === 1 ? "" : "s"}`;
  } catch {
    return json;
  }
}

// stepActionLike pulls a named string field out of a JSON object payload,
// falling back to the raw string.
function stepActionLike(json: string, field: string): string {
  try {
    const o = JSON.parse(json) as Record<string, unknown>;
    const v = o[field];
    return typeof v === "string" ? v : json;
  } catch {
    return json;
  }
}

function truncate(s: string, n: number): string {
  if (!s) return "";
  if (s.length <= n) return s;
  return s.slice(0, n) + "…";
}
