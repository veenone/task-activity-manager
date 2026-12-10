import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as api from "../api";
import type { Profile } from "../api";
import { ROOT_FIX_BEFORE_SAVE, ROOT_ID_NOT_A_NUMBER } from "../lib/confluenceRoot";
import { DETAIL_MINUTES_NOT_A_NUMBER, EXTRA_PROJECTS_NOT_KEYS, ProfileForm } from "./ProfileForm";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return {
    ...actual,
    UpdateProfile: vi.fn(),
    CreateProfileCopy: vi.fn(),
    TestConnection: vi.fn(),
    TestProfileConnection: vi.fn(),
    GetProfileSetting: vi.fn(),
    SetProfileSetting: vi.fn(),
    GetConfluenceConfig: vi.fn(),
    SetConfluenceConfig: vi.fn(),
    CreateReportRoot: vi.fn(),
    GetSettings: vi.fn(),
    GetProfileProjects: vi.fn(),
    SetExtraProjects: vi.fn(),
  };
});

const acme: Profile = {
  id: "p1",
  name: "Acme Platform",
  jiraUrl: "https://jira.acme.example",
  projectKey: "PLAT",
  backend: "xray",
  createdAt: "",
  scopeJql: "",
  caCert: "",
  allowUntrustedTls: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.GetProfileSetting).mockResolvedValue("");
  vi.mocked(api.SetProfileSetting).mockResolvedValue();
  vi.mocked(api.UpdateProfile).mockResolvedValue(acme);
  vi.mocked(api.GetConfluenceConfig).mockResolvedValue({ baseURL: "https://confluence.example.com", spaceKey: "TEAM", rootPageID: "653264152" });
  vi.mocked(api.SetConfluenceConfig).mockResolvedValue();
  // A settings row written before the switch existed says nothing about it,
  // which is the default: the check is on.
  vi.mocked(api.GetProfileProjects).mockResolvedValue(["PLAT"]);
  vi.mocked(api.SetExtraProjects).mockResolvedValue([]);
  vi.mocked(api.GetSettings).mockResolvedValue({ defaultProfileId: "", theme: "" });
});

describe("ProfileForm's Confluence root page id", () => {
  it("reads a pasted page address as its page id and saves the id", async () => {
    const onSaved = vi.fn();
    render(<ProfileForm profile={acme} onSaved={onSaved} />);
    const root = await screen.findByDisplayValue("653264152");
    await userEvent.clear(root);
    await userEvent.type(root, "https://confluence.example.com/pages/viewpage.action?pageId=42");
    await userEvent.tab();
    expect(root).toHaveValue("42");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(api.SetConfluenceConfig).toHaveBeenCalledWith("p1", {
        baseURL: "https://confluence.example.com", spaceKey: "TEAM", rootPageID: "42",
        reportsSpaceKey: "", reportsRootPageID: "",
      }, "", false),
    );
    expect(onSaved).toHaveBeenCalled();
  });

  it("refuses a root page id that is not a number, and says so beside Save", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    const root = await screen.findByDisplayValue("653264152");
    await userEvent.clear(root);
    await userEvent.type(root, "Team rituals");
    expect(screen.getByText(ROOT_ID_NOT_A_NUMBER)).toBeInTheDocument();
    expect(screen.getByText(ROOT_FIX_BEFORE_SAVE)).toBeInTheDocument();
    expect(root).toHaveAttribute("aria-invalid", "true");
    expect(root).toHaveAccessibleDescription(ROOT_ID_NOT_A_NUMBER);
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });
});

