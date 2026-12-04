import React, { act } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { DialogProvider, ProfileProvider, createQueryClient, useProfile } from "@agile-suite/core";
import * as api from "../api";
import { profileBackend } from "../profileBackend";
import { dayLabel } from "../lib/worklogWeek";
import { WorklogView } from "./WorklogView";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return {
    ...actual,
    ListProfiles: vi.fn(), GetSettings: vi.fn(), SetTheme: vi.fn(), SetDefaultProfile: vi.fn(),
    GetProfileSetting: vi.fn(), WorklogWeek: vi.fn(),
  };
});

// jsdom lays nothing out, so the test says how wide the strip is and tells the
// observers when that changes. Every day is 100 wide.
let width = 0;
let observers: (() => void)[] = [];
function resize(to: number) {
  width = to;
  act(() => observers.forEach((notify) => notify()));
}

function Loader() {
  const { reload } = useProfile<api.Profile, api.Settings>();
  React.useEffect(() => { void reload(); }, [reload]);
  return null;
}

// Nothing was logged in the fortnight before Wednesday 18 November, so all
// ten of its workdays are to fill.
beforeEach(() => {
  vi.clearAllMocks();
  observers = [];
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 18, 10, 0));
  vi.stubGlobal("ResizeObserver", class {
    notify: () => void;
    constructor(cb: () => void) { this.notify = cb; }
    observe() { observers.push(this.notify); this.notify(); }
    disconnect() { observers = observers.filter((o) => o !== this.notify); }
  });
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);
  vi.mocked(api.ListProfiles).mockResolvedValue([
    { id: "p1", name: "Acme Platform", jiraUrl: "demo", projectKey: "PLAT", backend: "jira", createdAt: "" },
  ]);
  vi.mocked(api.GetSettings).mockResolvedValue({ defaultProfileId: "p1", theme: "light" });
  vi.mocked(api.GetProfileSetting).mockResolvedValue("");
  vi.mocked(api.WorklogWeek).mockResolvedValue({ rows: [], entries: [] });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function strip() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <DialogProvider>
        <ProfileProvider backend={profileBackend}>
          <Loader />
          <WorklogView />
        </ProfileProvider>
      </DialogProvider>
    </QueryClientProvider>,
  );
  return screen.findByRole("group", { name: "Days to fill" });
}

const days = (el: HTMLElement) => within(el).getAllByRole("button", { name: /nothing logged/ });

describe("Days to fill", () => {
  it("shows the days that fit, counts the rest, and follows the width", async () => {
    width = 600;
    const el = await strip();
    // 160 is kept for the button, which leaves room for four days of 100
    // with 8 between them.
    expect(days(el)).toHaveLength(4);
    expect(within(el).getByRole("button", { name: /\+6 more/ })).toBeInTheDocument();
    resize(790);
    expect(days(el)).toHaveLength(5);
    expect(within(el).getByRole("button", { name: /\+5 more/ })).toBeInTheDocument();
    // Ten days and the nine spaces between them, with no button to leave room for.
    resize(1072);
    expect(days(el)).toHaveLength(10);
    expect(within(el).queryByRole("button", { name: /more/ })).toBeNull();
  });

  it("opens a day from the menu, and the button then names it", async () => {
    width = 600;
    const user = userEvent.setup();
    const el = await strip();
    await user.click(within(el).getByRole("button", { name: /\+6 more/ }));
    const items = within(el).getAllByRole("menuitem");
    expect(items).toHaveLength(6);
    const oldest = dayLabel("2026-11-04");
    expect(items[5]).toHaveTextContent(`${oldest}nothing logged`);
    await user.click(items[5]);
    expect(await screen.findByRole("complementary", { name: `Log work on ${oldest}` })).toBeInTheDocument();
    expect(within(el).getByRole("button", { name: new RegExp(`${oldest}, \\+5 more`) })).toBeInTheDocument();
  });
});
