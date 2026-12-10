import { RowLead } from "@agile-suite/core";
import type { Trace, TraceBox } from "./traceModel";

// The keyboard path through the traceability graph (#711): the canvas is an
// image to a screen reader, so every box it draws is also a button here,
// grouped by column, and the chosen box's chain is spelled out beside it.

const text = (b: TraceBox) => (b.word ? `${b.label} ${b.word}` : b.label);

function Row({ box, place, selected, onSelect }: { box: TraceBox; place: "root" | "child"; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <li className="trace-row">
      <RowLead place={place} slot={false} />
      <button type="button" className="trace-row-btn" aria-pressed={selected === box.id} onClick={() => onSelect(box.id)}>
        <span className="mono">{text(box)}</span>
        {box.summary && <span className="muted trace-row-summary">{box.summary}</span>}
      </button>
    </li>
  );
}

// TraceSideList lists the shown boxes: each requirement with its Tests and
// placeholders under it as family rows, then the Tests no requirement covers,
// the executions and what holds them.
export function TraceSideList({ trace, shown, selected, onSelect }: { trace: Trace; shown: Set<string>; selected: string | null; onSelect: (id: string) => void }) {
  const boxes = trace.nodes.filter((n) => shown.has(n.id));
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const under = new Map<string, TraceBox[]>();
  const covered = new Set<string>();
  for (const e of trace.edges) {
    const child = byId.get(e.target);
    if (!byId.has(e.source) || !child || (e.kind !== "covers" && e.kind !== "gap") || !e.source.startsWith("req:")) continue;
    under.set(e.source, [...(under.get(e.source) ?? []), child]);
    covered.add(e.target);
  }
  const reqs = boxes.filter((b) => b.kind === "requirement");
  const loose = boxes.filter((b) => b.kind === "test" && !covered.has(b.id));
  const groups = [
    { title: "Executions", rows: boxes.filter((b) => b.column === 2 && b.kind === "execution") },
    { title: "Held by", rows: boxes.filter((b) => b.column > 2) },
  ];
  const props = { selected, onSelect };
  return (
    <nav className="trace-side" aria-label="Traceability items">
      {reqs.length > 0 && (
        <section>
          <h5>Requirements and their tests</h5>
          <ul className="trace-list">
            {reqs.flatMap((r) => [
              <Row key={r.id} box={r} place="root" {...props} />,
              ...(under.get(r.id) ?? []).map((t) => <Row key={`${r.id}/${t.id}`} box={t} place="child" {...props} />),
            ])}
          </ul>
        </section>
      )}
      {loose.length > 0 && (
        <section>
          <h5>Tests no requirement covers</h5>
          <ul className="trace-list">
            {loose.map((t) => (
              <Row key={t.id} box={t} place="root" {...props} />
            ))}
          </ul>
        </section>
      )}
      {groups.map(
        (g) =>
          g.rows.length > 0 && (
            <section key={g.title}>
              <h5>{g.title}</h5>
              <ul className="trace-list">
                {g.rows.map((b) => (
                  <Row key={b.id} box={b} place="root" {...props} />
                ))}
              </ul>
            </section>
          ),
      )}
    </nav>
  );
}

// TraceDetails spells out the chosen box's chain column by column, and offers
// to draw only that chain.
export function TraceDetails({
  trace,
  selected,
  chain,
  focused,
  onFocus,
  onReset,
}: {
  trace: Trace;
  selected: TraceBox | null;
  chain: Set<string>;
  focused: boolean;
  onFocus: () => void;
  onReset: () => void;
}) {
  if (!selected) {
    return (
      <aside className="trace-details" aria-label="Chosen item">
        <p className="muted">Choose a box, or an item in the list, to light its chain from requirement to what holds the execution.</p>
        {focused && (
          <button type="button" className="btn" onClick={onReset}>
            Show everything
          </button>
        )}
      </aside>
    );
  }
  return (
    <aside className="trace-details" aria-label={`Chain of ${selected.label}`}>
      <span className="muted">{trace.columns[selected.column]}</span>
      <h4 className="mono">{text(selected)}</h4>
      {selected.summary && <p>{selected.summary}</p>}
      {trace.columns.map((title, column) => {
        const items = trace.nodes.filter((n) => n.column === column && n.id !== selected.id && chain.has(n.id));
        return (
          items.length > 0 && (
            <section key={column}>
              <h5>{title}</h5>
              <ul className="trace-chain">
                {items.map((n) => (
                  <li key={n.id}>
                    <span className="mono">{text(n)}</span> {n.summary}
                  </li>
                ))}
              </ul>
            </section>
          )
        );
      })}
      <div className="trace-actions">
        {!focused && (
          <button type="button" className="btn" onClick={onFocus}>
            Focus on this
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={onReset}>
          Show everything
        </button>
      </div>
    </aside>
  );
}
