import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Profile } from "../api";
import { ProfileForm } from "./ProfileForm";

const updateProfile = vi.fn();
const copyProfile = vi.fn();
const saveBug = vi.fn();
const setSettings = vi.fn();

vi.mock("../api", () => ({
  ConfluenceSettings: vi.fn(async () => ({ baseURL: "https://wiki.example.com", spaceKey: "QA", rootPageID: "", reportsSpaceKey: "", reportsRootPageID: "" })),
  SetConfluenceSettings: (...a: unknown[]) => setSettings(...a),
  UpdateProfile: (...a: unknown[]) => updateProfile(...a),
  CreateProfileCopy: (...a: unknown[]) => copyProfile(...a),
  SetProfileCrossProjectSources: vi.fn(async () => {}),
  CreateProfile: vi.fn(),
  AddConnection: vi.fn(),
  UpdateConnection: vi.fn(),
  TestConnection: vi.fn(),
  TestProfileConnection: vi.fn(),
  GetBugConnection: vi.fn(async () => ({ id: "c1", url: "https://jira.example.com", projectKey: "DEF", bugIssueType: "Bug", caCert: "", allowUntrustedTls: false })),
  SaveBugConnection: (...a: unknown[]) => saveBug(...a),
  DeleteBugConnection: vi.fn(),
  ListRequirementLinkTypeDetails: vi.fn(async () => []),
  GetExecChildLinkType: vi.fn(async () => ""),
  SetExecChildLinkType: vi.fn(async () => {}),
  errMsg: (e: unknown) => (e instanceof Error ? e.message : String(e)),
}));
vi.mock("./useConfirm", () => ({ useConfirm: () => ({ confirm: vi.fn(async () => true) }) }));

const kiwi: Profile = {
  id: "p1", name: "QA", jiraUrl: "https://kiwi.example.com", projectKey: "Product", scopeJql: "", crossProjectSources: "",
  bugIssueType: "", bugProjectMode: "test", bugProjectKey: "", caCert: "", allowUntrustedTls: false, backend: "kiwi", createdAt: "",
};
const xray: Profile = { ...kiwi, jiraUrl: "https://jira.example.com", projectKey: "QA", backend: "xray" };

beforeEach(() => {
  for (const f of [updateProfile, copyProfile, saveBug, setSettings]) f.mockReset();
  updateProfile.mockImplementation(async (id: string) => ({ ...xray, id }));
  copyProfile.mockImplementation(async () => ({ ...xray, id: "p2" }));
  saveBug.mockResolvedValue({ id: "c1", url: "", projectKey: "", bugIssueType: "", caCert: "", allowUntrustedTls: false });
  setSettings.mockResolvedValue(undefined);
});

async function retype(label: string | RegExp, value: string, within_?: HTMLElement) {
  const field = await (within_ ? within(within_).findByLabelText(label) : screen.findByLabelText(label));
  await userEvent.clear(field);
  await userEvent.type(field, value);
}
const keepIn = (el: HTMLElement) => within(el).getByLabelText(/keep the current token for the new host/i);
const save = () => screen.getByRole("button", { name: /save changes/i });

describe("ProfileForm and another host (#714)", () => {
  it("holds Save for a token when the Jira URL moves, and sends the keep option when ticked", async () => {
    render(<ProfileForm profile={xray} onCreated={() => {}} />);
    await retype("Jira base URL", "https://mirror.example.com");
    expect(save()).toBeDisabled();
    await userEvent.click(screen.getAllByLabelText(/keep the current token for the new host/i)[0]);
    await userEvent.click(save());
    await waitFor(() => expect(updateProfile).toHaveBeenCalled());
    const args = updateProfile.mock.calls[0];
    expect(args[2]).toBe("https://mirror.example.com");
    expect(args[8]).toBe("");
    expect(args[args.length - 1]).toBe(true);
  });

  it("holds Save for a Confluence token when the Confluence URL moves", async () => {
    render(<ProfileForm profile={xray} onCreated={() => {}} />);
    const group = await screen.findByRole("group", { name: "Confluence" });
    await within(group).findByDisplayValue("https://wiki.example.com");
    await retype("Confluence URL", "https://wiki.mirror.example.com", group);
    expect(save()).toBeDisabled();
    await userEvent.click(keepIn(group));
    expect(save()).toBeEnabled();
    await userEvent.click(save());
    await waitFor(() => expect(setSettings).toHaveBeenCalledWith("p1", expect.objectContaining({ baseURL: "https://wiki.mirror.example.com" }), "", true));
  });

  it("holds Save for a bug tracker token when its URL moves", async () => {
    render(<ProfileForm profile={kiwi} onCreated={() => {}} />);
    const group = await screen.findByRole("group", { name: "Bug tracker" });
    await within(group).findByDisplayValue("https://jira.example.com");
    await retype("Bug tracker URL", "https://jira.mirror.example.com", group);
    expect(save()).toBeDisabled();
    await userEvent.type(within(group).getByLabelText("Bug tracker token"), "new-pat");
    expect(save()).toBeEnabled();
    await userEvent.clear(within(group).getByLabelText("Bug tracker token"));
    await userEvent.click(keepIn(group));
    await userEvent.click(save());
    await waitFor(() =>
      expect(saveBug).toHaveBeenCalledWith("p1", "https://jira.mirror.example.com", "DEF", "Bug", "", "", false, true),
    );
  });

  it("passes the keep option on a copy to another host", async () => {
    render(<ProfileForm profiles={[xray]} copyFrom="p1" onCreated={() => {}} />);
    await retype("Jira base URL", "https://mirror.example.com");
    await userEvent.click(screen.getAllByLabelText(/keep the current token for the new host/i)[0]);
    await userEvent.click(screen.getByRole("button", { name: /create profile/i }));
    await waitFor(() => expect(copyProfile).toHaveBeenCalled());
    const args = copyProfile.mock.calls[0];
    expect(args[args.length - 2]).toBe("p1");
    expect(args[args.length - 1]).toBe(true);
  });
});
