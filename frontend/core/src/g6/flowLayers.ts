// A path is one issue, or one link, through the layers of a flow: the box it
// sits in on each layer, left to right (#473). type, when given, splits the
// lines between two boxes by it, as the Link map does by link type.
export type FlowPath = { key: string; steps: string[]; type?: string };
export type FlowBox = { id: string; column: number; keys: string[] };
export type FlowLine = {
  id: string;
  source: string;
  target: string;
  type: string;
  keys: string[];
};

// layered groups the paths into one line per pair of boxes on neighbouring
// shown layers. A hidden layer is skipped, so its neighbours join directly.
// A line with fewer keys than min is dropped, and so is a box left without
// a line. Boxes come back layer by layer, in the order the paths met them.
export function layered(
  paths: FlowPath[],
  { hidden, min }: { hidden: Set<number>; min: number },
) {
  const lines = new Map<string, FlowLine>();
  for (const p of paths) {
    const shown = p.steps.flatMap((id, column) =>
      hidden.has(column) ? [] : [{ id, column }],
    );
    for (let i = 1; i < shown.length; i += 1) {
      const [source, target, type] = [
        shown[i - 1].id,
        shown[i].id,
        p.type ?? "",
      ];
      const id = `${source}|${target}|${type}`;
      const line = lines.get(id) ?? { id, source, target, type, keys: [] };
      if (!line.keys.includes(p.key)) line.keys.push(p.key);
      lines.set(id, line);
    }
  }
  const kept = [...lines.values()].filter((l) => l.keys.length >= min);
  const column = new Map(
    paths.flatMap((p) => p.steps.map((id, c) => [id, c] as const)),
  );
  const boxes = new Map<string, FlowBox>();
  for (const l of kept)
    for (const id of [l.source, l.target]) {
      const box = boxes.get(id) ?? {
        id,
        column: column.get(id) ?? 0,
        keys: [],
      };
      for (const k of l.keys) if (!box.keys.includes(k)) box.keys.push(k);
      boxes.set(id, box);
    }
  return {
    boxes: [...boxes.values()].sort((a, b) => a.column - b.column),
    lines: kept,
  };
}

// placeColumns gives each box an x from its column and a y from its row
// (#711), for a flow drawn with no layout so its columns stay strict. The
// first column keeps the order given, with a free row where its group changes;
// each later column sorts by the mean row of its neighbours already placed and
// then pushes rows apart, which keeps most lines short and straight. A box
// with no placed neighbour goes to the end of its column.
export function placeColumns(
  boxes: { id: string; column: number; group?: string }[],
  lines: { source: string; target: string }[],
  { columnGap, rowGap }: { columnGap: number; rowGap: number },
) {
  const placed = new Map<string, { x: number; y: number }>();
  const near = new Map<string, string[]>();
  for (const l of lines) {
    near.set(l.source, [...(near.get(l.source) ?? []), l.target]);
    near.set(l.target, [...(near.get(l.target) ?? []), l.source]);
  }
  const columns = [...new Set(boxes.map((b) => b.column))].sort((a, b) => a - b);
  columns.forEach((column, i) => {
    const mine = boxes.filter((b) => b.column === column);
    const mean = (id: string) => {
      const ys = (near.get(id) ?? []).flatMap((n) => {
        const p = placed.get(n);
        return p ? [p.y] : [];
      });
      return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : Infinity;
    };
    const order = i === 0 ? mine.map((b) => ({ b, want: -Infinity })) : mine.map((b) => ({ b, want: mean(b.id) })).sort((p, q) => p.want - q.want);
    let y = -rowGap;
    order.forEach(({ b, want }, row) => {
      const gap = i === 0 && row > 0 && b.group !== order[row - 1].b.group ? rowGap : 0;
      y = Math.max(y + rowGap + gap, Number.isFinite(want) ? want : 0);
      placed.set(b.id, { x: column * columnGap, y });
    });
  });
  return placed;
}