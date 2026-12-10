import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { EdgeEvent, Graph, NodeEvent, type EdgeData, type GraphData, type IElementEvent, type LayoutOptions } from "@antv/g6";
import { runStyle } from "./runStatus";

// G6Canvas is the one place the suite talks to AntV G6 (#464, #465): it draws
// the nodes, edges and groups it is given and reports a click. It moved here
// from PIE so TAM's Dependencies view draws through the same wrapper (#612).
// What to draw lives in plain modules (PIE's graphModel, TAM's
// dependencyGraph) tested without a canvas; jsdom has none, so this stays
// thin. Apps import it lazily by path rather than from the core index, so G6
// stays out of their first chunk.

export type CanvasNode = {
  id: string;
  label: string;
  sub?: string;
  status?: string;
  dashed?: boolean;
  badge?: string;
  combo?: string;
  faded?: boolean;
  lit?: boolean;
  cluster?: boolean;
  // x, y and width place and size a node the view laid out itself, drawn
  // with no layout (layout null), such as a release on a timeline (#691).
  x?: number;
  y?: number;
  width?: number;
  // tick is bare text with no box, such as a date on a timeline's axis.
  tick?: boolean;
  marker?: boolean;
};
// width and label, when given, size a line by what it counts and say the count.
export type CanvasEdge = {
  id: string;
  source: string;
  target: string;
  type: string;
  directed: boolean;
  faded?: boolean;
  lit?: boolean;
  width?: number;
  label?: string;
  // dashed draws a directed edge dashed, such as a link still pending a Commit.
  dashed?: boolean;
  // status is an Xray run's status: its colour, dash and width win over type's.
  status?: string;
};
export type CanvasCombo = { id: string; label: string; parent?: string; tone: "baseline" | "derived" | "external" };
export type CanvasApi = { fit: () => void; relayout: () => void };
// CanvasLayout is a G6 layout, named here so an app need not import G6 itself.
export type CanvasLayout = LayoutOptions;

// css reads a theme token when the graph draws, so it follows light and dark.
const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888";

// A Jira status category, done or in progress, or else an Xray run status.
const statusColour = (s?: string) => css(s === "done" ? "--ok-text" : s === "indeterminate" ? "--info-solid" : s ? runStyle(s).colour : "--text-muted");

// edgeColour gives the common link types their own token and any other type
// a stable one from the rest, so a custom type keeps its colour across runs.
const OTHERS = ["--chart-added", "--ok-text", "--info-fg", "--chart-committed"];
export function edgeColour(type: string): string {
  const t = type.toLowerCase();
  // A flow line with no type is plain.
  if (!t) return css("--border-strong");
  if (t.includes("block")) return css("--danger-solid");
  if (t.includes("clon")) return css("--chart-carried");
  if (t.includes("duplic")) return css("--warn-fg");
  if (t.includes("relat")) return css("--text-muted");
  if (t.includes("parent")) return css("--text");
  let h = 0;
  for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return css(OTHERS[h % OTHERS.length]);
}

