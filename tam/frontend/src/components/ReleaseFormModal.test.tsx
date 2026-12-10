import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { DialogProvider, LiveRegion, createQueryClient } from "@agile-suite/core";
import * as api from "../api";
import { ReleaseFormModal } from "./ReleaseFormModal";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return { ...actual, CreateVersion: vi.fn(), EditVersion: vi.fn() };
});

const projects = vi.hoisted(() => ({ list: ["PLAT"] as string[] }));
vi.mock("../queries/projects", () => ({ useProfileProjects: () => ({ data: projects.list }) }));

vi.mock("../contexts/SyncContext", () => ({
  useSync: () => ({ status: "idle", runQuietLock: async <T,>(action: () => Promise<T>) => action() }),
}));

function show() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <DialogProvider>
        <LiveRegion />
        <ReleaseFormModal profileId="p1" onClose={vi.fn()} onSaved={vi.fn()} />
      </DialogProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  projects.list = ["PLAT"];
  vi.mocked(api.CreateVersion).mockResolvedValue({
    id: -1, project: "OPS", name: "2.0", description: "", startDate: "", releaseDate: "", released: false, archived: false, draft: true,
  } as never);
});

describe("ReleaseFormModal project prompt (#699)", () => {
  it("asks which project when the profile has several, and drafts in the one picked", async () => {
    projects.list = ["PLAT", "OPS"];
    show();
    await userEvent.type(screen.getByLabelText("Name"), "2.0");
    await userEvent.selectOptions(screen.getByLabelText("Project"), "OPS");
    await userEvent.click(screen.getByRole("button", { name: "Create release" }));
    await waitFor(() => expect(api.CreateVersion).toHaveBeenCalled());
    expect(vi.mocked(api.CreateVersion).mock.calls[0][5]).toBe("OPS");
  });

  it("does not ask when the profile has one project", async () => {
    show();
    expect(screen.queryByLabelText("Project")).toBeNull();
    await userEvent.type(screen.getByLabelText("Name"), "2.0");
    await userEvent.click(screen.getByRole("button", { name: "Create release" }));
    await waitFor(() => expect(api.CreateVersion).toHaveBeenCalled());
    expect(vi.mocked(api.CreateVersion).mock.calls[0][5]).toBe("");
  });
});
