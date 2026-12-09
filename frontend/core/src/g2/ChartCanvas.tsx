import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Chart, type G2Spec } from "./engine";
import { usePointFocus } from "./usePointFocus";

// ChartCanvas is the one place the suite draws a chart with AntV G2 (#703):
// TAM's report charts draw through it, and XTM's dashboard is meant to. The
// app hands it a spec, the size to draw at, and the points a reader can step
// through; the wrapper owns the chart's life, its colours and its picture.
//
// G2 paints on a canvas, which a screen reader cannot read and a keyboard
// cannot reach. So the canvas is one image named by the caption the app
// gives, and over it sits an SVG of invisible hit targets, one per point the
// app lists, each with the sentence that reads it out. Hovering or focusing
// one shows that sentence; Left and Right step along them (usePointFocus).
//
// Apps import this by path, as they do G6Canvas, so G2 stays out of a
// workspace that never draws a chart.

// Token reads a design token; ChartSpec builds a chart from them. The spec is
// a function so the colours can be read again when the theme changes, and in
// the light palette for a picture.
export type Token = (name: string) => string;
export type ChartSpec = (token: Token) => G2Spec;

// ChartPoint is a hit target in the chart's own pixels: the box a pointer or
// the focus lands on, and the sentence it reads. round draws the box as a
// circle, for a point on a line rather than a bar.
export interface ChartPoint {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  round?: boolean;
}

const token: Token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// inLightPalette reads with the light tokens in force. The tokens are defined
// on :root and overridden under :root[data-theme="dark"], so the light values
// are only reachable by setting that attribute on the document element. The
// finally puts the app's own theme back even when the read throws.
function inLightPalette<T>(read: () => T): T {
  const root = document.documentElement;
  const was = root.dataset.theme;
  root.dataset.theme = "light";
  try {
    return read();
  } finally {
    if (was === undefined) delete root.dataset.theme;
    else root.dataset.theme = was;
  }
}

// sized is a spec at a size, with G2's own tooltip and animation off: the
// hit targets carry the tooltip, and a chart that animates on every redraw
// would replay at each resize and theme change.
const sized = (spec: G2Spec, width: number, height: number) =>
  ({ ...spec, width, height, animate: false, interaction: { tooltip: false } }) as G2Spec;

// picture draws a spec again off screen in the light palette, on the surface
// colour, and answers the base64 of its PNG. Exported documents are read on
// white pages, so a user in dark mode must not publish a dark chart, and a
// PNG with no ground reads as black in a deck.
async function picture(spec: ChartSpec, width: number, height: number): Promise<string> {
  const options = inLightPalette(() => {
    const drawn = sized(spec(token), width, height) as G2Spec & { theme?: Record<string, unknown> };
    return { ...drawn, theme: { ...drawn.theme, view: { viewFill: token("--surface") } } } as G2Spec;
  });
  const box = document.createElement("div");
  box.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;height:${height}px`;
  document.body.appendChild(box);
  const chart = new Chart({ container: box, width, height });
  try {
    chart.options(options);
    await chart.render();
    const canvas = chart.getContext().canvas;
    if (!canvas) return "";
    // render() resolves once the scene is built; drawing it now, rather than
    // on the next frame, is what puts the marks in the picture.
    canvas.render();
    const url = await canvas.getContextService().toDataURL({ type: "image/png" });
    // The base64 the binding carries: Go decodes it and reads the PNG header.
    return url.split(",")[1] ?? "";
  } finally {
    chart.destroy();
    box.remove();
  }
}

// drawn is each chart on screen by its canvas element, and how to picture it.
const drawn = new WeakMap<Element, () => Promise<string>>();

// chartPicture is the PNG of the chart drawn inside scope, or null when there
// is none, which is how a chart with nothing to draw has no picture.
export function chartPicture(scope: Element): Promise<string> | null {
  const canvas = scope.querySelector(".chart-canvas-paint");
  const draw = canvas && drawn.get(canvas);
  return draw ? draw() : null;
}

// useTheme is the document's theme, so a chart redraws with the tokens of the
// one in force.
function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme);
  useEffect(() => {
    const root = document.documentElement;
    const watch = new MutationObserver(() => setTheme(root.dataset.theme));
    watch.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);
  return theme;
}

export default function ChartCanvas({ spec, width, height, labelledBy, points }: {
  spec: ChartSpec;
  width: number;
  height: number;
  // labelledBy is the id of the caption that names the chart.
  labelledBy: string;
  points: ChartPoint[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<Chart | null>(null);
  const [failed, setFailed] = useState("");
  const theme = useTheme();
  const { shown, hit } = usePointFocus(points.length);

  useEffect(() => {
    if (!box.current) return;
    const c = new Chart({ container: box.current });
    chart.current = c;
    return () => {
      chart.current = null;
      c.destroy();
    };
  }, []);

  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    c.options(sized(spec(token), width, height));
    c.render()
      .then(() => setFailed(""))
      // A render still running when its chart is destroyed fails; only a
      // failure of the live chart is worth showing.
      .catch((e: unknown) => {
        if (chart.current === c) setFailed(e instanceof Error ? e.message : String(e));
      });
  }, [spec, width, height, theme]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    drawn.set(el, () => picture(spec, width, height));
    return () => {
      drawn.delete(el);
    };
  }, [spec, width, height]);

  const size: CSSProperties = { width, height };
  const tip = shown !== null && shown < points.length ? points[shown] : null;
  return (
    <div className="chart-canvas" style={size}>
      {failed && (
        <p role="alert" className="error-text">
          {`The chart could not be drawn: ${failed}`}
        </p>
      )}
      <div ref={box} className="chart-canvas-paint" style={size} role="img" aria-labelledby={labelledBy} />
      <svg className="chart-hits" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {points.map((p, i) => (
          <rect
            key={i}
            className="chart-hit"
            x={p.x}
            y={p.y}
            width={p.width}
            height={p.height}
            rx={p.round ? p.width / 2 : 0}
            aria-label={p.label}
            {...hit<SVGRectElement>(i)}
          />
        ))}
      </svg>
      {tip && (
        <div className="chart-tooltip" role="status" style={{ left: tip.x + tip.width / 2, top: tip.y }}>
          {tip.label}
        </div>
      )}
    </div>
  );
}
