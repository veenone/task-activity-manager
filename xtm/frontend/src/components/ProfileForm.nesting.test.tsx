import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProfileForm } from "./ProfileForm";
import type { Profile } from "../api";

const setExecChildLinkType = vi.fn();
const getExecChildLinkType = vi.fn();

vi.mock("../api", () => ({
  CreateProfile: vi.fn(),
  CreateProfileReusingToken: vi.fn(),
  UpdateProfile: vi.fn(async (id: string) => ({ ...xrayProfile, id })),
  SetProfileCrossProjectSources: vi.fn(async () => {}),
  AddConnection: vi.fn(),
  UpdateConnection: vi.fn(),
  TestConnection: vi.fn(),
  TestProfileConnection: vi.fn(),
  GetBugConnection: vi.fn(),
  SaveBugConnection: vi.fn(),
  DeleteBugConnection: vi.fn(),
  ListRequirementLinkTypeDetails: vi.fn(async () => [
    { name: "Relates", inward: "is related to", outward: "relates to" },
    { name: "Hierarchy", inward: "is part of", outward: "contains" },
  ]),
  GetExecChildLinkType: (...a: unknown[]) => getExecChildLinkType(...a),
  SetExecChildLinkType: (...a: unknown[]) => setExecChildLinkType(...a),
  ConfluenceSettings: vi.fn(async () => ({ baseURL: "", spaceKey: "", rootPageID: "", reportsSpaceKey: "", reportsRootPageID: "" })),
  SetConfluenceSettings: vi.fn(async () => {}),
  errMsg: (e: unknown) => (e instanceof Error ? e.message : String(e)),
}));

vi.mock("./useConfirm", () => ({ useConfirm: () => ({ confirm: vi.fn() }) }));

const xrayProfile: Profile = {
  id: "p1",
  name: "Xray profile",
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
  setExecChildLinkType.mockReset();
  setExecChildLinkType.mockResolvedValue(undefined);
  getExecChildLinkType.mockReset();
  getExecChildLinkType.mockResolvedValue("");
});

describe("ProfileForm nested executions", () => {
  it("saves the link type picked from the instance's types", async () => {
    const user = userEvent.setup();
    render(<ProfileForm profile={xrayProfile} onCreated={() => {}} />);
    const select = await screen.findByLabelText(/nested executions/i);
    await screen.findByRole("option", { name: /Hierarchy \(contains/ });
    await user.selectOptions(select, "Hierarchy");
    await user.click(screen.getByRole("button", { name: /save changes/i }));
    await waitFor(() => expect(setExecChildLinkType).toHaveBeenCalledWith("p1", "Hierarchy"));
  });

  it("is not offered on a Zephyr profile", async () => {
    render(<ProfileForm profile={{ ...xrayProfile, backend: "zephyr" }} onCreated={() => {}} />);
    await screen.findByLabelText(/profile name/i);
    expect(screen.queryByLabelText(/nested executions/i)).toBeNull();
    expect(getExecChildLinkType).not.toHaveBeenCalled();
  });
});