describe("ProfileForm's Confluence reports destination", () => {
  it("leaves a profile that sets neither field publishing where it always did", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    await screen.findByDisplayValue("653264152");
    expect(screen.getByLabelText(/Reports space key/)).toHaveValue("");
    expect(screen.getByLabelText(/Reports root page/)).toHaveValue("");

    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(api.SetConfluenceConfig).toHaveBeenCalledWith("p1", {
        baseURL: "https://confluence.example.com", spaceKey: "TEAM", rootPageID: "653264152",
        reportsSpaceKey: "", reportsRootPageID: "",
      }, "", false),
    );
  });

  it("picks the reports root as a page, not a typed id, and saves what came back", async () => {
    vi.mocked(api.CreateReportRoot).mockResolvedValue({
      outcome: "created", pageId: "9100", title: "PLAT Reports", spaceKey: "REPORTS", topLevel: true,
    });
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    const space = await screen.findByLabelText(/Reports space key/);
    await userEvent.type(space, "REPORTS");
    // The root field is filled by the dialog, never typed into.
    expect(screen.getByLabelText(/Reports root page/)).toHaveAttribute("readonly");

    await userEvent.click(screen.getByRole("button", { name: "Choose page…" }));
    await userEvent.click(await screen.findByRole("button", { name: "Create page" }));
    await waitFor(() => expect(api.CreateReportRoot).toHaveBeenCalledWith("p1", "REPORTS", "PLAT Reports", false));
    await waitFor(() => expect(screen.getByLabelText(/Reports root page/)).toHaveValue("9100"));

    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(api.SetConfluenceConfig).toHaveBeenCalledWith("p1", {
        baseURL: "https://confluence.example.com", spaceKey: "TEAM", rootPageID: "653264152",
        reportsSpaceKey: "REPORTS", reportsRootPageID: "9100",
      }, "", false),
    );
  });

  it("loads what the profile already has", async () => {
    vi.mocked(api.GetConfluenceConfig).mockResolvedValue({
      baseURL: "https://confluence.example.com", spaceKey: "TEAM", rootPageID: "653264152",
      reportsSpaceKey: "REPORTS", reportsRootPageID: "9100",
    });
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    await waitFor(() => expect(screen.getByLabelText(/Reports space key/)).toHaveValue("REPORTS"));
    expect(screen.getByLabelText(/Reports root page/)).toHaveValue("9100");
  });
});

describe("ProfileForm's issue detail freshness", () => {
  it("accepts 0 and saves it, which is what keeps TAM readable offline", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    const minutes = await screen.findByLabelText(/Issue detail freshness/);
    await userEvent.type(minutes, "0");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(api.SetProfileSetting).toHaveBeenCalledWith("p1", "detail_cache_minutes", "0"),
    );
  });

  it("loads the stored value", async () => {
    vi.mocked(api.GetProfileSetting).mockImplementation(async (_id, key) =>
      key === "detail_cache_minutes" ? "45" : "",
    );
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    await waitFor(() => expect(screen.getByLabelText(/Issue detail freshness/)).toHaveValue("45"));
  });

  it("refuses minutes that are not a number, the way the root page id is refused", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    const minutes = await screen.findByLabelText(/Issue detail freshness/);
    await userEvent.type(minutes, "ten");
    expect(screen.getByText(DETAIL_MINUTES_NOT_A_NUMBER)).toBeInTheDocument();
    expect(minutes).toHaveAttribute("aria-invalid", "true");
    expect(minutes).toHaveAccessibleDescription(DETAIL_MINUTES_NOT_A_NUMBER);
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });
});

