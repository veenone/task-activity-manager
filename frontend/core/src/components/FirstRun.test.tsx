import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FirstRun } from "./FirstRun";

// FirstRun is the screen all three apps show while no profile exists (#643).
describe("FirstRun", () => {
  it("names the app, says what to do, and offers one action", async () => {
    const onCreate = vi.fn();
    render(<FirstRun appName="Xray Test Manager" onCreate={onCreate} />);
    const region = screen.getByRole("region", { name: "Get started" });
    expect(region).toHaveTextContent("Xray Test Manager");
    expect(region).toHaveTextContent("Connect to your Jira Data Center project to get started.");
    await userEvent.setup().click(screen.getByRole("button", { name: "Create a profile" }));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  // TAM's Refresh and Sync were disabled with no profile but drew exactly
  // like enabled buttons: no rule styled a disabled top-bar button (#643).
  it("draws a disabled top-bar button as disabled", () => {
    const css = fs.readFileSync(path.resolve(__dirname, "../../styles/primitives.css"), "utf8");
    const rule = css.match(/\.topbar-btn:disabled[^{]*\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("color: var(--chrome-text-muted)");
    expect(rule).toContain("cursor: not-allowed");
  });
});
