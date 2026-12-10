import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as api from "../api";
import type { Profile } from "../api";
import { ProfileForm } from "./ProfileForm";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return {
    ...actual,
    UpdateProfile: vi.fn(),
    CreateProfileCopy: vi.fn(),
    GetProfileSetting: vi.fn(),
    SetProfileSetting: vi.fn(),
    GetConfluenceConfig: vi.fn(),
    SetConfluenceConfig: vi.fn(),
    GetSettings: vi.fn(),
    GetProfileProjects: vi.fn(),
    SetExtraProjects: vi.fn(),
  };
});

const acme: Profile = {
  id: "p1", name: "Acme Platform", jiraUrl: "https://jira.acme.example", projectKey: "PLAT", backend: "xray",
  createdAt: "", scopeJql: "", caCert: "", allowUntrustedTls: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.GetProfileSetting).mockResolvedValue("");
  vi.mocked(api.SetProfileSetting).mockResolvedValue();
  vi.mocked(api.UpdateProfile).mockResolvedValue(acme);
  vi.mocked(api.CreateProfileCopy).mockResolvedValue(acme);
  vi.mocked(api.GetConfluenceConfig).mockResolvedValue({ baseURL: "https://wiki.acme.example", spaceKey: "TEAM", rootPageID: "42" });
  vi.mocked(api.SetConfluenceConfig).mockResolvedValue();
  vi.mocked(api.GetProfileProjects).mockResolvedValue(["PLAT"]);
  vi.mocked(api.SetExtraProjects).mockResolvedValue([]);
  vi.mocked(api.GetSettings).mockResolvedValue({ defaultProfileId: "", theme: "" });
});

async function retype(label: string, value: string) {
  const field = await screen.findByLabelText(label);
  await userEvent.clear(field);
  await userEvent.type(field, value);
}
const save = () => screen.getByRole("button", { name: "Save changes" });
const keep = () => screen.getByLabelText(/keep the current token for the new host/i);

describe("ProfileForm and another host (#714)", () => {
  it("holds Save for a token when the Jira URL moves, then sends it", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    await retype("Jira base URL", "https://mirror.acme.example");
    expect(save()).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Personal Access Token"), "new-pat");
    await userEvent.click(save());
    await waitFor(() =>
      expect(api.UpdateProfile).toHaveBeenCalledWith("p1", "Acme Platform", "https://mirror.acme.example", "PLAT", "", "new-pat", "", false, false),
    );
  });

  it("sends the keep option instead of a token", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    await retype("Jira base URL", "https://mirror.acme.example");
    expect(keep()).not.toBeChecked();
    await userEvent.click(keep());
    await userEvent.click(save());
    await waitFor(() =>
      expect(api.UpdateProfile).toHaveBeenCalledWith("p1", "Acme Platform", "https://mirror.acme.example", "PLAT", "", "", "", false, true),
    );
  });

  it("holds Save for a Confluence token when the Confluence URL moves", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    await retype("Confluence base URL", "https://wiki.mirror.example");
    expect(save()).toBeDisabled();
    await userEvent.click(keep());
    expect(save()).toBeEnabled();
    await userEvent.click(save());
    await waitFor(() =>
      expect(api.SetConfluenceConfig).toHaveBeenCalledWith("p1", expect.objectContaining({ baseURL: "https://wiki.mirror.example" }), "", true),
    );
  });

  it("sends a new Confluence token without the keep option", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    await retype("Confluence base URL", "https://wiki.mirror.example");
    await userEvent.type(screen.getByLabelText("Confluence personal access token"), "wiki-new");
    await userEvent.click(save());
    await waitFor(() =>
      expect(api.SetConfluenceConfig).toHaveBeenCalledWith("p1", expect.objectContaining({ baseURL: "https://wiki.mirror.example" }), "wiki-new", false),
    );
  });

  it("passes the keep option on a copy to another host", async () => {
    render(<ProfileForm profiles={[acme]} copyFrom="p1" onSaved={vi.fn()} />);
    await retype("Jira base URL", "https://mirror.acme.example");
    await userEvent.click(keep());
    await userEvent.click(screen.getByRole("button", { name: "Create profile" }));
    await waitFor(() =>
      expect(api.CreateProfileCopy).toHaveBeenCalledWith("Copy of Acme Platform", "https://mirror.acme.example", "PLAT", "", "", "", false, "p1", true),
    );
  });
});
