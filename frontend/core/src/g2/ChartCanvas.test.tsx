import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Chart, PNG } from "./fakeG2";
import ChartCanvas, { chartPicture, type ChartSpec } from "./ChartCanvas";

vi.mock("./engine", () => import("./fakeG2"));

// A light and a dark value for one token, the way tokens.css defines them.
const PALETTE = `
:root { --chart-remaining: black; --surface: white; }
:root[data-theme="dark"] { --chart-remaining: navy; --surface: gray; }
`;

const spec: ChartSpec = (token) => ({ type: "line", data: [1, 2], style: { stroke: token("--chart-remaining") } });
const POINTS = [
  { label: "Day 1: 34 remaining", x: 10, y: 10, width: 20, height: 20 },
  { label: "Day 2: 30 remaining", x: 40, y: 20, width: 20, height: 20 },
];

function draw(props: Partial<Parameters<typeof ChartCanvas>[0]> = {}) {
  return render(
    <figure aria-labelledby="t">
      <figcaption id="t">Burndown</figcaption>
      <ChartCanvas spec={spec} width={480} height={220} labelledBy="t" points={POINTS} {...props} />
    </figure>,
  );
}
const last = () => Chart.made[Chart.made.length - 1];
const settle = () => act(() => new Promise((r) => setTimeout(r, 0)));

beforeEach(() => {
  Chart.made.length = 0;
  document.head.innerHTML = `<style>${PALETTE}</style>`;
});
afterEach(() => {
  delete document.documentElement.dataset.theme;
  document.head.innerHTML = "";
});

describe("ChartCanvas", () => {
  it("draws the spec at the size it is given, coloured from the tokens", async () => {
    draw();
    await settle();
    expect(last().spec).toMatchObject({ type: "line", data: [1, 2], width: 480, height: 220 });
    expect(last().spec.style).toEqual({ stroke: "black" });
    expect(last().renders).toBeGreaterThan(0);
  });

  it("takes its name from the caption it is given", () => {
    draw();
    expect(screen.getByRole("img", { name: "Burndown" })).toBeInTheDocument();
  });

  it("draws again in the dark colours when the theme changes", async () => {
    draw();
    await settle();
    await act(async () => {
      document.documentElement.dataset.theme = "dark";
    });
    await settle();
    expect(last().spec.style).toEqual({ stroke: "navy" });
  });

  it("draws again at a new width", async () => {
    const { rerender } = draw();
    await settle();
    rerender(<ChartCanvas spec={spec} width={300} height={220} labelledBy="t" points={POINTS} />);
    await settle();
    expect(last().spec).toMatchObject({ width: 300 });
  });

  it("destroys its chart when it unmounts", async () => {
    const { unmount } = draw();
    await settle();
    const chart = last();
    unmount();
    expect(chart.destroyed).toBe(true);
  });

  it("reads a point on hover and on focus, and moves along them with the arrows", async () => {
    const user = userEvent.setup();
    const { container } = draw();
    await user.hover(container.querySelectorAll(".chart-hit")[1]);
    expect(screen.getByRole("status")).toHaveTextContent("Day 2: 30 remaining");
    await user.unhover(container.querySelectorAll(".chart-hit")[1]);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole("status")).toHaveTextContent("Day 1: 34 remaining");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("status")).toHaveTextContent("Day 2: 30 remaining");
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("status")).toHaveTextContent("Day 1: 34 remaining");
  });

  it("keeps the chart one tab stop", () => {
    const { container } = draw();
    const stops = [...container.querySelectorAll(".chart-hit")].map((h) => h.getAttribute("tabindex"));
    expect(stops).toEqual(["0", "-1"]);
  });
});

describe("chartPicture", () => {
  it("draws the chart again off screen in the light palette and answers its PNG", async () => {
    document.documentElement.dataset.theme = "dark";
    const { container } = draw();
    await settle();
    const picture = await chartPicture(container);
    expect(picture).toBe(PNG);
    const offscreen = last();
    expect(offscreen.spec.style).toEqual({ stroke: "black" });
    expect(offscreen.spec).toMatchObject({ animate: false, theme: { view: { viewFill: "white" } } });
    expect(offscreen.destroyed).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("has no picture where no chart is drawn", () => {
    const { container } = render(<p>No days to draw yet.</p>);
    expect(chartPicture(container)).toBeNull();
  });
});
