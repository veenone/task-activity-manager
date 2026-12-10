import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Profile } from "../api";
import { ProfileForm } from "./ProfileForm";

const settings = vi.fn();
const setSettings = vi.fn();
const updateProfile = vi.fn();

vi.mock("../api", () => ({
  ConfluenceSettings: (...a: unknown[]) => settings(...a),
  SetConfluenceSettings: (...a: unknown[]) => setSettings(...a),
  UpdateProfile: (...a: unknown[]) => updateProfile(...a),
  SetProfileCrossProjectSources: vi.fn(async () => {}),
  CreateProfile: vi.fn(),
  CreateProfileReusingToken: vi.fn(),
  AddConnection: vi.fn(),
  UpdateConnection: vi.fn(),
  TestConnection: vi.fn(),
  TestProfileConnection: vi.fn(),
  GetBugConnection: vi.fn(),
  SaveBugConnection: vi.fn(),
  DeleteBugConnection: vi.fn(),
  ListRequirementLinkTypeDetails: vi.fn(async () => []),
  GetExecChildLinkType: vi.fn(async () => ""),
  SetExecChildLinkType: vi.fn(async () => {}),
  errMsg: (e: unknown) => (e instanceof Error ? e.message : String(e)),
}));
vi.mock("./useConfirm", () => ({ useConfirm: () => ({ confirm: vi.fn(async () => true) }) }));

const xray: Profile = {
  id: "p1",
  name: "QA",
  jiraUrl: "https://jira.example.com",
  projectKey: "QA",
  scopeJql: "",
  crossProjectSources: "",
  bugIssueType: "",
  bugProjectMode: "test",
  bugProjectKey: "",
  caCert: "",
  allowUntrustedTls: false,
  backend: "xray",
  createdAt: "",
};

beforeEach(() => {
  settings.mockReset();
  settings.mockResolvedValue({
    baseURL: "https://wiki.example.com",
    spaceKey: "QA",
    rootPageID: "",
    reportsSpaceKey: "REP",
    reportsRootPageID: "42",
  });
  setSettings.mockReset();
  setSettings.mockResolvedValue(undefined);
  updateProfile.mockReset();
  updateProfile.mockImplementation(async (id: string) => ({ ...xray, id }));
});

describe("ProfileForm Confluence", () => {
  it("saves the settings and keeps TAM's reports space", async () => {
    render(<ProfileForm profile={xray} onCreated={() => {}} />);
    const group = await screen.findByRole("group", { name: "Confluence" });
    await within(group).findByDisplayValue("https://wiki.example.com");
    await userEvent.type(within(group).getByLabelText("Parent page id"), "777");
    await userEvent.type(within(group).getByLabelText("Confluence token"), "wiki-token");
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));
    await vi.waitFor(() => expect(setSettings).toHaveBeenCalled());
    expect(setSettings).toHaveBeenCalledWith(
      "p1",
      { baseURL: "https://wiki.example.com", spaceKey: "QA", rootPageID: "777", reportsSpaceKey: "REP", reportsRootPageID: "42" },
      "wiki-token",
      false,
    );
  });

  it("does not write unchanged settings", async () => {
    render(<ProfileForm profile={xray} onCreated={() => {}} />);
    await within(await screen.findByRole("group", { name: "Confluence" })).findByDisplayValue("QA");
    await userEvent.type(screen.getByLabelText(/profile name/i), " 2");
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));
    await vi.waitFor(() => expect(updateProfile).toHaveBeenCalled());
    expect(setSettings).not.toHaveBeenCalled();
  });

  it("holds Save while a URL has no space key", async () => {
    render(<ProfileForm profile={xray} onCreated={() => {}} />);
    const group = await screen.findByRole("group", { name: "Confluence" });
    await userEvent.clear(await within(group).findByDisplayValue("QA"));
    expect(within(group).getByText("Enter the space key the pages go to.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /save changes/i })).toBeDisabled();
  });
});
