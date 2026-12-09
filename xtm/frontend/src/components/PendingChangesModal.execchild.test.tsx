import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PendingChangesModal } from "./PendingChangesModal";
import type { PendingChange } from "../api";

vi.mock("./useConfirm", () => ({
  useConfirm: () => ({ confirm: vi.fn(async () => true) }),
}));

// A queued child execution is keyed by its parent execution, which is not a
// test: its key opens the execution, and the row says what it will hold (#688).
describe("PendingChangesModal child executions", () => {
  it("opens the parent execution rather than a test, and says what it holds", async () => {
    const onJumpTo = vi.fn();
    const onOpenExecution = vi.fn();
    const change = {
      id: 7,
      entityType: "exec_child_add",
      entityKey: "QA-1",
      field: "members",
      beforeVal: "",
      afterVal: '{"kind":"testexec","members":["QA-2","QA-3"]}',
      baseVersion: "",
      createdAt: "2026-12-08T00:00:00Z",
      transitionFields: "",
    } as PendingChange;
    render(
      <PendingChangesModal
        changes={[change]}
        onDiscard={vi.fn()}
        onDiscardAll={vi.fn()}
        onCommit={vi.fn()}
        onCommitIds={vi.fn()}
        onJumpTo={onJumpTo}
        onOpenExecution={onOpenExecution}
        onResolveOverride={vi.fn()}
        onResolveKeepRemote={vi.fn()}
        onResolveMerge={vi.fn()}
        onResolveRecreate={vi.fn()}
        onClose={vi.fn()}
        committing={false}
        lastResult={null}
      />,
    );
    expect(screen.getByText("holds QA-2, QA-3")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "QA-1" }));
    expect(onOpenExecution).toHaveBeenCalledWith("QA-1");
    expect(onJumpTo).not.toHaveBeenCalled();
  });
});
