import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import type { VersionSummary } from "../api";
import { ReleaseList } from "./ReleaseList";

const v = (id: number, project: string): VersionSummary => ({
  id, project, name: "2026.3", description: "", startDate: "", releaseDate: "", released: false, archived: false, draft: false, done: 0, total: 0,
});

describe("ReleaseList project mark (#699)", () => {
  const rows = [v(1, "OPS"), v(2, "WEB")];
  it("names each release's project when asked, so two releases of one name can be told apart", () => {
    render(<ReleaseList releases={rows} selectedId={1} onSelect={() => undefined} waiting={new Map()} showProject />);
    expect(screen.getByText("OPS")).toBeInTheDocument();
    expect(screen.getByText("WEB")).toBeInTheDocument();
  });
  it("leaves the project out otherwise", () => {
    render(<ReleaseList releases={rows} selectedId={1} onSelect={() => undefined} waiting={new Map()} />);
    expect(screen.queryByText("OPS")).toBeNull();
  });
});