describe("ProfileForm's Copy of", () => {
  const copy: Profile = { ...acme, id: "p9", name: "Acme 2", projectKey: "PLAT2" };

  beforeEach(() => {
    vi.mocked(api.CreateProfileCopy).mockResolvedValue(copy);
    vi.mocked(api.GetProfileSetting).mockImplementation(async (id, key) =>
      id === "p1" && key === "requirement_issue_type" ? "Requirement" : id === "p1" && key === "detail_cache_minutes" ? "45" : "",
    );
  });

  it("starts from the source's settings and saves them on the copy", async () => {
    const onSaved = vi.fn();
    render(<ProfileForm profiles={[acme]} onSaved={onSaved} />);
    await userEvent.selectOptions(screen.getByLabelText(/^Start from/), "p1");
    expect(screen.getByLabelText("Jira base URL")).toHaveValue("https://jira.acme.example");
    expect(screen.getByLabelText("Project key")).toHaveValue("PLAT");
    await waitFor(() => expect(screen.getByLabelText(/Issue detail freshness/)).toHaveValue("45"));
    expect(screen.queryByLabelText("New token")).not.toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText("Profile name"));
    await userEvent.type(screen.getByLabelText("Profile name"), "Acme 2");
    await userEvent.clear(screen.getByLabelText("Project key"));
    await userEvent.type(screen.getByLabelText("Project key"), "PLAT2");
    await userEvent.click(screen.getByRole("button", { name: "Create profile" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(copy));
    expect(api.CreateProfileCopy).toHaveBeenCalledWith("Acme 2", "https://jira.acme.example", "PLAT2", "", "", "", false, "p1", false);
    expect(api.SetProfileSetting).toHaveBeenCalledWith("p9", "requirement_issue_type", "Requirement");
    expect(api.SetProfileSetting).toHaveBeenCalledWith("p9", "detail_cache_minutes", "45");
    expect(api.SetConfluenceConfig).toHaveBeenCalledWith("p9", expect.objectContaining({ baseURL: "https://confluence.example.com", spaceKey: "TEAM" }), "", false);
  });

  it("opens from a profile's Copy action with that source picked and its fields filled", async () => {
    render(<ProfileForm profiles={[acme]} copyFrom="p1" onSaved={vi.fn()} />);
    const start = screen.getByLabelText(/^Start from/);
    expect(start).toHaveValue("p1");
    expect(screen.getByLabelText("Profile name")).toHaveValue("Copy of Acme Platform");
    expect(screen.getByLabelText("Jira base URL")).toHaveValue("https://jira.acme.example");
    // The source is picked before the fields, so it comes first.
    expect(start.compareDocumentPosition(screen.getByLabelText("Profile name")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await waitFor(() => expect(screen.getByLabelText(/Issue detail freshness/)).toHaveValue("45"));
  });

  it("asks for a token when the copy points at another Jira", async () => {
    render(<ProfileForm profiles={[acme]} onSaved={vi.fn()} />);
    await userEvent.selectOptions(screen.getByLabelText(/^Start from/), "p1");
    const url = screen.getByLabelText("Jira base URL");
    await userEvent.clear(url);
    await userEvent.type(url, "https://jira-staging.acme.example");
    expect(screen.getByLabelText("New token")).toBeInTheDocument();
    expect(screen.getByText(/needs its own token/)).toBeInTheDocument();
  });
});

describe("ProfileForm's field errors", () => {
  it("ties the Jira URL and project key errors to their inputs", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    const url = await screen.findByDisplayValue("https://jira.acme.example");
    await userEvent.clear(url);
    await userEvent.type(url, "jira acme");
    expect(url).toHaveAttribute("aria-invalid", "true");
    expect(url).toHaveAccessibleDescription("The URL must not contain spaces.");

    const key = screen.getByDisplayValue("PLAT");
    expect(key).not.toHaveAttribute("aria-describedby");
    await userEvent.type(key, "/X");
    expect(key).toHaveAttribute("aria-invalid", "true");
    expect(key).toHaveAccessibleDescription(/^Project key must start with a letter/);
  });
});

describe("ProfileForm's project key check", () => {
  // Jira's minimum project key length is an instance setting, so a one-letter
  // key is a key some instances accept and the pattern refuses.
  it("refuses a key the pattern rejects while the check is on", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    const key = await screen.findByDisplayValue("PLAT");
    await userEvent.clear(key);
    await userEvent.type(key, "X");
    expect(key).toHaveAccessibleDescription(/^Project key must start with a letter/);
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    expect(api.UpdateProfile).not.toHaveBeenCalled();
  });

  it("saves that same key once the check is off", async () => {
    vi.mocked(api.GetSettings).mockResolvedValue({
      defaultProfileId: "", theme: "", checkProjectKeyPattern: false,
    });
    const onSaved = vi.fn();
    render(<ProfileForm profile={acme} onSaved={onSaved} />);
    const key = await screen.findByDisplayValue("PLAT");
    await userEvent.clear(key);
    await userEvent.type(key, "X");
    expect(key).not.toHaveAttribute("aria-invalid");

    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(api.UpdateProfile).toHaveBeenCalledWith(
        "p1", "Acme Platform", "https://jira.acme.example", "X", "", "", "", false, false,
      ),
    );
    expect(onSaved).toHaveBeenCalled();
  });
});

describe("ProfileForm's extra projects", () => {
  it("shows the extra keys a profile already has, without its own key", async () => {
    vi.mocked(api.GetProfileProjects).mockResolvedValue(["PLAT", "OPS", "WEB"]);
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    expect(await screen.findByDisplayValue("OPS, WEB")).toBeInTheDocument();
  });

  it("saves the typed keys, trimmed and upper-cased, after the profile", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    const field = await screen.findByLabelText(/Extra projects/);
    await userEvent.type(field, "ops, web");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(api.SetExtraProjects).toHaveBeenCalledWith("p1", ["OPS", "WEB"]));
  });

  it("refuses a key that is not a Jira project key and says so", async () => {
    render(<ProfileForm profile={acme} onSaved={vi.fn()} />);
    const field = await screen.findByLabelText(/Extra projects/);
    await userEvent.type(field, "OPS, not a key");
    expect(screen.getByText(EXTRA_PROJECTS_NOT_KEYS)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });
});
