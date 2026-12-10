import { beforeEach, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DialogProvider } from "@agile-suite/core";
import App from "./App";
import * as api from "../wailsjs/go/main/App";

vi.mock("../wailsjs/go/main/App", () => ({
  StartupError: vi.fn(),
  ListProfiles: vi.fn(),
  CreateProfile: vi.fn(),
  CreateProfileFromShared: vi.fn(),
  CreateProfileCopy: vi.fn(),
  SharedConnections: vi.fn(),
  UpdateProfile: vi.fn(),
  DeleteProfile: vi.fn(),
  DefaultProfile: vi.fn(),
  SetDefaultProfile: vi.fn(),
  ExportProfile: vi.fn(),
  ImportProfile: vi.fn(),
  ConfluenceSettings: vi.fn(),
  SetConfluenceSettings: vi.fn(),
  ListQueries: vi.fn(),
  Fields: vi.fn(),
  ListCases: vi.fn(),
}));

const quality = { id: "p1", name: "Quality", jiraUrl: "https://jira.example.com", projectKey: "" };
const mine = { id: "p2", name: "Mine", jiraUrl: "https://jira2.example.com", projectKey: "" };
const noConfluence = { baseURL: "", spaceKey: "", rootPageID: "", reportsSpaceKey: "", reportsRootPageID: "" };

function show() {
  render(
    <DialogProvider>
      <App />
    </DialogProvider>,
  );
  return userEvent.setup();
}

async function openManager(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Manage profiles" }));
  return screen.findByRole("dialog");
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.Fields).mockResolvedValue({ productBase: "", clientVisibility: "", clientImpact: "" } as never);
  vi.mocked(api.ListCases).mockResolvedValue([]);
  vi.mocked(api.StartupError).mockResolvedValue("");
  vi.mocked(api.ListQueries).mockResolvedValue([]);
  vi.mocked(api.ListProfiles).mockResolvedValue([quality] as never);
  vi.mocked(api.DefaultProfile).mockResolvedValue("");
  vi.mocked(api.SharedConnections).mockResolvedValue([]);
  vi.mocked(api.ConfluenceSettings).mockResolvedValue(noConfluence as never);
});

it("asks for a profile first when there are none, and creates one", async () => {
  vi.mocked(api.ListProfiles).mockResolvedValue([]);
  vi.mocked(api.CreateProfile).mockResolvedValue(quality as never);
  const user = show();
  expect(await screen.findByRole("region", { name: "Get started" })).toBeVisible();
  const dialog = await openManager(user);
  await user.click(within(dialog).getAllByRole("button", { name: /Create new profile/ })[0]);
  await user.type(within(dialog).getByLabelText("Name"), "Quality");
  await user.type(within(dialog).getByLabelText("Jira URL"), "https://jira.example.com");
  await user.type(within(dialog).getByLabelText("Personal access token"), "secret");
  vi.mocked(api.ListProfiles).mockResolvedValue([quality] as never);
  await user.click(within(dialog).getByRole("button", { name: "Save" }));

  expect(api.CreateProfile).toHaveBeenCalledWith("Quality", "https://jira.example.com", "secret");
  // No Confluence was entered, so none is stored.
  expect(api.SetConfluenceSettings).not.toHaveBeenCalled();
  expect(await screen.findByRole("option", { name: "Quality" })).toBeInTheDocument();
});

it("creates a demo profile without asking for a token", async () => {
  vi.mocked(api.CreateProfile).mockResolvedValue({ id: "d1", name: "Demo", jiraUrl: "demo" } as never);
  const user = show();
  const dialog = await openManager(user);
  await user.click(within(dialog).getAllByRole("button", { name: /Create new profile/ })[0]);
  await user.type(within(dialog).getByLabelText("Name"), "Demo");
  await user.type(within(dialog).getByLabelText("Jira URL"), "demo");
  expect(within(dialog).queryByLabelText("Personal access token")).not.toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(api.CreateProfile).toHaveBeenCalledWith("Demo", "demo", "");
});

it("creates a profile from a TAM or XTM connection, without a token of its own", async () => {
  const platform = { id: "s1", name: "Platform", jiraUrl: "https://jira.example.com", projectKey: "PLAT" };
  vi.mocked(api.SharedConnections).mockResolvedValue([platform] as never);
  vi.mocked(api.CreateProfileFromShared).mockResolvedValue(mine as never);
  const user = show();
  const dialog = await openManager(user);
  await user.click(within(dialog).getAllByRole("button", { name: /Create new profile/ })[0]);
  await user.type(within(dialog).getByLabelText("Name"), "Mine");
  await user.selectOptions(await within(dialog).findByLabelText("Start from"), "Platform (PLAT), https://jira.example.com");
  expect(within(dialog).getByLabelText("Jira URL")).toHaveValue("https://jira.example.com");
  expect(within(dialog).getByLabelText("Jira URL")).toHaveAttribute("readonly");
  expect(within(dialog).queryByLabelText("Personal access token")).not.toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(api.CreateProfileFromShared).toHaveBeenCalledWith("Mine", "s1");
  expect(api.CreateProfile).not.toHaveBeenCalled();
});

