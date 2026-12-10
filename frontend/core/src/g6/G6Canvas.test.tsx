import { StrictMode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import G6Canvas, { type CanvasNode } from "./G6Canvas";

type Handler = (e: { target: { id: string } }) => void;
type Recorded = {
  calls: string[];
  fills: string[];
  options: Record<string, unknown>;
  handlers: Record<string, Handler>;
  edges: { style: Record<string, unknown> }[];
  nodes: { style: Record<string, unknown> }[];
};
// jsdom has no canvas, so G6's Graph is a recorder of what it was asked.
const failNext = vi.hoisted(() => [] as string[]);
const made = vi.hoisted(() => [] as Recorded[]);
vi.mock("@antv/g6", () => ({
  NodeEvent: { CLICK: "node:click" },
  EdgeEvent: { CLICK: "edge:click" },
  Graph: class {
    calls: string[] = [];
    options: Record<string, unknown>;
    constructor(options: Record<string, unknown>) {
      this.options = options;
      made.push(this);
    }
    fills: string[] = [];
    handlers: Record<string, Handler> = {};
    edges: { style: Record<string, unknown> }[] = [];
    nodes: { style: Record<string, unknown> }[] = [];
    on(event: string, fn: Handler) {
      this.handlers[event] = fn;
    }
    // The first node's fill, as G6 was handed it, and the last edges.
    setData(d: { nodes: { style: Record<string, unknown> }[]; edges: { style: Record<string, unknown> }[] }) {
      this.fills.push(d.nodes[0]?.style.fill as string);
      this.edges = d.edges;
      this.nodes = d.nodes;
    }
    setLayout(l: { type: string }) {
      this.calls.push(`layout:${l.type}`);
    }
    hasNode() {
      return true;
    }
    render() {
      this.calls.push("render");
      return failNext.length
        ? Promise.reject(new Error(failNext.pop()))
        : Promise.resolve();
    }
    draw() {
      this.calls.push("draw");
      return Promise.resolve();
    }
    fitView(o?: { direction?: string }) {
      this.calls.push(o?.direction ? `fit:${o.direction}` : "fit");
      return Promise.resolve();
    }
    // The drawn graph's top sits 300px down the viewport.
    getCanvas() {
      return { getBounds: () => ({ min: [0, -40], max: [500, 4000] }) };
    }
    getViewportByCanvas(p: number[]) {
      return [p[0], p[1] + 340];
    }
    translateBy(by: number[]) {
      this.calls.push(`translate:${by.join(",")}`);
      return Promise.resolve();
    }
    // As if the fit had enlarged a small graph.
    getZoom() {
      return 1.6;
    }
    zoomTo(z: number) {
      this.calls.push(`zoom:${z}`);
      return Promise.resolve();
    }
    fitCenter() {
      this.calls.push("centre");
      return Promise.resolve();
    }
    focusElement(id: string) {
      this.calls.push(`focus:${id}`);
      return Promise.resolve();
    }
    destroy() {
      this.calls.push("destroy");
    }
  },
}));

beforeEach(() => {
  made.length = 0;
});

const nodes: CanvasNode[] = [
  { id: "A-1", label: "A-1" },
  { id: "B-1", label: "B-1" },
];
// One list, as the views memoise theirs; a new array is new data.
const none: never[] = [];
const settle = () => new Promise((r) => setTimeout(r, 0));

it("lays out the first data of every graph it makes, StrictMode's second one too", async () => {
  render(
    <StrictMode>
      <G6Canvas
        nodes={nodes}
        edges={none}
        focus={null}
        onSelect={() => {}}
        label="Graph"
      />
    </StrictMode>,
  );
  await settle();
  const live = made[made.length - 1];
  expect(live.calls).toContain("render");
  expect(live.calls).not.toContain("draw");
});

it("lays out and fits again on every new set of nodes, and only redraws for a new focus", async () => {
  const { rerender } = render(
    <G6Canvas
      nodes={nodes}
      edges={none}
      focus={null}
      onSelect={() => {}}
      label="Graph"
    />,
  );
  await settle();
  const g = made[0];
  // Fitting shrinks what overflows and centres, but never enlarges.
  expect(g.calls).toEqual(["render", "fit", "zoom:1", "centre"]);
  expect(g.options.autoFit).toBeUndefined();
  g.calls.length = 0;
  const fewer = nodes.slice(0, 1);
  rerender(
    <G6Canvas
      nodes={fewer}
      edges={none}
      focus={null}
      onSelect={() => {}}
      label="Graph"
    />,
  );
  await settle();
  expect(g.calls).toEqual(["render", "fit", "zoom:1", "centre"]);
  g.calls.length = 0;
  rerender(
    <G6Canvas
      nodes={fewer}
      edges={none}
      focus="A-1"
      onSelect={() => {}}
      label="Graph"
    />,
  );
  await settle();
  expect(g.calls).toEqual(["draw", "focus:A-1"]);
});

it("takes the layout it is given, and lays out again when it changes", async () => {
  const radial = { type: "radial", focusNode: "A-1" };
  const { rerender } = render(
    <G6Canvas
      nodes={nodes}
      edges={none}
      focus={null}
      layout={radial}
      onSelect={() => {}}
      label="Graph"
    />,
  );
  await settle();
  const g = made[0];
  expect(g.options.layout).toMatchObject({ ...radial, animation: false });
  g.calls.length = 0;
  rerender(
    <G6Canvas
      nodes={nodes}
      edges={none}
      focus={null}
      layout={{ type: "radial", focusNode: "B-1" }}
      onSelect={() => {}}
      label="Graph"
    />,
  );
  await settle();
  expect(g.calls).toEqual(["layout:radial", "render", "fit", "zoom:1", "centre"]);
});

it("lays out again only when what is drawn changes, not for the same issues in new lists", async () => {
  const { rerender } = render(
    <G6Canvas
      nodes={nodes}
      edges={none}
      focus={null}
      onSelect={() => {}}
      label="Graph"
    />,
  );
  await settle();
  const g = made[0];
  g.calls.length = 0;
  // A view rebuilds its lists when the focus moves; the boxes must stay put.
  rerender(
    <G6Canvas
      nodes={nodes.map((n) => ({ ...n, faded: true }))}
      edges={[]}
      focus="B-1"
      onSelect={() => {}}
      label="Graph"
    />,
  );
  await settle();
  expect(g.calls).toEqual(["draw", "focus:B-1"]);
});

it("says so when the graph cannot be drawn", async () => {
  failNext.push("bad layout");
  render(
    <G6Canvas
      nodes={nodes}
      edges={none}
      focus={null}
      onSelect={() => {}}
      label="Graph"
    />,
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The graph could not be drawn: bad layout",
  );
});

it("leaves the camera on the whole fitted graph after a new layout, even with a node in focus", async () => {
  render(<G6Canvas nodes={nodes} edges={none} focus="A-1" onSelect={() => {}} label="Graph" />);
  await settle();
  // Moving to the focus after fitting pushed the rest of a grown graph off the canvas.
  expect(made[0].calls).toEqual(["render", "fit", "zoom:1", "centre"]);
});

it("keeps the camera still on a new focus when told not to follow it", async () => {
  const { rerender } = render(<G6Canvas nodes={nodes} edges={none} focus={null} follow={false} onSelect={() => {}} label="Graph" />);
  await settle();
  const g = made[0];
  g.calls.length = 0;
  // A flow lights the chosen box; moving to it hid the layers on either side.
  rerender(<G6Canvas nodes={nodes} edges={none} focus="B-1" follow={false} onSelect={() => {}} label="Graph" />);
  await settle();
  expect(g.calls).toEqual(["draw"]);
});

it("redraws in the new theme's colours when the theme switches", async () => {
  const root = document.documentElement;
  root.style.setProperty("--surface", "white");
  root.dataset.theme = "light";
  render(<G6Canvas nodes={nodes} edges={none} focus={null} onSelect={() => {}} label="Graph" />);
  await settle();
  const g = made[0];
  expect(g.fills[g.fills.length - 1]).toBe("white");
  g.calls.length = 0;
  root.style.setProperty("--surface", "black");
  root.dataset.theme = "dark";
  // The same boxes in place, in the dark theme's fill.
  await waitFor(() => expect(g.calls).toEqual(["draw"]));
  expect(g.fills[g.fills.length - 1]).toBe("black");
  root.style.removeProperty("--surface");
  delete root.dataset.theme;
});

// TAM's release timeline places its boxes itself (#691): x from a date, a
// width from a span. The canvas then runs no layout over them.
it("draws nodes where they are placed, as wide as asked, with no layout", async () => {
  const placed: CanvasNode[] = [
    { id: "1", label: "R1", x: 40, y: 0, width: 200 },
    { id: "2", label: "R2", x: 300, y: 64 },
  ];
  render(<G6Canvas nodes={placed} edges={none} focus={null} layout={null} onSelect={() => {}} label="Graph" />);
  await settle();
  const g = made[0];
  expect(g.options.layout).toBeUndefined();
  expect(g.nodes[0].style).toMatchObject({ x: 40, y: 0, size: [200, 44], labelMaxWidth: 192 });
  expect(g.nodes[1].style).toMatchObject({ x: 300, y: 64, size: [132, 44] });
  expect(g.calls).toEqual(["render", "fit", "zoom:1", "centre"]);
});

// The timeline draws its own date axis (#691): tick labels are text with no
// box, and the view needs no minimap over its lanes.
it("draws a tick as bare text, and leaves the minimap off when asked", async () => {
  const placed: CanvasNode[] = [{ id: "tick:2026-07", label: "Jul 2026", x: 0, y: -48, tick: true }];
  render(<G6Canvas nodes={placed} edges={none} focus={null} layout={null} minimap={false} onSelect={() => {}} label="Graph" />);
  await settle();
  const g = made[0];
  expect(g.options.plugins).toEqual([]);
  expect(g.nodes[0].style).toMatchObject({ lineWidth: 0, fillOpacity: 0, cursor: "default", labelText: "Jul 2026" });
});

it("keeps the minimap by default", async () => {
  render(<G6Canvas nodes={nodes} edges={none} focus={null} onSelect={() => {}} label="Graph" />);
  await settle();
  expect(made[0].options.plugins).toMatchObject([{ type: "minimap" }]);
});

// A short release is a narrow box true to its dates; its name still needs
// room, so the label may run past the box rather than be cut to nothing.
it("gives a narrow placed box's label room to run past it", async () => {
  const placed: CanvasNode[] = [{ id: "1", label: "v1.2", x: 0, y: 0, width: 40 }];
  render(<G6Canvas nodes={placed} edges={none} focus={null} layout={null} onSelect={() => {}} label="Graph" />);
  await settle();
  expect(made[0].nodes[0].style).toMatchObject({ size: [40, 44], labelMaxWidth: 160, labelBackground: true });
});

// An undefined x handed to G6 on a redraw would replace the place a layout
// gave the box, so a node with no place of its own carries no x or y key.
it("hands G6 no x or y for a node a layout places", async () => {
  render(<G6Canvas nodes={nodes} edges={none} focus={null} onSelect={() => {}} label="Graph" />);
  await settle();
  const style = made[0].nodes[0].style;
  expect("x" in style || "y" in style).toBe(false);
});

it("lays out again when a placed node moves under the same id", async () => {
  const at = (x: number): CanvasNode[] => [{ id: "1", label: "R1", x, y: 0 }];
  const { rerender } = render(<G6Canvas nodes={at(0)} edges={none} focus={null} layout={null} onSelect={() => {}} label="Graph" />);
  await settle();
  const g = made[0];
  g.calls.length = 0;
  rerender(<G6Canvas nodes={at(90)} edges={none} focus={null} layout={null} onSelect={() => {}} label="Graph" />);
  await settle();
  expect(g.calls).toEqual(["render", "fit", "zoom:1", "centre"]);
});

type Behavior = string |{ type: string; onCreate?: (e: { source: string; target: string }) => unknown };

// TAM's Dependencies view links two issues by dragging from one to the other
// (#612): the canvas reports the pair and draws nothing itself, since the
// link is the view's to journal.
it("reports a drag between two nodes as a connection and draws no edge of its own", async () => {
  const onConnect = vi.fn();
  render(<G6Canvas nodes={nodes} edges={none} focus={null} onSelect={() => {}} onConnect={onConnect} label="Graph" />);
  await settle();
  const behaviors = made[0].options.behaviors as Behavior[];
  expect(behaviors).not.toContain("drag-element");
  const create = behaviors.find((b) => typeof b === "object" && b.type === "create-edge");
  expect(typeof create === "object" && create.onCreate?.({ source: "A-1", target: "B-1" })).toBeUndefined();
  expect(onConnect).toHaveBeenCalledWith("A-1", "B-1");
});

it("keeps dragging boxes, and creates nothing, when no connection is asked for", async () => {
  render(<G6Canvas nodes={nodes} edges={none} focus={null} onSelect={() => {}} label="Graph" />);
  await settle();
  expect(made[0].options.behaviors).toEqual(["drag-canvas", "zoom-canvas", "drag-element"]);
});

it("reports a click on an edge, and draws a dashed edge with its arrow", async () => {
  const onSelectEdge = vi.fn();
  const edges = [
    { id: "e1", source: "A-1", target: "B-1", type: "Blocks", directed: true, dashed: true },
    { id: "e2", source: "B-1", target: "A-1", type: "Blocks", directed: true },
  ];
  render(<G6Canvas nodes={nodes} edges={edges} focus={null} onSelect={() => {}} onSelectEdge={onSelectEdge} label="Graph" />);
  await settle();
  const g = made[0];
  g.handlers["edge:click"]({ target: { id: "e1" } });
  expect(onSelectEdge).toHaveBeenCalledWith("e1");
  expect(g.edges[0].style).toMatchObject({ endArrow: true, lineDash: [5, 4] });
  // A solid edge carries an empty dash, so one that was pending turns solid.
  expect(g.edges[1].style).toMatchObject({ endArrow: true, lineDash: [] });
});

// A tall layered graph fitted whole is too small to read (#711).
it("fits a tall graph to its width and moves to its top when asked", async () => {
  render(<G6Canvas nodes={nodes} edges={none} focus={null} layout={null} fit="top" onSelect={() => {}} label="Graph" />);
  await settle();
  expect(made[0].calls).toEqual(["render", "fit:x", "zoom:1", "centre", "translate:0,-284"]);
});

// XTM's traceability view puts a run's result on the edge from a Test to the
// execution it ran in (#711): the status token and a dash per result.
it("draws a run status on an edge by colour and dash, and on a node's border", async () => {
  const root = document.documentElement;
  root.style.setProperty("--danger-solid", "red");
  root.style.setProperty("--warn-solid", "amber");
  const edges = [
    { id: "f", source: "A-1", target: "B-1", type: "", directed: true, status: "FAIL" },
    { id: "b", source: "B-1", target: "A-1", type: "", directed: true, status: "BLOCKED" },
  ];
  render(<G6Canvas nodes={[{ id: "A-1", label: "A-1", status: "FAIL" }, nodes[1]]} edges={edges} focus={null} onSelect={() => {}} label="Graph" />);
  await settle();
  const g = made[0];
  expect(g.edges[0].style).toMatchObject({ stroke: "red", lineDash: [], lineWidth: 3 });
  expect(g.edges[1].style).toMatchObject({ stroke: "amber", lineDash: [2, 3], lineWidth: 1.5 });
  expect(g.nodes[0].style).toMatchObject({ stroke: "red" });
  for (const t of ["--danger-solid", "--warn-solid"]) root.style.removeProperty(t);
});