function data(nodes: CanvasNode[], edges: CanvasEdge[], combos: CanvasCombo[], focus: string | null): GraphData {
  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      combo: n.combo,
      style: {
        // Only a placed node: an undefined x would overwrite a layout's on redraw.
        ...(n.x !== undefined && n.y !== undefined ? { x: n.x, y: n.y } : {}),
        size: (n.cluster ? [150, 30] : [n.width ?? 132, 44]) as [number, number],
        radius: n.cluster ? 15 : 8,
        fill: css("--surface"),
        stroke: n.id === focus ? css("--accent") : n.lit ? css("--danger-solid") : statusColour(n.status),
        lineWidth: n.id === focus ? 3.5 : n.lit ? 2.5 : 1.5,
        lineDash: n.dashed ? [4, 3] : undefined,
        opacity: n.faded ? 0.4 : 1,
        labelText: n.sub ? `${n.label}\n${n.sub}` : n.label,
        labelPlacement: "center" as const,
        labelFill: css("--text"),
        labelFontSize: 12,
        labelWordWrap: true,
        // A narrow placed box (a short release) lets its label run past it.
        labelMaxWidth: n.width === undefined ? 124 : Math.max(n.width - 8, 160),
        // and backs it, so the box's outline does not run through the words.
        labelBackground: n.width !== undefined && n.width < 168,
        labelBackgroundFill: css("--surface"),
        labelBackgroundRadius: 4,
        labelMaxLines: 2,
        badge: !!n.badge,
        badges: n.badge ? [{ text: n.badge, placement: "right-top" as const }] : [],
        cursor: "pointer",
        ...(n.marker ? { size: [10, 10] as [number, number], radius: 5, cursor: "default" as const } : {}),
        // A tick is its label alone: no box, muted, not something to pick.
        ...(n.tick
          ? { size: [n.width ?? 72, 20] as [number, number], fillOpacity: 0, lineWidth: 0, labelFill: css("--text-muted"), labelFontSize: 11, cursor: "default" as const }
          : {}),
      },
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      style: {
        stroke: edgeColour(e.type),
        lineWidth: e.width ?? (e.lit ? 3 : e.type.toLowerCase().includes("parent") ? 2.5 : 1.5),
        labelText: e.label,
        labelFill: css("--text"),
        labelFontSize: 11,
        labelBackground: !!e.label,
        labelBackgroundFill: css("--surface"),
        labelBackgroundRadius: 4,
        labelPadding: [1, 4],
        // An empty dash, not undefined, so an edge that stops being pending
        // turns solid again: a redraw merges styles and keeps an old dash.
        lineDash: e.directed && !e.dashed ? [] : [5, 4],
        endArrow: e.directed,
        opacity: e.faded ? 0.25 : 1,
        // A run's result is its colour, dash and width together.
        ...(e.status ? { stroke: css(runStyle(e.status).colour), lineDash: runStyle(e.status).dash, lineWidth: runStyle(e.status).width + (e.lit ? 1 : 0) } : {}),
      },
    })),
    combos: combos.map((c) => ({
      id: c.id,
      combo: c.parent,
      style: {
        labelText: c.label,
        labelPlacement: "top" as const,
        labelFill: css(c.tone === "external" ? "--text-muted" : "--accent"),
        fill: css(c.tone === "external" ? "--surface" : "--surface-2"),
        stroke: css(c.tone === "external" ? "--border-strong" : "--accent"),
        lineDash: c.tone === "baseline" ? [7, 5] : undefined,
        radius: 14,
        padding: 18,
      },
    })),
  };
}

// NO_COMBOS is one empty list, so a view without groups does not hand the
// canvas a new array, and a redraw, on every render.
const NO_COMBOS: CanvasCombo[] = [];
// still runs a layout without its animation: render() resolves before an
// animated layout ends, so a fit after it measured the old positions (#469).
// A null layout is none: the nodes carry their own x and y.
const still = (l: LayoutOptions | null): LayoutOptions | undefined => (l ? ({ ...l, animation: false }) as LayoutOptions : undefined);
// COMBINED lays out groups and the nodes in them; a view without groups can
// pass its own layout, such as a radial one around a centre.
const COMBINED: LayoutOptions = { type: "combo-combined", spacing: 24, comboPadding: 24 };

// graphImage draws nodes and edges on a graph of its own, off screen, and
// answers with a PNG data URL of all of it. An export wants every node, not
// the part of the canvas the user panned to, and must not move their view
// (#612). The background is the surface, so the theme's text stays legible.
// combos draws the nodes' groups, such as TAM's projects (#700).
export async function graphImage(nodes: CanvasNode[], edges: CanvasEdge[], focus: string | null, layout: LayoutOptions | null, combos = NO_COMBOS): Promise<string> {
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:-20000px;top:0;width:1600px;height:1000px";
  document.body.appendChild(box);
  const g = new Graph({
    container: box,
    animation: false,
    background: css("--surface"),
    node: { type: "rect" },
    combo: { type: "rect" },
    layout: still(layout),
    transforms: ["process-parallel-edges"],
  });
  try {
    g.setData(data(nodes, edges, combos, focus));
    await g.render();
    return await g.toDataURL({ mode: "overall", type: "image/png" });
  } finally {
    g.destroy();
    box.remove();
  }
}