it("gives the URL and token fields back when no connection is reused", async () => {
  vi.mocked(api.SharedConnections).mockResolvedValue([{ id: "s1", name: "Platform", jiraUrl: "https://jira.example.com", projectKey: "PLAT" }] as never);
  const user = show();
  const dialog = await openManager(user);
  await user.click(within(dialog).getAllByRole("button", { name: /Create new profile/ })[0]);
  const reuse = await within(dialog).findByLabelText("Start from");
  await user.selectOptions(reuse, "shared:s1");
  await user.selectOptions(reuse, "");
  expect(within(dialog).getByLabelText("Jira URL")).not.toHaveAttribute("readonly");
  expect(within(dialog).getByLabelText("Personal access token")).toBeVisible();
});

it("offers no connection to reuse on an edit, or when the shared profiles cannot be read", async () => {
  vi.mocked(api.SharedConnections).mockRejectedValue("locked");
  const user = show();
  const dialog = await openManager(user);
  await user.click(within(dialog).getAllByRole("button", { name: /Create new profile/ })[0]);
  expect(within(dialog).getByLabelText("Personal access token")).toBeVisible();
  expect(within(dialog).queryByRole("group", { name: "TAM and XTM connections" })).not.toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: /^Quality/ }));
  expect(await within(dialog).findByLabelText("Confluence URL")).toBeVisible();
  expect(within(dialog).queryByLabelText("Start from")).not.toBeInTheDocument();
});

it("starts a profile as a copy of another, reusing its token on the same Jira", async () => {
  const wiki = { ...noConfluence, baseURL: "https://wiki.example.com", spaceKey: "REL" };
  vi.mocked(api.ConfluenceSettings).mockResolvedValue(wiki as never);
  vi.mocked(api.CreateProfileCopy).mockResolvedValue(mine as never);
  vi.mocked(api.SetConfluenceSettings).mockResolvedValue();
  const user = show();
  const dialog = await openManager(user);
  await user.click(within(dialog).getAllByRole("button", { name: /Create new profile/ })[0]);
  await user.selectOptions(await within(dialog).findByLabelText("Start from"), "Copy of: Quality");
  await user.clear(within(dialog).getByLabelText("Name"));
  expect(within(dialog).getByLabelText("Jira URL")).toHaveValue("https://jira.example.com");
  expect(await within(dialog).findByLabelText("Space key")).toHaveValue("REL");
  expect(within(dialog).queryByLabelText("Personal access token")).not.toBeInTheDocument();
  await user.type(within(dialog).getByLabelText("Name"), "Mine");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(api.CreateProfileCopy).toHaveBeenCalledWith("Mine", "https://jira.example.com", "", "p1", false);
  expect(api.SetConfluenceSettings).toHaveBeenCalledWith("p2", wiki, "", false);
});

