import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { DialogProvider, ProfileProvider, createQueryClient, useProfile } from "@agile-suite/core";
import * as api from "../api";
import { profileBackend } from "../profileBackend";
import { BulkAddModal } from "./BulkAddModal";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return {
    ...actual,
    ListProfiles: vi.fn(),
    GetSettings: vi.fn(),
    SetTheme: vi.fn(),
    SetDefaultProfile: vi.fn(),
    ListEpics: vi.fn(),
    ListOpenSprints: vi.fn(),
    ListPriorities: vi.fn(),
    ListProjectTypes: vi.fn(),
    GetProfileProjects: vi.fn(),
    CreateIssuesBulk: vi.fn(),
    ListTaskPresets: vi.fn(),
    SaveTaskPreset: vi.fn(),
    DeleteTaskPreset: vi.fn(),
  };
});

function Loader() {
  const { reload } = useProfile<api.Profile, api.Settings>();
  React.useEffect(() => { void reload(); }, [reload]);
  return null;
}

function renderModal(onCreated = vi.fn(), onClose = vi.fn()) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <DialogProvider>
        <ProfileProvider backend={profileBackend}>
          <Loader />
          <BulkAddModal onClose={onClose} onCreated={onCreated} />
        </ProfileProvider>
      </DialogProvider>
    </QueryClientProvider>,
  );
  return { onCreated, onClose };
}

function typeText(value: string) {
  fireEvent.change(screen.getByLabelText("Issues"), { target: { value } });
}

const create = () => screen.getByRole("button", { name: "Create drafts" });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.ListProfiles).mockResolvedValue([
    { id: "p1", name: "Acme", jiraUrl: "demo", projectKey: "PLAT", backend: "jira", createdAt: "" },
  ]);
  vi.mocked(api.GetSettings).mockResolvedValue({ defaultProfileId: "p1", theme: "light" });
  vi.mocked(api.ListEpics).mockResolvedValue([]);
  vi.mocked(api.ListOpenSprints).mockResolvedValue([
    { id: 12, name: "Sprint 12", boardName: "Board", state: "active" },
    { id: 13, name: "Sprint 13", boardName: "Board", state: "active" },
  ]);
  vi.mocked(api.ListPriorities).mockResolvedValue(["High", "Low"]);
  vi.mocked(api.ListProjectTypes).mockResolvedValue([
    { id: "1", name: "Task", subtask: false, logical: "task" },
    { id: "3", name: "Story", subtask: false, logical: "story" },
  ]);
  vi.mocked(api.GetProfileProjects).mockResolvedValue(["PLAT"]);
  vi.mocked(api.ListTaskPresets).mockResolvedValue([]);
  vi.mocked(api.CreateIssuesBulk).mockResolvedValue(["TAM-NEW-1", "TAM-NEW-2"]);
});

describe("BulkAddModal", () => {
  it("counts the issues and sub-tasks the text makes and creates them in one call", async () => {
    const user = userEvent.setup();
    const { onCreated } = renderModal();
    typeText("Write spec\n  Outline\n  Review\n[story] Ship");
    expect(await screen.findByText("2 issues and 2 sub-tasks")).toBeInTheDocument();
    expect(screen.queryByLabelText("Project")).not.toBeInTheDocument();
    await waitFor(() => expect(create()).toBeEnabled());
    await user.click(create());
    await waitFor(() => expect(api.CreateIssuesBulk).toHaveBeenCalledTimes(1));
    expect(api.CreateIssuesBulk).toHaveBeenCalledWith("p1", "", {
      epic: "", priority: "", labels: [], sprintId: "", sprintName: "",
      items: [
        { type: "task", summary: "Write spec", parent: -1 },
        { type: "subtask", summary: "Outline", parent: 0 },
        { type: "subtask", summary: "Review", parent: 0 },
        { type: "story", summary: "Ship", parent: -1 },
      ],
    });
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(["TAM-NEW-1", "TAM-NEW-2"]));
  });

  it("names the line of a refused type and does not offer to create", async () => {
    renderModal();
    typeText("Fine\n[chore] Mow lawn");
    expect(await screen.findByText('Line 2: unknown type "chore"')).toBeInTheDocument();
    expect(create()).toBeDisabled();
    expect(api.CreateIssuesBulk).not.toHaveBeenCalled();
  });

  it("sends the shared fields and the chosen project when the profile has several", async () => {
    vi.mocked(api.GetProfileProjects).mockResolvedValue(["PLAT", "OPS"]);
    const user = userEvent.setup();
    renderModal();
    const project = await screen.findByLabelText("Project");
    await user.selectOptions(project, "OPS");
    await screen.findByRole("option", { name: "Sprint 12" });
    await user.selectOptions(screen.getByLabelText("Sprint"), "12");
    fireEvent.change(screen.getByLabelText("Labels"), { target: { value: "q4, ops" } });
    typeText("One");
    await waitFor(() => expect(create()).toBeEnabled());
    await user.click(create());
    await waitFor(() => expect(api.CreateIssuesBulk).toHaveBeenCalled());
    expect(api.CreateIssuesBulk).toHaveBeenCalledWith("p1", "OPS", expect.objectContaining({
      sprintId: "12", sprintName: "Sprint 12", labels: ["q4", "ops"],
    }));
  });

  it("loads a preset, puts the chosen sprint's name where {sprint} is, and saves and deletes presets", async () => {
    vi.mocked(api.ListTaskPresets).mockResolvedValue([{ name: "Kickoff", text: "Plan {sprint}\n  Invite team" }]);
    vi.mocked(api.SaveTaskPreset).mockResolvedValue([{ name: "Mine", text: "x" }]);
    vi.mocked(api.DeleteTaskPreset).mockResolvedValue([]);
    const user = userEvent.setup();
    renderModal();
    await screen.findByRole("option", { name: "Kickoff" });
    await user.selectOptions(screen.getByLabelText("Preset"), "Kickoff");
    expect(await screen.findByText("Line 1: {sprint} needs a sprint; choose one")).toBeInTheDocument();
    await screen.findByRole("option", { name: "Sprint 13" });
    await user.selectOptions(screen.getByLabelText("Sprint"), "13");
    expect(await screen.findByText("Plan Sprint 13")).toBeInTheDocument();
    expect(screen.getByText("1 issue and 1 sub-task")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Preset name"));
    await user.type(screen.getByLabelText("Preset name"), "Mine");
    await user.click(screen.getByRole("button", { name: "Save preset" }));
    await waitFor(() => expect(api.SaveTaskPreset).toHaveBeenCalledWith("p1", "Mine", "Plan {sprint}\n  Invite team"));

    await user.click(screen.getByRole("button", { name: "Delete preset" }));
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(api.DeleteTaskPreset).toHaveBeenCalledWith("p1", "Mine"));
  });
});
