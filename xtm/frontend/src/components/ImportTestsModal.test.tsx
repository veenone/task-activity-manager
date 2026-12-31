import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ImportTestsModal } from "./ImportTestsModal";

const api = vi.hoisted(() => ({
  PreviewImport: vi.fn(),
  ImportTests: vi.fn(),
  ExportImportTemplate: vi.fn(),
}));
vi.mock("../api", () => ({
  ...api,
  errMsg: (e: unknown) => (e instanceof Error ? e.message : String(e)),
}));
vi.mock("../contexts/ProfileContext", () => ({
  useProfile: () => ({ activeId: "p1" }),
}));
vi.mock("./useNotice", () => ({ useNotice: () => ({ notice: vi.fn() }) }));

const imported = { created: 2, updated: 0, unchanged: 0, skipped: 0, errors: [], rows: [], unknownComponents: [] };

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  api.PreviewImport.mockResolvedValue({ headers: ["Summary"], rowCount: 2, sample: [] });
  api.ImportTests.mockResolvedValue(imported);
});

async function importTwo(onComplete = vi.fn(), onCancel = vi.fn()) {
  const { container } = render(<ImportTestsModal onComplete={onComplete} onCancel={onCancel} />);
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  await userEvent.upload(input, new File(["Summary\nA\nB\n"], "tests.csv"));
  await screen.findByText(/tests\.csv/);
  await userEvent.click(screen.getByRole("button", { name: "Import" }));
  await screen.findByText(/Imported 2 tests as/);
  return { onComplete, onCancel };
}

describe("ImportTestsModal", () => {
  // Done refreshes the pending list. Closing with the ✕ after an import has
  // to do the same, or the imported tests stay out of the list (#263).
  it("treats closing after an import as Done", async () => {
    const { onComplete, onCancel } = await importTwo();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("cancels when closed before importing", async () => {
    const onComplete = vi.fn();
    const onCancel = vi.fn();
    render(<ImportTestsModal onComplete={onComplete} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onComplete).not.toHaveBeenCalled();
  });

  // A container export or an import template uses the Jira and Xray column
  // names; the dialog maps them without the user picking each one (#656, #658).
  it("maps the Jira and Xray column names of an exported workbook", async () => {
    api.PreviewImport.mockResolvedValue({
      headers: ["Issue key", "Summary", "Component/s", "Test Repository Path", "Expected Result"],
      rowCount: 1,
      sample: [],
    });
    const { container } = render(<ImportTestsModal onComplete={vi.fn()} onCancel={vi.fn()} />);
    await userEvent.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, new File(["x"], "plan.xlsx"));
    await screen.findByText(/plan\.xlsx/);

    await userEvent.click(screen.getByRole("button", { name: "Validate" }));

    expect(api.ImportTests.mock.calls[0][3]).toMatchObject({
      key: "Issue key",
      components: "Component/s",
      folder: "Test Repository Path",
      expected: "Expected Result",
    });
  });

  it("maps an allure-code file and skips tests that are already here", async () => {
    api.PreviewImport.mockResolvedValue({
      headers: ["Issue Id", "Issue key", "Summary", "Action", "Data", "Result", "Labels", "Test Repo", "Requirement"],
      rowCount: 2,
      sample: [],
    });
    api.ImportTests.mockResolvedValue({
      ...imported,
      created: 1,
      skipped: 1,
      rows: [
        { row: 2, key: "NEW-1", summary: "Login", action: "skip", fields: [], stepsAdded: 0, stepsChanged: 0, stepsRemoved: 0 },
        { row: 3, key: "", summary: "Logout", action: "create", fields: [], stepsAdded: 0, stepsChanged: 0, stepsRemoved: 0 },
      ],
    });
    const { container } = render(<ImportTestsModal onComplete={vi.fn()} onCancel={vi.fn()} />);
    await userEvent.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, new File(["x"], "std-xray.csv"));
    await screen.findByText(/std-xray\.csv/);

    await userEvent.click(screen.getByRole("button", { name: "Validate" }));

    expect(api.ImportTests.mock.calls[0][3]).toMatchObject({
      key: "Issue key", expected: "Result", folder: "Test Repo", requirements: "Requirement", existing: "skip",
    });
    expect(await screen.findByText("1 to create, 1 already here.")).toBeInTheDocument();
    expect(screen.getByText("row 2: skip, NEW-1 is already here")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText("If a test is already here"), "update");
    expect(screen.queryByText("1 to create, 1 already here.")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Validate" }));
    expect(api.ImportTests.mock.calls[1][3]).toMatchObject({ existing: "update" });
  });

  it("lists which rows create and which update, with their step changes", async () => {
    api.ImportTests.mockResolvedValue({
      ...imported,
      created: 1,
      updated: 1,
      rows: [
        { row: 2, key: "QA-1", summary: "Login", action: "update", fields: ["Priority"], stepsAdded: 1, stepsChanged: 0, stepsRemoved: 2 },
        { row: 5, key: "", summary: "Logout", action: "create", fields: [], stepsAdded: 0, stepsChanged: 0, stepsRemoved: 0 },
      ],
    });
    const { container } = render(<ImportTestsModal onComplete={vi.fn()} onCancel={vi.fn()} />);
    await userEvent.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, new File(["Summary\nA\n"], "tests.csv"));
    await screen.findByText(/tests\.csv/);

    await userEvent.click(screen.getByRole("button", { name: "Validate" }));

    expect(await screen.findByText("1 to create, 1 to update.")).toBeInTheDocument();
    expect(screen.getByText("row 2: update QA-1 (Priority; steps: 1 added, 2 removed)")).toBeInTheDocument();
    expect(screen.getByText("row 5: create Logout")).toBeInTheDocument();
  });

  it("reports the updated tests once imported", async () => {
    api.ImportTests.mockResolvedValue({ ...imported, created: 0, updated: 3 });
    const { container } = render(<ImportTestsModal onComplete={vi.fn()} onCancel={vi.fn()} />);
    await userEvent.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, new File(["Summary\nA\n"], "tests.csv"));
    await screen.findByText(/tests\.csv/);

    await userEvent.click(screen.getByRole("button", { name: "Import" }));

    expect(await screen.findByText(/Updated 3 existing tests as pending edits/)).toBeInTheDocument();
  });
});
