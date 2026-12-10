import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as api from "../api";
import type { Profile } from "../api";
import { ProfileForm } from "./ProfileForm";

// Moving a profile's Jira or Confluence URL to another host asks for a new
// token, or for the explicit keep option (#714).

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return {
    ...actual,
    UpdateProfile: vi.fn(),
    TestProfileConnection: vi.fn(),
    GetProfileSetting: vi.fn(),
    SetProfileSetting: vi.fn(),
    GetConfluenceConfig: vi.fn(),
    SetConfluenceConfig: vi.fn(),
    GetSettings: vi.fn(),
    GetProfileProjects: vi.fn(async () => ["PLAT"]),
    SetExtraProjects: vi.fn(async () => {}),
  };
});

const acme: Profile = {
  id: "p1", name: "Acme Platform", jiraUrl: "https://jira.acme.example", projectKey: "PLAT",
  backend: "xray", createdAt: "", scopeJql: "", caCert: "", allowUntrustedTls: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.GetProfileSetting).mockResolvedValue("");
  vi.mocked(api.SetProfileSetting).mockResolvedValue();
  vi.mocked(api.UpdateProfile).mockResolvedValue(acme);
  vi.mocked(api.GetConfluenceConfig).mockResolvedValue({ baseURL: "https://confluence.example.com", spaceKey: "TEAM", rootPageID: "" });
  vi.mocked(api.SetConfluenceConfig).mockResolvedValue();
  vi.mocked(api.GetSettings).mockResolvedValue({ defaultProfileId: "", theme: "" });
});

async function retype(input: HTMLElement, value: string) {
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

describe("TAM ProfileForm on another host", () => {
  it("sends the keep option with an edit whose Jira URL moved", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    await screen.findByDisplayValue("https://confluence.example.com");
    await retype(screen.getByLabelText("Jira base URL"), "https://jira.mirror.example");
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: /Keep the current token/ }));
    await userEvent.click(save);
    await waitFor(() =>
      expect(api.UpdateProfile).toHaveBeenCalledWith("p1", "Acme Platform", "https://jira.mirror.example", "PLAT", "", "", "", false, true),
    );
  });

  it("holds Save while the Confluence URL moved with neither a token nor the keep option", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    const url = await screen.findByDisplayValue("https://confluence.example.com");
    await retype(url, "https://wiki.other.example");
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: /Keep the current Confluence token/ }));
    await userEvent.click(save);
    await waitFor(() =>
      expect(api.SetConfluenceConfig).toHaveBeenCalledWith("p1", expect.objectContaining({ baseURL: "https://wiki.other.example" }), "", true),
    );
  });
});
