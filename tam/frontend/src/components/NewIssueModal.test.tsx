import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { DialogProvider, ProfileProvider, createQueryClient, useProfile } from "@agile-suite/core";
import * as api from "../api";
import { profileBackend } from "../profileBackend";
import { NewIssueModal } from "./NewIssueModal";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return {
    ...actual,
    ListProfiles: vi.fn(),
    GetSettings: vi.fn(),
    SetTheme: vi.fn(),
    SetDefaultProfile: vi.fn(),
    GetCreateFields: vi.fn(),
    ListEpics: vi.fn(),
    ListOpenSprints: vi.fn(),
    SearchUsers: vi.fn(),
    ListPriorities: vi.fn(),
    GetSubtaskTypeName: vi.fn(),
    ListProjectTypes: vi.fn(),
    CreateIssue: vi.fn(),
    GetVersions: vi.fn(),
    GetComponents: vi.fn(),
  };
});

const projects = vi.hoisted(() => ({ list: ["PLAT"] as string[] }));
vi.mock("../queries/projects", () => ({ useProfileProjects: () => ({ data: projects.list }) }));

function Loader() {
  const { reload } = useProfile<api.Profile, api.Settings>();
  React.useEffect(() => { void reload(); }, [reload]);
  return null;
}

function renderModal(
  onCreated = vi.fn(),
  onClose = vi.fn(),
  initialType?: api.IssueType,
  lockType?: boolean,
  parentKey?: string,
) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <DialogProvider>
        <ProfileProvider backend={profileBackend}>
          <Loader />
          <NewIssueModal
            onClose={onClose}
            onCreated={onCreated}
            initialType={initialType}
            lockType={lockType}
            parentKey={parentKey}
          />
        </ProfileProvider>
      </DialogProvider>
    </QueryClientProvider>,
  );
  return { onCreated, onClose };
}

// The submit button reads "Checking Jira" and stays disabled until the
// required-field query settles, so every test waits for it rather than
// racing it.
async function submitButton(scope: HTMLElement) {
  return waitFor(() => {
    const btn = within(scope).getByRole("button", { name: "Create draft" });
    expect(btn).toBeEnabled();
    return btn;
  });
}

const epic = (key: string, summary: string): api.Issue => ({
  key, id: key, project: "PLAT", type: "epic", summary, status: "In Progress", assignee: "",
  reporter: "", priority: "", labels: [], sprintId: "", sprintName: "", parentKey: "",
  storyPoints: null, rank: "", created: "", updated: "",
});

// The draft every test expects, minus whatever that test changes.
const baseDraft = {
  type: "task", summary: "", description: "", priority: "", labels: [] as string[],
  assignee: "", storyPoints: null as number | null, parentKey: "", sprintId: "", sprintName: "", extra: {},
  screenFields: [] as string[], components: [] as number[], fixVersions: [] as number[],
};

beforeEach(() => {
  projects.list = ["PLAT"];
  vi.clearAllMocks();
  vi.mocked(api.ListProfiles).mockResolvedValue([
    { id: "p1", name: "Acme", jiraUrl: "demo", projectKey: "PLAT", backend: "jira", createdAt: "" },
  ]);
  vi.mocked(api.GetSettings).mockResolvedValue({ defaultProfileId: "p1", theme: "light" });
  vi.mocked(api.GetCreateFields).mockImplementation(async (_p, type) => ({
    screenKnown: true,
    fields:
      type === "bug"
        ? [{ id: "customfield_10050", name: "Severity", type: "option", required: true, allowedValues: [{ id: "1", value: "Minor" }, { id: "3", value: "Critical" }] }]
        : [],
  }));
  vi.mocked(api.ListEpics).mockResolvedValue([
    epic("PLAT-350", "Promotions and discounts"),
    epic("PLAT-360", "Checkout revamp"),
  ]);
  vi.mocked(api.ListOpenSprints).mockResolvedValue([]);
  vi.mocked(api.SearchUsers).mockResolvedValue([
    { name: "mortiz", displayName: "M. Ortiz" },
    { name: "ranand", displayName: "R. Anand" },
  ]);
  vi.mocked(api.ListPriorities).mockResolvedValue(["Highest", "High", "Medium", "Low"]);
  vi.mocked(api.GetSubtaskTypeName).mockResolvedValue("Technical task");
  // The project's own types, as a sync recorded them. PLAT calls the plain
  // task level "Task" and its requirement type "Business Requirement", so
  // the logical ids the rest of this file selects by are unchanged.
  vi.mocked(api.ListProjectTypes).mockResolvedValue([
    { id: "1", name: "Task", subtask: false, logical: "task" },
    { id: "2", name: "Epic", subtask: false, logical: "epic" },
    { id: "3", name: "Story", subtask: false, logical: "story" },
    { id: "4", name: "Bug", subtask: false, logical: "bug" },
    { id: "7", name: "Business Requirement", subtask: false, logical: "requirement" },
    { id: "19", name: "Technical task", subtask: true, logical: "subtask" },
  ]);
  vi.mocked(api.CreateIssue).mockResolvedValue("TAM-NEW-1");
  vi.mocked(api.GetVersions).mockResolvedValue([
    { id: 10100, project: "PLAT", name: "v1.2", description: "", startDate: "", releaseDate: "", released: false, archived: false, draft: false },
  ]);
  vi.mocked(api.GetComponents).mockResolvedValue([
    { id: 10000, project: "PLAT", name: "Auth", description: "", leadName: "", leadDisplayName: "", assigneeType: "", draft: false },
  ]);
});

