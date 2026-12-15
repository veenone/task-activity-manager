import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { DialogProvider, ProfileProvider, createQueryClient, useProfile } from "@agile-suite/core";
import * as api from "../api";
import { profileBackend } from "../profileBackend";
import { WorklogView } from "./WorklogView";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return {
    ...actual,
    ListProfiles: vi.fn(), GetSettings: vi.fn(), SetTheme: vi.fn(), SetDefaultProfile: vi.fn(),
    GetProfileSetting: vi.fn(), WorklogWeek: vi.fn(), TeamWorklogs: vi.fn(),
  };
});

function Loader() {
  const { reload } = useProfile<api.Profile, api.Settings>();
  React.useEffect(() => { void reload(); }, [reload]);
  return null;
}

function renderView() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <DialogProvider>
        <ProfileProvider backend={profileBackend}>
          <Loader />
          <WorklogView />
        </ProfileProvider>
      </DialogProvider>
    </QueryClientProvider>,
  );
}

let leader = "";

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 18, 10, 0));
  vi.mocked(api.ListProfiles).mockResolvedValue([
    { id: "p1", name: "Acme Platform", jiraUrl: "demo", projectKey: "PLAT", backend: "jira", createdAt: "" },
  ]);
  vi.mocked(api.GetSettings).mockResolvedValue({ defaultProfileId: "p1", theme: "light" });
  vi.mocked(api.GetProfileSetting).mockImplementation(async (_p, key) => (key === api.SETTING_TEAM_LEADER ? leader : ""));
  vi.mocked(api.WorklogWeek).mockResolvedValue({ rows: [], entries: [] });
  vi.mocked(api.TeamWorklogs).mockResolvedValue([
    { user: "alice", found: true, problem: "", entries: [] },
    { user: "bob", found: true, problem: "", entries: [] },
  ]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("WorklogView for a team leader", () => {
  it("has no tabs for someone who leads no team", async () => {
    leader = "";
    renderView();
    await screen.findByRole("table", { name: "Your logged time by issue and day" });
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("opens on the leader's own week and puts the team behind its own tab", async () => {
    leader = "1";
    renderView();
    const team = await screen.findByRole("tab", { name: "Team, 2 members" });
    expect(screen.getByRole("tab", { name: "My week" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("table", { name: "Your logged time by issue and day" })).toBeTruthy();
    expect(screen.queryByRole("table", { name: "Team logged time by member and day" })).toBeNull();

    await userEvent.click(team);
    expect(screen.getByRole("table", { name: "Team logged time by member and day" })).toBeTruthy();
    expect(screen.queryByRole("table", { name: "Your logged time by issue and day" })).toBeNull();
    expect(screen.getByRole("rowheader", { name: /alice/ })).toBeTruthy();
  });
});
