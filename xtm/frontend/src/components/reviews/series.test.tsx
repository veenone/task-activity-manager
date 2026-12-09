import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReviewSeries } from "../../api";

const api = vi.hoisted(() => ({
  ListReviewSessions: vi.fn(async () => []),
  GetReviewSession: vi.fn(),
  ReviewSessionDefaults: vi.fn(),
  ListReviewSeries: vi.fn(),
  GetReviewSeries: vi.fn(),
  CreateReviewSeries: vi.fn(),
  UpdateReviewSeries: vi.fn(),
  DeleteReviewSeries: vi.fn(),
  StartReviewFromSeries: vi.fn(),
  ListSavedViews: vi.fn(),
  ListStatuses: vi.fn(async () => ["Open", "Ready"]),
  ListContainers: vi.fn(async () => []),
}));
vi.mock("../../api", async () => ({
  ...api,
  emptySession: (await import("../../api/reviews")).emptySession,
  emptySeries: (await import("../../api/reviewSeries")).emptySeries,
  errMsg: (e: unknown) => String(e),
}));
vi.mock("../../contexts/ProfileContext", () => ({ useProfile: () => ({ activeId: "p1" }) }));
vi.mock("../../features", () => ({ useCapabilities: () => ({ containerKinds: [] }) }));
vi.mock("../TestDetail", () => ({ TestDetail: () => <aside /> }));
const confirm = vi.fn(async () => true);
vi.mock("../useConfirm", () => ({ useConfirm: () => ({ confirm }) }));
const prompt = vi.fn(async () => "Sprint 15" as string | null);
vi.mock("../usePrompt", () => ({ usePrompt: () => ({ prompt }) }));

import { emptySeries } from "../../api/reviewSeries";
import { emptySession } from "../../api/reviews";
import { ReviewsView } from "./ReviewsView";

const sessionRow = (id: string, title: string, over: object) => ({
  id,
  title,
  state: "closed",
  createdAt: "2026-11-01T10:00:00Z",
  closedAt: "2026-11-02T10:00:00Z",
  items: 4,
  approved: 0,
  rework: 0,
  deferred: 0,
  undecided: 0,
  ...over,
});

const series: ReviewSeries = {
  ...emptySeries,
  id: "ser1",
  title: "Sprint review",
  cadence: "every sprint",
  filter: '{"status":"Open"}',
  facilitator: "lead",
  sessionCount: 2,
  sessions: [
    sessionRow("s1", "Sprint 13", { approved: 3, rework: 1 }),
    sessionRow("s2", "Sprint 14", { approved: 1, rework: 1, deferred: 1, undecided: 1 }),
  ],
};

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockClear());
  prompt.mockClear();
  prompt.mockResolvedValue("Sprint 15");
  api.ListReviewSeries.mockResolvedValue([series]);
  api.GetReviewSeries.mockResolvedValue(series);
  api.ListSavedViews.mockResolvedValue([{ id: "v1", name: "Open smoke tests", query: '{"status":"Open","search":"smoke"}', createdAt: "" }]);
});

async function openSeries() {
  render(<ReviewsView jiraUrl="" onChanged={() => {}} />);
  await userEvent.click(await screen.findByRole("button", { name: "Series" }));
  await userEvent.click(await screen.findByRole("button", { name: /Sprint review/ }));
}

describe("review series", () => {
  it("shows a series' sessions with their decision counts, oldest first", async () => {
    await openSeries();
    const table = await screen.findByRole("table", { name: "Sessions of this series" });
    const rows = within(table).getAllByRole("row").slice(1);
    const cells = (r: HTMLElement) => within(r).getAllByRole("cell").map((c) => c.textContent);
    // Session, date, state, tests, approved, rework, deferred, undecided.
    expect(cells(rows[0]).filter((_, i) => [0, 3, 4, 5, 6, 7].includes(i))).toEqual(["Sprint 13", "4", "3", "1", "0", "0"]);
    expect(cells(rows[1]).filter((_, i) => [0, 3, 4, 5, 6, 7].includes(i))).toEqual(["Sprint 14", "4", "1", "1", "1", "1"]);
    expect(screen.getByText(/Over 2 sessions: 4 approved, 2 needed rework, 1 deferred\./)).toBeTruthy();
  });

  it("starts a session from the series and names the tests it left out", async () => {
    api.StartReviewFromSeries.mockResolvedValue({
      session: { ...emptySession, id: "new1", title: "Sprint 15", items: [{ testKey: "QA-1" }] },
      refused: [{ key: "QA-3", reason: "Done is not a status this session reviews" }],
    });
    api.GetReviewSession.mockResolvedValue({ ...emptySession, id: "new1", title: "Sprint 15", state: "draft", items: [] });
    await openSeries();
    await userEvent.click(await screen.findByRole("button", { name: "Start a session" }));
    expect(api.StartReviewFromSeries).toHaveBeenCalledWith("p1", "ser1", "Sprint 15");
    expect(
      await screen.findByText(/Started Sprint 15 with 1 test\. Left out: QA-3 \(Done is not a status this session reviews\)\./),
    ).toBeTruthy();
    // Back on the sessions list, with the new session chosen.
    expect(await screen.findByRole("complementary", { name: "Review sessions" })).toBeTruthy();
  });

  it("starts nothing when the title prompt is cancelled", async () => {
    prompt.mockResolvedValueOnce(null);
    await openSeries();
    await userEvent.click(await screen.findByRole("button", { name: "Start a session" }));
    expect(api.StartReviewFromSeries).not.toHaveBeenCalled();
  });

  it("saves a new series with the filter of the saved view it was given", async () => {
    api.CreateReviewSeries.mockResolvedValue({ ...series, id: "ser2" });
    render(<ReviewsView jiraUrl="" onChanged={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Series" }));
    await userEvent.click(await screen.findByRole("button", { name: "New series" }));
    await userEvent.type(await screen.findByLabelText("Title"), "Regression review");
    await userEvent.type(screen.getByLabelText("Cadence"), "monthly");
    await userEvent.selectOptions(await screen.findByLabelText("Tests a session starts with"), "Open smoke tests");
    await userEvent.click(screen.getByRole("button", { name: "Create series" }));
    expect(api.CreateReviewSeries).toHaveBeenCalledTimes(1);
    const [profile, saved] = api.CreateReviewSeries.mock.calls[0] as unknown as [string, ReviewSeries];
    expect(profile).toBe("p1");
    expect(saved).toMatchObject({ title: "Regression review", cadence: "monthly", filter: '{"status":"Open","search":"smoke"}' });
  });

  it("deletes a series only after the user confirms", async () => {
    confirm.mockResolvedValueOnce(false);
    await openSeries();
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    expect(api.DeleteReviewSeries).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(api.DeleteReviewSeries).toHaveBeenCalledWith("p1", "ser1");
  });
});
