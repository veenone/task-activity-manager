import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProfileForm } from "./ProfileForm";
import type { Profile } from "../api";

// Moving the bug tracker or the Confluence URL to another host asks for a
// new token, or for the explicit keep option (#714).

const saveBugConnection = vi.fn();
const setSettings = vi.fn();

vi.mock("../api", () => ({
  ConfluenceSettings: vi.fn(async () => ({ baseURL: "https://wiki.example.com", spaceKey: "QA", rootPageID: "", reportsSpaceKey: "", reportsRootPageID: "" })),
  SetConfluenceSettings: (...a: unknown[]) => setSettings(...a),
  CreateProfile: vi.fn(),
  CreateProfileCopy: vi.fn(),
  UpdateProfile: vi.fn(async (id: string) => ({ ...kiwiProfile, id })),
  SetProfileCrossProjectSources: vi.fn(async () => {}),
  AddConnection: vi.fn(),
  UpdateConnection: vi.fn(),
  TestConnection: vi.fn(),
  TestProfileConnection: vi.fn(),
  GetBugConnection: vi.fn(async () => ({ id: "bug1", url: "https://bugs.example.com", projectKey: "DEF", bugIssueType: "Bug", caCert: "", allowUntrustedTls: false })),
  SaveBugConnection: (...a: unknown[]) => saveBugConnection(...a),
  DeleteBugConnection: vi.fn(),
  errMsg: (e: unknown) => (e instanceof Error ? e.message : String(e)),
}));

vi.mock("./useConfirm", () => ({ useConfirm: () => ({ confirm: vi.fn(async () => true) }) }));

const kiwiProfile: Profile = {
  id: "p1", name: "Kiwi profile", jiraUrl: "https://kiwi.example.com", projectKey: "MyProduct", scopeJql: "",
  crossProjectSources: "", bugIssueType: "", bugProjectMode: "test", bugProjectKey: "", caCert: "",
  allowUntrustedTls: false, backend: "kiwi", createdAt: "",
};

beforeEach(() => {
  saveBugConnection.mockReset();
  saveBugConnection.mockResolvedValue({ id: "bug1", url: "", projectKey: "", bugIssueType: "", caCert: "", allowUntrustedTls: false });
  setSettings.mockReset();
  setSettings.mockResolvedValue(undefined);
});

async function retype(input: HTMLElement, value: string) {
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

describe("XTM ProfileForm on another host", () => {
  it("holds Save for the bug tracker until a token or the keep option", async () => {
    render(<ProfileForm profile={kiwiProfile} onCreated={() => {}} />);
    await retype(await screen.findByDisplayValue("https://bugs.example.com"), "https://bugs.mirror.example.com");
    const save = screen.getByRole("button", { name: /save changes/i });
    expect(save).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: /Keep the current bug tracker token/ }));
    await userEvent.click(save);
    await waitFor(() =>
      expect(saveBugConnection).toHaveBeenCalledWith("p1", "https://bugs.mirror.example.com", "DEF", "Bug", "", "", false, true),
    );
  });

  it("sends a new Confluence token without the keep option", async () => {
    render(<ProfileForm profile={kiwiProfile} onCreated={() => {}} />);
    await retype(await screen.findByDisplayValue("https://wiki.example.com"), "https://wiki.other.example.com");
    const save = screen.getByRole("button", { name: /save changes/i });
    expect(save).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Confluence token"), "new-wiki");
    await userEvent.click(save);
    await waitFor(() =>
      expect(setSettings).toHaveBeenCalledWith("p1", expect.objectContaining({ baseURL: "https://wiki.other.example.com" }), "new-wiki", false),
    );
  });
});