it("opens the copy form from a profile's Copy action", async () => {
  const user = show();
  const dialog = await openManager(user);
  await user.click(within(dialog).getByRole("button", { name: "Copy profile Quality" }));
  const start = await within(dialog).findByLabelText("Start from");
  expect(start).toHaveValue("copy:p1");
  expect(within(dialog).getByLabelText("Name")).toHaveValue("Copy of Quality");
  expect(within(dialog).getByLabelText("Jira URL")).toHaveValue("https://jira.example.com");
  expect(start.compareDocumentPosition(within(dialog).getByLabelText("Name")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("asks a copy on another Jira for a token of its own", async () => {
  vi.mocked(api.CreateProfileCopy).mockResolvedValue(mine as never);
  const user = show();
  const dialog = await openManager(user);
  await user.click(within(dialog).getAllByRole("button", { name: /Create new profile/ })[0]);
  await user.selectOptions(await within(dialog).findByLabelText("Start from"), "Copy of: Quality");
  await user.clear(within(dialog).getByLabelText("Name"));
  await user.type(within(dialog).getByLabelText("Name"), "Mine");
  const url = within(dialog).getByLabelText("Jira URL");
  await user.clear(url);
  await user.type(url, "https://jira2.example.com");
  expect(within(dialog).getByText(/needs its own token/)).toBeVisible();
  await user.type(within(dialog).getByLabelText("Personal access token"), "pat2");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(api.CreateProfileCopy).toHaveBeenCalledWith("Mine", "https://jira2.example.com", "pat2", "p1", false);
});

it("keeps the form open and shows why when a profile cannot be saved", async () => {
  vi.mocked(api.CreateProfile).mockRejectedValue("a profile needs a name");
  const user = show();
  const dialog = await openManager(user);
  await user.click(within(dialog).getAllByRole("button", { name: /Create new profile/ })[0]);
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await within(dialog).findByText("a profile needs a name")).toBeVisible();
  expect(within(dialog).getByLabelText("Name")).toBeVisible();
});

it("edits a profile in place, keeping its token, and stores its Confluence settings", async () => {
  vi.mocked(api.ConfluenceSettings).mockResolvedValue({ ...noConfluence, baseURL: "https://wiki.example.com", spaceKey: "SEC" } as never);
  vi.mocked(api.UpdateProfile).mockResolvedValue({ ...quality, name: "Quality team" } as never);
  vi.mocked(api.SetConfluenceSettings).mockResolvedValue();
  const user = show();
  const dialog = await openManager(user);
  await user.click(within(dialog).getByRole("button", { name: /^Quality/ }));
  const name = within(dialog).getByLabelText("Name");
  expect(name).toHaveValue("Quality");
  expect(await within(dialog).findByLabelText("Confluence URL")).toHaveValue("https://wiki.example.com");
  await user.clear(name);
  await user.type(name, "Quality team");
  await user.type(within(dialog).getByLabelText("Parent page id"), "7");
  await user.type(within(dialog).getByLabelText("Confluence token"), "wiki-secret");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));

  expect(api.UpdateProfile).toHaveBeenCalledWith("p1", "Quality team", "https://jira.example.com", "", false);
  expect(api.SetConfluenceSettings).toHaveBeenCalledWith(
    "p1",
    { ...noConfluence, baseURL: "https://wiki.example.com", spaceKey: "SEC", rootPageID: "7" },
    "wiki-secret",
    false,
  );
});

// A token belongs to its server (#714).
it("holds an edit on another Jira until a token or the keep option", async () => {
  vi.mocked(api.UpdateProfile).mockResolvedValue(quality as never);
  vi.mocked(api.SetConfluenceSettings).mockResolvedValue();
  const user = show();
  const dialog = await openManager(user);
  await user.click(within(dialog).getByRole("button", { name: /^Quality/ }));
  await within(dialog).findByLabelText("Confluence URL");
  const url = within(dialog).getByLabelText("Jira URL");
  await user.clear(url);
  await user.type(url, "https://jira.mirror.example.com");
  const save = within(dialog).getByRole("button", { name: "Save" });
  expect(save).toBeDisabled();
  await user.click(within(dialog).getByRole("checkbox", { name: /Keep the current token/ }));
  await user.click(save);
  expect(api.UpdateProfile).toHaveBeenCalledWith("p1", "Quality", "https://jira.mirror.example.com", "", true);
});

it("holds an edit on another Confluence until a new token", async () => {
  vi.mocked(api.ConfluenceSettings).mockResolvedValue({ ...noConfluence, baseURL: "https://wiki.example.com", spaceKey: "SEC" } as never);
  vi.mocked(api.UpdateProfile).mockResolvedValue(quality as never);
  vi.mocked(api.SetConfluenceSettings).mockResolvedValue();
  const user = show();
  const dialog = await openManager(user);
  await user.click(within(dialog).getByRole("button", { name: /^Quality/ }));
  const wiki = await within(dialog).findByLabelText("Confluence URL");
  await user.clear(wiki);
  await user.type(wiki, "https://wiki.other.example.com");
  const save = within(dialog).getByRole("button", { name: "Save" });
  expect(save).toBeDisabled();
  await user.type(within(dialog).getByLabelText("Confluence token"), "wiki-new");
  await user.click(save);
  expect(api.SetConfluenceSettings).toHaveBeenCalledWith("p1", expect.objectContaining({ baseURL: "https://wiki.other.example.com" }), "wiki-new", false);
});

it("opens the default profile at launch and stars it", async () => {
  vi.mocked(api.ListProfiles).mockResolvedValue([quality, mine] as never);
  vi.mocked(api.DefaultProfile).mockResolvedValue("p2");
  vi.mocked(api.SetDefaultProfile).mockResolvedValue();
  const user = show();
  expect(await screen.findByDisplayValue("Mine")).toBeVisible();
  const dialog = await openManager(user);
  await user.click(within(dialog).getByRole("button", { name: "Set as default" }));
  expect(api.SetDefaultProfile).toHaveBeenCalledWith("p1");
});

it("deletes a profile only after confirming", async () => {
  vi.mocked(api.DeleteProfile).mockResolvedValue(undefined as never);
  const user = show();
  const dialog = await openManager(user);
  await user.click(within(dialog).getByRole("button", { name: /^Quality/ }));
  await user.click(within(dialog).getByRole("button", { name: /Delete/ }));
  expect(api.DeleteProfile).not.toHaveBeenCalled();
  vi.mocked(api.ListProfiles).mockResolvedValue([]);
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete profile" }));
  expect(api.DeleteProfile).toHaveBeenCalledWith("p1");
  expect(await screen.findByRole("region", { name: "Get started" })).toBeInTheDocument();
});
