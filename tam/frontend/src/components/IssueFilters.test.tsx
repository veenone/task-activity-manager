import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { ProfileProvider, createQueryClient } from "@agile-suite/core";
import { profileBackend } from "../profileBackend";
import { NO_FILTER } from "../lib/issueFilter";
import { IssueFilters } from "./IssueFilters";

const projects = vi.hoisted(() => ({ list: ["PLAT"] as string[] }));
vi.mock("../queries/projects", () => ({ useProfileProjects: () => ({ data: projects.list }) }));

function bar(onChange = vi.fn()) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ProfileProvider backend={profileBackend}>
        <IssueFilters value={NO_FILTER} onChange={onChange} />
      </ProfileProvider>
    </QueryClientProvider>,
  );
  return onChange;
}

describe("IssueFilters project select (#699)", () => {
  it("is absent for a profile with one project", () => {
    projects.list = ["PLAT"];
    bar();
    expect(screen.queryByRole("combobox", { name: "Project" })).toBeNull();
  });

  it("offers every project of a profile that has several, and reports the pick", async () => {
    projects.list = ["PLAT", "OPS"];
    const onChange = bar();
    const select = screen.getByRole("combobox", { name: "Project" });
    expect(Array.from((select as HTMLSelectElement).options).map((o) => o.textContent)).toEqual(["All projects", "PLAT", "OPS"]);
    await userEvent.selectOptions(select, "OPS");
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, project: "OPS" });
  });
});
