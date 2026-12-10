import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { inProject } from "../lib/extraProjects";
import { ProjectFilter } from "./ProjectField";

const projects = vi.hoisted(() => ({ list: ["PLAT", "OPS"] as string[] }));
vi.mock("../queries/projects", () => ({ useProfileProjects: () => ({ data: projects.list }) }));

describe("inProject", () => {
  const rows = [{ project: "PLAT", n: 1 }, { project: "OPS", n: 2 }, { project: "OPS", n: 3 }];
  it("keeps one project's rows, or everything when none is picked", () => {
    expect(inProject(rows, "OPS").map((r) => r.n)).toEqual([2, 3]);
    expect(inProject(rows, "")).toBe(rows);
  });
});

describe("ProjectFilter", () => {
  it("reports the project picked, and All as an empty key", async () => {
    const onChange = vi.fn();
    render(<ProjectFilter profileId="p1" value="OPS" onChange={onChange} />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Project" }), "");
    expect(onChange).toHaveBeenCalledWith("");
  });
});