// pickEpic waits for an epic to actually be on the select before choosing it.
//
// Waiting for the control to be enabled is not enough, and was flaky on CI: the
// epics query is enabled only once a profile id arrives, and a disabled
// TanStack query reports isLoading false. So there is a window where the select
// is enabled and carries nothing but the placeholder. The wait passed there,
// the query then started, isLoading flipped true, and the select went back to
// "(loading)" with no options for selectOptions to find. Waiting for the option
// itself covers both the load and the enabled state.
async function pickEpic(scope: HTMLElement, key: string) {
  await waitFor(() =>
    expect(within(scope).getByRole("option", { name: new RegExp(key) })).toBeInTheDocument(),
  );
  await userEvent.selectOptions(within(scope).getByLabelText("Epic"), key);
}

describe("NewIssueModal", () => {
  // #699: a profile that covers several projects asks which one the draft is for.
  it("asks which project when the profile has several, and creates the draft in it", async () => {
    projects.list = ["PLAT", "OPS"];
    const user = userEvent.setup();
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await user.selectOptions(within(dialog).getByLabelText("Project"), "OPS");
    await user.type(within(dialog).getByLabelText("Summary *"), "Rotate the pager");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalledWith("p1", { ...baseDraft, summary: "Rotate the pager", project: "OPS" }));
    expect(api.ListProjectTypes).toHaveBeenLastCalledWith("p1", "OPS");
    expect(api.GetCreateFields).toHaveBeenLastCalledWith("p1", "task", "OPS");
  });

  it("does not ask when the profile has one project", async () => {
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    expect(within(dialog).queryByLabelText("Project")).toBeNull();
  });

  it("creates a task from the minimal form", async () => {
    const user = userEvent.setup();
    const { onCreated, onClose } = renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await user.type(within(dialog).getByLabelText("Summary *"), "Add a retry to the payment webhook consumer");
    await user.type(within(dialog).getByLabelText("Labels"), "payments, webhooks");
    await user.type(within(dialog).getByLabelText("Story points"), "3");
    // The assignee is picked, not typed: what the draft carries has to be the
    // username Jira accepts, and the grid only ever had the display name.
    await user.click(within(dialog).getByLabelText("Assignee"));
    await user.click(await within(dialog).findByRole("option", { name: /M. Ortiz/ }));
    await user.selectOptions(within(dialog).getByLabelText("Priority"), "High");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalledWith("p1", {
      ...baseDraft,
      summary: "Add a retry to the payment webhook consumer",
      labels: ["payments", "webhooks"], assignee: "mortiz", priority: "High", storyPoints: 3,
    }));
    expect(onCreated).toHaveBeenCalledWith("TAM-NEW-1");
    expect(onClose).toHaveBeenCalled();
  });

  // #605: a draft can be filed under components and a release from the start.
  it("carries the picked components and release on the draft", async () => {
    const user = userEvent.setup();
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await user.type(within(dialog).getByLabelText("Summary *"), "Lock out after five tries");
    await user.click(await within(dialog).findByRole("button", { name: "Components: None" }));
    await user.click(await within(dialog).findByRole("checkbox", { name: "Auth" }));
    await user.click(within(dialog).getByRole("button", { name: "Fix versions: None" }));
    await user.click(await within(dialog).findByRole("checkbox", { name: "v1.2" }));
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalledWith("p1", {
      ...baseDraft, summary: "Lock out after five tries", components: [10000], fixVersions: [10100],
    }));
  });

  // Jira's create screen can require components; the dialog's own field
  // says so and holds the draft until one is picked.
  it("requires components when the create screen does", async () => {
    vi.mocked(api.GetCreateFields).mockResolvedValue({
      screenKnown: true,
      fields: [{ id: "components", name: "Component/s", type: "array", required: true, allowedValues: [{ id: "10000", value: "Auth" }] }],
    });
    const user = userEvent.setup();
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await user.type(within(dialog).getByLabelText("Summary *"), "Lock out after five tries");
    await user.click(await submitButton(dialog));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Components is required.");
    expect(api.CreateIssue).not.toHaveBeenCalled();
    // Not also drawn a second time under More fields.
    expect(within(dialog).queryByText("Component/s")).toBeNull();
  });

  // The title used to say "New issue" whichever button opened the dialog, so
  // "+ New epic" opened something that did not agree it was about an epic.
  it("names itself after the type it is about to create", async () => {
    const user = userEvent.setup();
    renderModal(vi.fn(), vi.fn(), "epic");
    expect(await screen.findByRole("dialog", { name: "New epic" })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Type"), "story");
    expect(screen.getByRole("dialog", { name: "New story" })).toBeInTheDocument();
    expect(screen.getByLabelText("Epic")).toBeInTheDocument();
  });

  it("files a non-epic draft under the epic that was picked", async () => {
    const user = userEvent.setup();
    renderModal(vi.fn(), vi.fn(), "story");
    const dialog = await screen.findByRole("dialog", { name: "New story" });
    await pickEpic(dialog, "PLAT-350");
    await user.type(within(dialog).getByLabelText("Summary *"), "Apply a promo code");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    expect(vi.mocked(api.CreateIssue).mock.calls[0][1].parentKey).toBe("PLAT-350");
  });

  it("lists the open sprints and sends the chosen one on the draft", async () => {
    const user = userEvent.setup();
    vi.mocked(api.ListOpenSprints).mockResolvedValue([
      { id: 12, name: "Sprint 12", boardName: "Platform board", state: "active" },
      { id: 13, name: "Sprint 13", boardName: "Platform board", state: "future" },
    ]);
    renderModal(vi.fn(), vi.fn(), "story");
    const dialog = await screen.findByRole("dialog", { name: "New story" });
    const sprint = await within(dialog).findByLabelText("Sprint");
    // The label is on screen before useOpenSprints settles, so the select's
    // own loading state, not a bare timeout, is the real thing to wait for.
    await waitFor(() => expect(sprint).not.toBeDisabled());
    expect(within(sprint).getByRole("option", { name: "The backlog" })).toBeInTheDocument();
    expect(within(sprint).getByRole("option", { name: "Sprint 12" })).toBeInTheDocument();
    expect(within(sprint).getByRole("option", { name: "Sprint 13" })).toBeInTheDocument();
    await user.selectOptions(sprint, "13");
    await user.type(within(dialog).getByLabelText("Summary *"), "Apply a promo code");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    const draft = vi.mocked(api.CreateIssue).mock.calls[0][1];
    expect(draft.sprintId).toBe("13");
    expect(draft.sprintName).toBe("Sprint 13");
  });

  it("has no sprint select for an epic", async () => {
    const user = userEvent.setup();
    vi.mocked(api.ListOpenSprints).mockResolvedValue([
      { id: 12, name: "Sprint 12", boardName: "Platform board", state: "active" },
    ]);
    renderModal(vi.fn(), vi.fn(), "story");
    const dialog = await screen.findByRole("dialog", { name: "New story" });
    const sprint = await within(dialog).findByLabelText("Sprint");
    await within(sprint).findByRole("option", { name: /Sprint 12/ });
    await user.selectOptions(sprint, "12");
    await user.selectOptions(within(dialog).getByLabelText("Type"), "epic");
    expect(within(dialog).queryByLabelText("Sprint")).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Summary *"), "Checkout revamp");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    const draft = vi.mocked(api.CreateIssue).mock.calls[0][1];
    expect(draft.sprintId).toBe("");
    expect(draft.sprintName).toBe("");
  });

  // This is what changeType's own setSprintId("") owns: the draft's
  // type === "epic" ternary already empties the sprint on an epic draft, so
  // only a round trip through epic and back proves this line does anything.
  it("drops a chosen sprint when the type becomes one, even after switching back", async () => {
    const user = userEvent.setup();
    vi.mocked(api.ListOpenSprints).mockResolvedValue([
      { id: 12, name: "Sprint 12", boardName: "Platform board", state: "active" },
    ]);
    renderModal(vi.fn(), vi.fn(), "story");
    const dialog = await screen.findByRole("dialog", { name: "New story" });
    const sprint = await within(dialog).findByLabelText("Sprint");
    await within(sprint).findByRole("option", { name: /Sprint 12/ });
    await user.selectOptions(sprint, "12");
    await user.selectOptions(within(dialog).getByLabelText("Type"), "epic");
    await user.selectOptions(within(dialog).getByLabelText("Type"), "story");
    expect(within(dialog).getByLabelText("Sprint")).toHaveValue("");
    await user.type(within(dialog).getByLabelText("Summary *"), "Checkout revamp");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    const draft = vi.mocked(api.CreateIssue).mock.calls[0][1];
    expect(draft.sprintId).toBe("");
    expect(draft.sprintName).toBe("");
  });

  it("has no epic picker for an epic, and drops a parent when the type becomes one", async () => {
    const user = userEvent.setup();
    renderModal(vi.fn(), vi.fn(), "story");
    const dialog = await screen.findByRole("dialog", { name: "New story" });
    await pickEpic(dialog, "PLAT-360");
    await user.selectOptions(within(dialog).getByLabelText("Type"), "epic");
    expect(within(dialog).queryByLabelText("Epic")).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Summary *"), "Checkout revamp");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    expect(vi.mocked(api.CreateIssue).mock.calls[0][1].parentKey).toBe("");
  });

  // "+ New epic" is a statement, not an opening question.
  it("fixes the type and drops the select when the caller locks it", async () => {
    renderModal(vi.fn(), vi.fn(), "epic", true);
    const dialog = await screen.findByRole("dialog", { name: "New epic" });
    expect(within(dialog).queryByLabelText("Type")).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Epic")).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Story points")).not.toBeInTheDocument();
  });

  // Submitting before the required fields are known skipped them entirely and
  // deferred the failure to a Jira 400 at Commit.
  it("will not submit until it knows which fields Jira requires", async () => {
    let release: (set: api.CreateFieldSet) => void = () => {};
    vi.mocked(api.GetCreateFields).mockImplementation(
      () => new Promise((resolve) => { release = resolve; }),
    );
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    const submit = within(dialog).getByRole("button", { name: "Checking Jira" });
    expect(submit).toBeDisabled();
    // The query only starts once the profile has loaded, so release is not
    // assigned until then; releasing before that would resolve nothing.
    await waitFor(() => expect(api.GetCreateFields).toHaveBeenCalled());
    release({ fields: [], screenKnown: true });
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Create draft" })).toBeEnabled());
  });

  it("asks for the type's required create-meta fields and sends them as extra", async () => {
    const user = userEvent.setup();
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await user.selectOptions(within(dialog).getByLabelText("Type"), "bug");
    const severity = await within(dialog).findByLabelText("Severity *");
    await user.type(within(dialog).getByLabelText("Summary *"), "Promo field accepts spaces");
    await user.click(await submitButton(dialog));
    expect(await within(dialog).findByText("Severity is required.")).toBeInTheDocument();
    // The message names a field, so it points at that field too.
    expect(severity).toHaveAttribute("aria-invalid", "true");
    expect(severity).toHaveFocus();
    expect(api.CreateIssue).not.toHaveBeenCalled();
    await user.selectOptions(severity, "3");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    expect(vi.mocked(api.CreateIssue).mock.calls[0][1].extra).toEqual({ customfield_10050: "3" });
    expect(vi.mocked(api.CreateIssue).mock.calls[0][1].type).toBe("bug");
    expect(vi.mocked(api.CreateIssue).mock.calls[0][1].screenFields).toEqual(["customfield_10050"]);
  });

  // Item 2 of the ticket: a technical task drafted from a story was asked
  // for its parent a second time, under the parent it already stated.
  it("never renders the parent or the form's own fields from create-meta", async () => {
    vi.mocked(api.GetCreateFields).mockResolvedValue({ screenKnown: true, fields: [
      { id: "parent", name: "Parent", type: "string", required: true, allowedValues: [] },
      { id: "summary", name: "Summary", type: "string", required: true, allowedValues: [] },
      { id: "customfield_10300", name: "Acceptance criteria", type: "textarea", required: false, allowedValues: [] },
    ] });
    renderModal(vi.fn(), vi.fn(), "subtask", true, "PLAT-412");
    const dialog = await screen.findByRole("dialog", { name: "New technical task" });
    await submitButton(dialog);
    expect(within(dialog).queryByLabelText(/^Parent/)).not.toBeInTheDocument();
    expect(within(dialog).getAllByLabelText("Summary *")).toHaveLength(1);
    expect(within(dialog).getByText("PLAT-412")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "More fields (1)" })).toBeInTheDocument();
  });

  it("keeps optional fields behind More fields and sends what was filled there", async () => {
    const user = userEvent.setup();
    vi.mocked(api.GetCreateFields).mockResolvedValue({ screenKnown: true, fields: [
      { id: "customfield_10050", name: "Severity", type: "option", required: true, allowedValues: [{ id: "3", value: "Critical" }] },
      { id: "customfield_10300", name: "Acceptance criteria", type: "textarea", required: false, allowedValues: [] },
      { id: "duedate", name: "Due date", type: "date", required: false, allowedValues: [] },
    ] });
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    const more = await within(dialog).findByRole("button", { name: "More fields (2)" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(within(dialog).queryByLabelText("Acceptance criteria")).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText("Severity *")).toBeInTheDocument();
    await user.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    await user.type(within(dialog).getByLabelText("Acceptance criteria"), "Given a promo code");
    await user.selectOptions(within(dialog).getByLabelText("Severity *"), "3");
    await user.type(within(dialog).getByLabelText("Summary *"), "Promo input");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    const draft = vi.mocked(api.CreateIssue).mock.calls[0][1];
    expect(draft.extra).toEqual({ customfield_10050: "3", customfield_10300: "Given a promo code" });
    expect(draft.screenFields).toEqual(["customfield_10050", "customfield_10300", "duedate"]);
  });

  // Controller ruling F12: a submit failure on an optional field hidden
  // inside the collapsed More fields section must not try to focus it
  // before the section has mounted. Reopening and focusing land in the
  // same act(), so this proves both the reopen and the actual focus.
  it("opens More fields when an optional number there is not a number, and focuses it once it renders", async () => {
    const user = userEvent.setup();
    vi.mocked(api.GetCreateFields).mockResolvedValue({ screenKnown: true, fields: [
      { id: "customfield_10099", name: "Effort", type: "number", required: false, allowedValues: [] },
    ] });
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await user.click(await within(dialog).findByRole("button", { name: "More fields (1)" }));
    await user.type(within(dialog).getByLabelText("Effort"), "soon");
    await user.click(within(dialog).getByRole("button", { name: "More fields (1)" }));
    await user.type(within(dialog).getByLabelText("Summary *"), "Rework");
    await user.click(await submitButton(dialog));
    expect(await within(dialog).findByText("Effort must be a number.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "More fields (1)" })).toHaveAttribute("aria-expanded", "true");
    expect(within(dialog).getByLabelText("Effort")).toHaveFocus();
    expect(api.CreateIssue).not.toHaveBeenCalled();
  });

  // Review fix round 1: the focus effect used to be keyed only on
  // [invalidField, moreOpen], so it refired on any later moreOpen change,
  // even one that had nothing to do with the failure. A required field left
  // empty, then a later, unrelated More fields toggle, used to steal focus
  // right back from the button the user had just clicked.
  it("does not refocus a field when More fields is toggled after an unrelated required-field error", async () => {
    const user = userEvent.setup();
    vi.mocked(api.GetCreateFields).mockResolvedValue({ screenKnown: true, fields: [
      { id: "customfield_10050", name: "Severity", type: "option", required: true, allowedValues: [{ id: "3", value: "Critical" }] },
      { id: "customfield_10300", name: "Acceptance criteria", type: "textarea", required: false, allowedValues: [] },
    ] });
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    const severity = await within(dialog).findByLabelText("Severity *");
    await user.type(within(dialog).getByLabelText("Summary *"), "Promo field accepts spaces");
    await user.click(await submitButton(dialog));
    expect(await within(dialog).findByText("Severity is required.")).toBeInTheDocument();
    expect(severity).toHaveFocus();
    const more = within(dialog).getByRole("button", { name: "More fields (1)" });
    await user.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(more).toHaveFocus();
  });

  it("takes more than one value for an array field", async () => {
    const user = userEvent.setup();
    vi.mocked(api.GetCreateFields).mockResolvedValue({ screenKnown: true, fields: [
      { id: "customfield_10071", name: "Teams", type: "array", required: true, allowedValues: [
        { id: "10", value: "Frontend" }, { id: "11", value: "Backend" }, { id: "12", value: "API" },
      ] },
    ] });
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    // A field taking several values is a listbox, not a native multi-select
    // (issue #65 item 3), so the values are picked one at a time and stay
    // named outside the list.
    const teams = await within(dialog).findByLabelText("Teams *");
    await user.click(teams);
    const options = within(dialog).getByRole("listbox", { name: "Teams" });
    await user.click(within(options).getByRole("option", { name: "Frontend" }));
    await user.click(within(options).getByRole("option", { name: "API" }));
    expect(within(dialog).getByRole("button", { name: "Remove Frontend" })).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Summary *"), "Split the checkout bundle");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    // Joined with a comma, which is what the Jira backend splits into the
    // array Jira wants.
    expect(vi.mocked(api.CreateIssue).mock.calls[0][1].extra).toEqual({ customfield_10071: "10,12" });
  });

  it("checks a required number field the same way it checks story points", async () => {
    const user = userEvent.setup();
    vi.mocked(api.GetCreateFields).mockResolvedValue({ screenKnown: true, fields: [
      { id: "customfield_10099", name: "Effort", type: "number", required: true, allowedValues: [] },
    ] });
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    const effort = await within(dialog).findByLabelText("Effort *");
    await user.type(within(dialog).getByLabelText("Summary *"), "Rework the retry policy");
    await user.type(effort, "soon");
    await user.click(await submitButton(dialog));
    expect(await within(dialog).findByText("Effort must be a number.")).toBeInTheDocument();
    expect(api.CreateIssue).not.toHaveBeenCalled();
  });

  // An instance whose create metadata only comes from the classic call
  // cannot say what is on the create screen, so TAM offers only the fields
  // Jira marks required. Without a line saying so, More fields is short or
  // missing for no visible reason.
  it("says why only required fields are offered when the screen is unknown", async () => {
    vi.mocked(api.GetCreateFields).mockResolvedValue({
      screenKnown: false,
      fields: [{ id: "customfield_10050", name: "Severity", type: "option", required: true, allowedValues: [{ id: "3", value: "Critical" }] }],
    });
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    expect(
      await within(dialog).findByText(
        "This Jira version does not report which fields are on the create screen, so only required ones are offered.",
      ),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /More fields/ })).not.toBeInTheDocument();
  });

  // The same instance with nothing required at all: the dialog still has to
  // account for an empty More fields section.
  it("says so even when the unknown screen leaves no field to offer", async () => {
    vi.mocked(api.GetCreateFields).mockResolvedValue({ screenKnown: false, fields: [] });
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    expect(await within(dialog).findByText(/does not report which fields are on the create screen/)).toBeInTheDocument();
  });

  // A per-type answer is the create screen, so there is nothing to explain.
  it("says nothing about the screen when the per-type answer is trusted", async () => {
    vi.mocked(api.GetCreateFields).mockResolvedValue({
      screenKnown: true,
      fields: [{ id: "customfield_10300", name: "Acceptance criteria", type: "textarea", required: false, allowedValues: [] }],
    });
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    expect(await within(dialog).findByRole("button", { name: "More fields (1)" })).toBeInTheDocument();
    expect(within(dialog).queryByText(/does not report which fields are on the create screen/)).not.toBeInTheDocument();
  });

  // A read that fails showed a line promising Jira would validate the rest on
  // Commit. It no longer will: a field nothing can confirm is left out of the
  // create, so the dialog has to say what the failure actually costs. The
  // reason travels with it, since a 403 and a 404 are different problems and
  // only the user can see which their instance gave.
  it("degrades to the minimal form when create-meta cannot be read", async () => {
    const user = userEvent.setup();
    vi.mocked(api.GetCreateFields).mockRejectedValue(new Error("GET failed: 403"));
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    expect(
      await within(dialog).findByText(
        "Jira's create fields could not be read (GET failed: 403). TAM cannot offer the extra fields this issue type has, so a create will carry only the fields above.",
      ),
    ).toBeInTheDocument();
    // The other unknown-screen line is a different state and must not show
    // here: that one says TAM read the screen and could not trust it.
    expect(within(dialog).queryByText(/does not report which fields are on the create screen/)).not.toBeInTheDocument();
    // A failed read still lets the user draft: that is the intended degrade,
    // unlike a read still in flight.
    await user.type(within(dialog).getByLabelText("Summary *"), "Still works");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
  });

  it("refuses a blank summary and shows the backend's error", async () => {
    const user = userEvent.setup();
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await user.click(await submitButton(dialog));
    expect(await within(dialog).findByText("Summary cannot be empty.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Summary *")).toHaveFocus();
    vi.mocked(api.CreateIssue).mockRejectedValueOnce(new Error("summary cannot be empty"));
    await user.type(within(dialog).getByLabelText("Summary *"), "x");
    await user.click(await submitButton(dialog));
    expect(await within(dialog).findByText(/summary cannot be empty/)).toBeInTheDocument();
  });

  // The sentence that explains the whole offline-first model used to live in
  // the slot the error takes, so it vanished exactly when a confused user
  // needed it.
  it("keeps saying the draft is local even while showing an error", async () => {
    const user = userEvent.setup();
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    expect(within(dialog).getByText(/Commit creates it in Jira/)).toBeInTheDocument();
    await user.click(await submitButton(dialog));
    expect(await within(dialog).findByText("Summary cannot be empty.")).toBeInTheDocument();
    expect(within(dialog).getByText(/Commit creates it in Jira/)).toBeInTheDocument();
  });

  it("offers Requirement and hides story points for it", async () => {
    const user = userEvent.setup();
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    expect(within(dialog).getByLabelText("Story points")).toBeInTheDocument();
    await user.selectOptions(within(dialog).getByLabelText("Type"), "requirement");
    expect(within(dialog).queryByLabelText("Story points")).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Summary *"), "Single-use promo codes");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    const draft = vi.mocked(api.CreateIssue).mock.calls[0][1];
    expect(draft.type).toBe("requirement");
    expect(draft.storyPoints).toBeNull();
  });

  // Points typed as a Story used to survive a switch to Epic: hidden, nulled
  // in the payload, and back again if the user switched away.
  it("forgets story points when the type stops having them", async () => {
    const user = userEvent.setup();
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await user.type(within(dialog).getByLabelText("Story points"), "5");
    await user.selectOptions(within(dialog).getByLabelText("Type"), "epic");
    await user.selectOptions(within(dialog).getByLabelText("Type"), "story");
    expect(within(dialog).getByLabelText("Story points")).toHaveValue("");
  });

  it("preselects Epic and hides Story points when initialType is epic", async () => {
    const user = userEvent.setup();
    renderModal(vi.fn(), vi.fn(), "epic");
    const dialog = await screen.findByRole("dialog", { name: "New epic" });
    expect(within(dialog).getByLabelText("Type")).toHaveValue("epic");
    expect(within(dialog).queryByLabelText("Story points")).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Summary *"), "Checkout revamp");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    const draft = vi.mocked(api.CreateIssue).mock.calls[0][1];
    expect(draft.type).toBe("epic");
    expect(draft.storyPoints).toBeNull();
  });

  it("offers the instance's priorities instead of asking for one from memory", async () => {
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    const priority = within(dialog).getByLabelText("Priority");
    await waitFor(() => expect(within(priority as HTMLElement).getByRole("option", { name: "Highest" })).toBeInTheDocument());
    expect(within(priority as HTMLElement).getByRole("option", { name: "Jira's default" })).toBeInTheDocument();
  });

  // A lookup that cannot reach its list must not be the reason an issue
  // cannot be assigned or prioritised.
  it("falls back to typing when the lookups fail", async () => {
    const user = userEvent.setup();
    vi.mocked(api.SearchUsers).mockRejectedValue(new Error("GET failed: 503"));
    vi.mocked(api.ListPriorities).mockRejectedValue(new Error("GET failed: 503"));
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await waitFor(() =>
      expect(within(dialog).getByText(/The priority list could not be read/)).toBeInTheDocument(),
    );
    await user.type(within(dialog).getByLabelText("Assignee"), "mortiz");
    expect(await within(dialog).findByText(/Type a Jira username instead/)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Priority"), "Blocker");
    await user.type(within(dialog).getByLabelText("Summary *"), "Still assignable");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    const draft = vi.mocked(api.CreateIssue).mock.calls[0][1];
    expect(draft.assignee).toBe("mortiz");
    expect(draft.priority).toBe("Blocker");
  });

  // A sub-task is never drafted on its own: it is drafted from the issue it
  // hangs off, and its Jira type name is whatever the instance calls it.
  it("drafts a sub-task under the issue it was opened from", async () => {
    const user = userEvent.setup();
    renderModal(vi.fn(), vi.fn(), "subtask", true, "PLAT-412");
    const dialog = await screen.findByRole("dialog", { name: "New technical task" });
    // The parent is stated, not offered: no epic picker, no type select.
    expect(within(dialog).getByText("PLAT-412")).toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Epic")).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Type")).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Summary *"), "Wire the promo input");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    const draft = vi.mocked(api.CreateIssue).mock.calls[0][1];
    expect(draft.type).toBe("subtask");
    expect(draft.parentKey).toBe("PLAT-412");
  });

  // A sub-task has no sprint of its own in Jira: it follows its parent, and
  // the Agile move endpoint refuses one aimed at it, so the dialog offers no
  // control that could only ever fail.
  it("offers no Sprint picker for a sub-task, which has none of its own", async () => {
    vi.mocked(api.ListOpenSprints).mockResolvedValue([
      { id: 12, name: "Sprint 12", boardName: "Platform board", state: "active" },
    ]);
    renderModal(vi.fn(), vi.fn(), "subtask", true, "PLAT-412");
    const dialog = await screen.findByRole("dialog", { name: "New technical task" });
    expect(within(dialog).queryByLabelText("Sprint")).not.toBeInTheDocument();
  });

  // The dialog names the level the instance uses, not TAM's own word.
  it("falls back to sub-task when the instance's name cannot be read", async () => {
    vi.mocked(api.GetSubtaskTypeName).mockRejectedValue(new Error("GET failed: 503"));
    renderModal(vi.fn(), vi.fn(), "subtask", true, "PLAT-412");
    expect(await screen.findByRole("dialog", { name: "New sub-task" })).toBeInTheDocument();
  });

  // A draft started with an epic on screen belongs to it. Starting at
  // "(none)" made every such draft an orphan that had to be reparented.
  it("seeds the epic picker from the epic on screen, and still lets it change", async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={createQueryClient()}>
        <DialogProvider>
          <ProfileProvider backend={profileBackend}>
            <Loader />
            <NewIssueModal onClose={vi.fn()} onCreated={vi.fn()} initialType="story" initialEpic="PLAT-360" />
          </ProfileProvider>
        </DialogProvider>
      </QueryClientProvider>,
    );
    const dialog = await screen.findByRole("dialog", { name: "New story" });
    await waitFor(() => expect(within(dialog).getByLabelText("Epic")).toHaveValue("PLAT-360"));
    await user.selectOptions(within(dialog).getByLabelText("Epic"), "PLAT-350");
    await user.type(within(dialog).getByLabelText("Summary *"), "Apply a promo code");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    expect(vi.mocked(api.CreateIssue).mock.calls[0][1].parentKey).toBe("PLAT-350");
  });

  // A sub-task's parent is fixed, so it wins over any epic in context.
  it("keeps the fixed parent when both a parent and an epic are given", async () => {
    render(
      <QueryClientProvider client={createQueryClient()}>
        <DialogProvider>
          <ProfileProvider backend={profileBackend}>
            <Loader />
            <NewIssueModal
              onClose={vi.fn()} onCreated={vi.fn()}
              initialType="subtask" lockType parentKey="PLAT-412" initialEpic="PLAT-360"
            />
          </ProfileProvider>
        </DialogProvider>
      </QueryClientProvider>,
    );
    const dialog = await screen.findByRole("dialog", { name: /^New / });
    expect(within(dialog).getByText("PLAT-412")).toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Epic")).not.toBeInTheDocument();
  });

  it("closes without asking when nothing has been typed", async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("asks before discarding typed work", async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await user.type(within(dialog).getByLabelText("Summary *"), "Half a thought");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    const confirmDialog = await screen.findByRole("alertdialog", { name: /Discard this draft/ });
    expect(onClose).not.toHaveBeenCalled();
    await user.click(within(confirmDialog).getByRole("button", { name: "Discard" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("shows Write and Preview over Description and drafts exactly what was typed", async () => {
    const user = userEvent.setup();
    renderModal();
    const dialog = await screen.findByRole("dialog", { name: "New task" });
    await user.type(within(dialog).getByLabelText("Summary *"), "Add docs");
    await user.type(within(dialog).getByLabelText("Description"), "h2. Steps");
    await user.click(within(dialog).getByRole("tab", { name: "Preview" }));
    expect(within(dialog).getByRole("heading", { name: "Steps" })).toBeInTheDocument();
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalledWith("p1", {
      ...baseDraft,
      summary: "Add docs",
      description: "h2. Steps",
    }));
  });
});

// Issue #65 item 2. The dialog offered six fixed types. The reporter's own
// project has Todo, Improvement, Bug, Story, Epic and Technical task, so two
// of TAM's were offered and do not exist there and two of the project's
// could not be created at all.
describe("NewIssueModal, the types the project actually has", () => {
  const todop = [
    { id: "10000", name: "Todo", subtask: false, logical: "task" as const },
    { id: "4", name: "Improvement", subtask: false, logical: "" as const },
    { id: "18", name: "Story", subtask: false, logical: "story" as const },
    { id: "17", name: "Epic", subtask: false, logical: "epic" as const },
    { id: "19", name: "Technical task", subtask: true, logical: "subtask" as const },
  ];

  it("offers the project's own type names and leaves out the ones it has not got", async () => {
    vi.mocked(api.ListProjectTypes).mockResolvedValue(todop);
    renderModal();
    const select = await screen.findByLabelText("Type");
    await waitFor(() =>
      expect([...(select as HTMLSelectElement).options].map((o) => o.text)).toEqual([
        "Todo", "Improvement", "Story", "Epic",
      ]),
    );
  });

  it("drafts a type TAM has no concept of under the project's own name for it", async () => {
    const user = userEvent.setup();
    vi.mocked(api.ListProjectTypes).mockResolvedValue(todop);
    renderModal();
    const dialog = await screen.findByRole("dialog");
    // Wait for the option, not the control: the select is enabled and on
    // TAM's fallback list until the project's own types land.
    await within(dialog).findByRole("option", { name: "Improvement" });
    await user.selectOptions(within(dialog).getByLabelText("Type"), "Improvement");
    await user.type(within(dialog).getByLabelText("Summary *"), "Trim the checkout bundle");
    await user.click(await submitButton(dialog));
    await waitFor(() => expect(api.CreateIssue).toHaveBeenCalled());
    // Not "task". A type the store has never mapped keeps the project's own
    // name all the way to the create.
    expect(vi.mocked(api.CreateIssue).mock.calls[0][1].type).toBe("Improvement");
  });

  it("falls back to TAM's own types and says so when nothing has been recorded", async () => {
    vi.mocked(api.ListProjectTypes).mockResolvedValue([]);
    renderModal();
    const select = await screen.findByLabelText("Type");
    expect([...(select as HTMLSelectElement).options].map((o) => o.value)).toEqual([
      "task", "epic", "story", "bug", "requirement",
    ]);
    expect(
      screen.getByText("These are TAM's own types. A sync reads the ones this project has."),
    ).toBeInTheDocument();
  });
});
