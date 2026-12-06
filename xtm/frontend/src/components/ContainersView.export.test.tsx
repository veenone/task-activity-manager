// The harness goes first: its mocks must be in place before ../api loads.
import { noticeSpy, renderWithCaps, selectTestExecutions } from "./ContainersView.harness";
import { describe, it, expect, vi } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EventsOn, ExportContainerTests, ExportExecutionResults } from "../api";

// Export to Excel writes a Test Plan's or Test Set's tests with their steps
// (#656, #657).
describe("ContainersView Export to Excel", () => {
  it("exports the selected Test Plan", async () => {
    vi.mocked(ExportContainerTests).mockResolvedValue("");
    renderWithCaps({});
    await screen.findByText("PLAN-1");

    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Export to Excel…" }));

    expect(ExportContainerTests).toHaveBeenCalledWith("p1", "PLAN-1");
  });

  it("exports a Test Execution with its results, saying importing it uploads none", async () => {
    vi.mocked(ExportExecutionResults).mockResolvedValue({ path: "/tmp/TE-1-results.xlsx", missing: [] });
    renderWithCaps({});
    await selectTestExecutions();
    await screen.findByText("TE-1");

    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    const item = await screen.findByRole("menuitem", { name: "Export to Excel…" });
    expect(item).toHaveAttribute("title", expect.stringContaining("Importing the file does not upload run results"));
    await userEvent.click(item);

    expect(ExportExecutionResults).toHaveBeenCalledWith("p1", "TE-1");
    expect(ExportContainerTests).not.toHaveBeenCalledWith("p1", "TE-1");
    await waitFor(() => expect(noticeSpy).toHaveBeenCalledWith({ title: "Export saved", message: "/tmp/TE-1-results.xlsx" }));
  });

  it("names the tests whose results could not be read", async () => {
    vi.mocked(ExportExecutionResults).mockResolvedValue({ path: "/tmp/r.xlsx", missing: ["QA-1", "QA-7"] });
    renderWithCaps({});
    await selectTestExecutions();
    await screen.findByText("TE-1");

    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Export to Excel…" }));

    await waitFor(() => expect(noticeSpy).toHaveBeenLastCalledWith(
      { title: "Export saved", message: "/tmp/r.xlsx. Step results could not be read, and are missing for QA-1, QA-7." }));
  });

  it("shows how far the export has got while it runs", async () => {
    let report: (p: { done: number; total: number }) => void = () => {};
    vi.mocked(EventsOn).mockImplementation(((name: string, cb: typeof report) => {
      if (name === "export:progress") report = cb;
      return () => {};
    }) as never);
    let finish: (r: { path: string; missing: string[] }) => void = () => {};
    vi.mocked(ExportExecutionResults).mockReturnValue(new Promise((r) => (finish = r)) as never);
    renderWithCaps({});
    await selectTestExecutions();
    await screen.findByText("TE-1");

    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Export to Excel…" }));
    act(() => report({ done: 2, total: 5 }));

    expect(screen.getByRole("progressbar", { name: "Export progress" })).toHaveAttribute("aria-valuenow", "2");
    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    expect(await screen.findByRole("menuitem", { name: "Export to Excel…" })).toBeDisabled();
    await act(async () => finish({ path: "", missing: [] }));
    expect(screen.queryByRole("progressbar", { name: "Export progress" })).toBeNull();
  });
});