export default function G6Canvas({
  nodes,
  edges,
  combos = NO_COMBOS,
  focus,
  layout = COMBINED,
  follow = true,
  minimap = true,
  fixedViewport = false,
  fit = "all",
  onSelect,
  onSelectEdge,
  onConnect,
  label,
  apiRef,
}: {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  combos?: CanvasCombo[];
  focus: string | null;
  layout?: LayoutOptions | null;
  // follow moves the camera to the focus; a flow keeps its layers in view.
  follow?: boolean;
  // minimap draws the overview corner; a short graph that fits has no use for it.
  minimap?: boolean;
  // With a fixed viewport, graph coordinates match the surrounding HTML.
  fixedViewport?: boolean;
  // fit "top" fits a tall graph to its width and starts at its top, since a
  // long column fitted whole is too small to read (#711).
  fit?: "all" | "top";
  onSelect: (id: string) => void;
  // onSelectEdge reports a click on an edge by its id.
  onSelectEdge?: (id: string) => void;
  // onConnect turns dragging a node into drawing a link to another node,
  // reported as the pair; it replaces dragging the boxes around (#612).
  onConnect?: (source: string, target: string) => void;
  label: string;
  apiRef?: Ref<CanvasApi>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const graph = useRef<Graph | null>(null);
  // What the graph was last laid out from: the issues, links and groups
  // drawn, and the layout. An option that changes them lays it out again
  // (#469). A change of style only, such as the focus or a faded trace, is
  // redrawn in place, so the boxes stay where the analyst panned to.
  const laidOut = useRef<{ shape: string; layout: LayoutOptions | null } | null>(null);
  // Each drawing's number: a slower earlier one must not fit or focus over it.
  const drawing = useRef(0);
  const [failed, setFailed] = useState("");
  const firstLayout = useRef(layout);
  // The latest handler, so the graph made once still calls the current one.
  const pick = useRef(onSelect);
  pick.current = onSelect;
  const pickEdge = useRef(onSelectEdge);
  pickEdge.current = onSelectEdge;
  const connect = useRef(onConnect);
  connect.current = onConnect;
  // Whether the graph made once links by drag, fixed like its first layout.
  const connectable = useRef(!!onConnect);
  // Fixed like the first layout: the graph is made once.
  const withMinimap = useRef(minimap);
  const fixed = useRef(fixedViewport);
  // The colours come from tokens read at draw time, so a theme switch has to
  // draw again; the boxes stay where they are.
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme);
  useEffect(() => {
    const root = document.documentElement;
    const watch = new MutationObserver(() => setTheme(root.dataset.theme));
    watch.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!box.current) return;
    // A new graph has laid nothing out yet. StrictMode makes a second one on
    // mount, and it drew without a layout, every node at 0,0, while this ref
    // still held the first one's (#469).
    laidOut.current = null;
    const g = new Graph({
      container: box.current,
      animation: !fixed.current,
      node: { type: "rect" },
      combo: { type: "rect" },
      layout: still(firstLayout.current),
      behaviors: fixed.current ? [] : [
        "drag-canvas",
        "zoom-canvas",
        connectable.current
          ? {
              type: "create-edge",
              trigger: "drag",
              style: { stroke: css("--accent"), lineDash: [5, 4] },
              // The view journals the link and redraws; returning nothing
              // keeps G6 from adding an edge of its own.
              onCreate: (edge: EdgeData) => {
                connect.current?.(String(edge.source), String(edge.target));
                return undefined;
              },
            }
          : "drag-element",
      ],
      // Two link types between the same pair bend apart instead of overlapping.
      transforms: ["process-parallel-edges"],
      plugins: withMinimap.current ? [{ type: "minimap", key: "minimap", size: [150, 96], position: "left-bottom" }] : [],
    });
    g.on(NodeEvent.CLICK, (e: IElementEvent) => pick.current(e.target.id));
    g.on(EdgeEvent.CLICK, (e: IElementEvent) => pickEdge.current?.(e.target.id));
    graph.current = g;
    const host = box.current;
    const resize = fixed.current && typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          if (graph.current === g) g.setSize(host.clientWidth, host.clientHeight);
        })
      : null;
    resize?.observe(host);
    return () => {
      resize?.disconnect();
      graph.current = null;
      g.destroy();
    };
  }, []);

  useEffect(() => {
    const g = graph.current;
    if (!g) return;
    g.setData(data(nodes, edges, combos, focus));
    const shape = [
      // A placed node that moves, a release whose date changed, lays out again.
      ...nodes.map((n) => `${n.id}@${n.combo ?? ""}@${n.x ?? ""},${n.y ?? ""},${n.width ?? ""}`),
      ...edges.map((e) => e.id),
      ...combos.map((c) => `#${c.id}<${c.parent ?? ""}`),
    ].join(",");
    const before = laidOut.current;
    const moved = !before || before.shape !== shape || before.layout !== layout;
    laidOut.current = { shape, layout };
    // shortcut: going from a layout to none keeps the old one; no view switches.
    const next = still(layout);
    if (before && before.layout !== layout && next) g.setLayout(next);
    const mine = ++drawing.current;
    const live = () => graph.current === g && drawing.current === mine;
    // Fit shrinks a graph that overflows either way and centres it, but never
    // enlarges a small one past its real size. G6's own "overflow" fit waits
    // for the graph to overflow both ways.
    const drawn = fixed.current ? g.render() : moved
      ? g
          .render()
          .then(() => (live() ? g.fitView(fit === "top" ? { when: "always", direction: "x" } : undefined) : undefined))
          // zoomTo does not keep the graph centred, so centre it again.
          .then(() => (live() && g.getZoom() > 1 ? g.zoomTo(1).then(() => g.fitCenter()) : undefined))
          .then(() => (live() && fit === "top" ? g.translateBy([0, 16 - g.getViewportByCanvas([0, g.getCanvas().getBounds().min[1]])[1]], false) : undefined))
      : g.draw();
    drawn
      .then(() => {
        if (!live()) return;
        setFailed("");
        // After a new layout the fit shows everything; moving to the focus
        // then pushed the rest of a grown graph off the canvas (#473).
        if (follow && !moved && focus && g.hasNode(focus)) return g.focusElement(focus, { duration: 500, easing: "ease-in-out" });
      })
      // A render still running when its graph is destroyed fails; only a
      // failure of the live graph is worth showing.
      .catch((e: unknown) => {
        if (graph.current === g) setFailed(e instanceof Error ? e.message : String(e));
      });
  }, [nodes, edges, combos, focus, layout, follow, theme, fit]);

  useImperativeHandle(apiRef, () => ({
    fit: () => void graph.current?.fitView({ when: "always" }, { duration: 400 }),
    relayout: () => void graph.current?.layout(),
  }));

  const zoom = (by: number) => void graph.current?.zoomBy(by, { duration: 200 });
  return (
    <>
      {failed && (
        <p role="alert" className="error-text">
          {`The graph could not be drawn: ${failed}`}
        </p>
      )}
      <div ref={box} className="g6-canvas" role="img" aria-label={label} />
      {!fixedViewport && <div className="g6-zoom-controls" role="group" aria-label="Graph zoom">
        <button type="button" className="btn btn-ghost" aria-label="Zoom in" onClick={() => zoom(1.25)}>
          +
        </button>
        <button type="button" className="btn btn-ghost" aria-label="Zoom out" onClick={() => zoom(0.8)}>
          −
        </button>
      </div>}
    </>
  );
}
