// The harness goes first: its mocks must be in place before ../api loads.
import { renderWithCaps, selectTestExecutions } from "./ContainersView.harness";
import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ExportContainerTests } from "../api";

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

  it("is not offered on a Test Execution", async () => {
    renderWithCaps({});
    await selectTestExecutions();
    await screen.findByText("TE-1");

    await userEvent.click(screen.getByRole("button", { name: "Actions" }));

    expect(await screen.findByRole("menuitem", { name: /Rename Test Execution/ })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Export to Excel…" })).toBeNull();
  });
});
