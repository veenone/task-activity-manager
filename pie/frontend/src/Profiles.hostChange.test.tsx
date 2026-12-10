import { beforeEach, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DialogProvider } from "@agile-suite/core";
import App from "./App";
import * as api from "../wailsjs/go/main/App";

vi.mock("../wailsjs/go/main/App", () => ({
  StartupError: vi.fn(), ListProfiles: vi.fn(), CreateProfile: vi.fn(), CreateProfileFromShared: vi.fn(),
  CreateProfileCopy: vi.fn(), SharedConnections: vi.fn(), UpdateProfile: vi.fn(), DeleteProfile: vi.fn(),
  DefaultProfile: vi.fn(), SetDefaultProfile: vi.fn(), ExportProfile: vi.fn(), ImportProfile: vi.fn(),
  ConfluenceSettings: vi.fn(), SetConfluenceSettings: vi.fn(), ListQueries: vi.fn(), Fields: vi.fn(), ListCases: vi.fn(),
}));

const quality = { id: "p1", name: "Quality", jiraUrl: "https://jira.example.com", projectKey: "" };
const wiki = { baseURL: "https://wiki.example.com", spaceKey: "REL", rootPageID: "", reportsSpaceKey: "", reportsRootPageID: "" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.Fields).mockResolvedValue({ productBase: "", clientVisibility: "", clientImpact: "" } as never);
  vi.mocked(api.ListCases).mockResolvedValue([]);
  vi.mocked(api.StartupError).mockResolvedValue("");
  vi.mocked(api.ListQueries).mockResolvedValue([]);
  vi.mocked(api.ListProfiles).mockResolvedValue([quality] as never);
  vi.mocked(api.DefaultProfile).mockResolvedValue("");
  vi.mocked(api.SharedConnections).mockResolvedValue([]);
  vi.mocked(api.ConfluenceSettings).mockResolvedValue(wiki as never);
  vi.mocked(api.UpdateProfile).mockResolvedValue(quality as never);
  vi.mocked(api.CreateProfileCopy).mockResolvedValue({ ...quality, id: "p2" } as never);
  vi.mocked(api.SetConfluenceSettings).mockResolvedValue();
});

async function editing() {
  render(<DialogProvider><App /></DialogProvider>);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Manage profiles" }));
  const dialog = await screen.findByRole("dialog");
  await user.click(within(dialog).getByRole("button", { name: /^Quality/ }));
  await within(dialog).findByDisplayValue("https://wiki.example.com");
  return { user, dialog };
}
async function retype(user: ReturnType<typeof userEvent.setup>, el: HTMLElement, value: string) {
  await user.clear(el);
  await user.type(el, value);
}
const keepLabel = /keep the current token for the new host/i;

it("holds Save for a token when the Jira URL moves, then sends it", async () => {
  const { user, dialog } = await editing();
  await retype(user, within(dialog).getByLabelText("Jira URL"), "https://mirror.example.com");
  expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled();
  await user.type(within(dialog).getByLabelText("Personal access token"), "new-pat");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(api.UpdateProfile).toHaveBeenCalledWith("p1", "Quality", "https://mirror.example.com", "new-pat", false);
});

it("sends the keep option instead of a token", async () => {
  const { user, dialog } = await editing();
  await retype(user, within(dialog).getByLabelText("Jira URL"), "https://mirror.example.com");
  expect(within(dialog).getByLabelText(keepLabel)).not.toBeChecked();
  await user.click(within(dialog).getByLabelText(keepLabel));
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(api.UpdateProfile).toHaveBeenCalledWith("p1", "Quality", "https://mirror.example.com", "", true);
});

it("holds Save for a Confluence token when the Confluence URL moves", async () => {
  const { user, dialog } = await editing();
  await retype(user, within(dialog).getByLabelText("Confluence URL"), "https://wiki.mirror.example.com");
  expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled();
  await user.click(within(dialog).getByLabelText(keepLabel));
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(api.SetConfluenceSettings).toHaveBeenCalledWith("p1", { ...wiki, baseURL: "https://wiki.mirror.example.com" }, "", true);
});

it("offers the keep option on a copy to another host", async () => {
  render(<DialogProvider><App /></DialogProvider>);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Manage profiles" }));
  const dialog = await screen.findByRole("dialog");
  await user.click(within(dialog).getAllByRole("button", { name: /Create new profile/ })[0]);
  await user.selectOptions(await within(dialog).findByLabelText("Start from"), "Copy of: Quality");
  await within(dialog).findByDisplayValue("https://wiki.example.com");
  await retype(user, within(dialog).getByLabelText("Jira URL"), "https://mirror.example.com");
  await retype(user, within(dialog).getByLabelText("Name"), "Mirror");
  expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled();
  await user.click(within(dialog).getByLabelText(keepLabel));
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(api.CreateProfileCopy).toHaveBeenCalledWith("Mirror", "https://mirror.example.com", "", "p1", true);
});
