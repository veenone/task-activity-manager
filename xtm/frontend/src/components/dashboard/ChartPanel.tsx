import { useId, useRef } from "react";
import type { ReactNode } from "react";
import { useChartWidth } from "@agile-suite/core/src/g2/useChartWidth";
import type { Bucket } from "../../api";

// ChartPanel is one dashboard panel: a figure named by its caption, the
// button that opens the list behind it, the box the chart measures its
// width against, and a visually hidden table of the same buckets, which a
// screen reader reads in place of the canvas. TAM's ChartFrame does the same
// for the report charts.

export interface PanelLink {
  label: string;
  onOpen: () => void;
}

interface Props {
  title: string;
  subtitle?: string;
  link?: PanelLink;
  // buckets fill the hidden table; noun names its count column.
  buckets?: Bucket[];
  noun?: string;
  // empty replaces the chart with a sentence when there is nothing to draw.
  empty?: string;
  children: (width: number, titleId: string) => ReactNode;
}

export function ChartPanel({ title, subtitle, link, buckets, noun = "Tests", empty, children }: Props) {
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const width = useChartWidth(box);
  return (
    <figure className="chart-figure stat-panel" aria-labelledby={titleId}>
      <PanelHead titleId={titleId} title={title} subtitle={subtitle} link={link} />
      {empty ? (
        <p className="muted chart-empty">{empty}</p>
      ) : (
        <>
          <div className="chart-box" ref={box}>{children(width, titleId)}</div>
          {buckets && (
            <table className="sr-only">
              <caption>{title}</caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">{noun}</th>
                </tr>
              </thead>
              <tbody>
                {buckets.map((b) => (
                  <tr key={b.label}>
                    <th scope="row">{b.label}</th>
                    <td>{b.count.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </figure>
  );
}

// PanelHead is a panel's title row with its link on the right. The title is
// a heading rather than a figcaption, which may not sit inside the row; the
// figure takes its name from it through aria-labelledby all the same.
export function PanelHead({ titleId, title, subtitle, link }: {
  titleId: string;
  title: string;
  subtitle?: string;
  link?: PanelLink;
}) {
  return (
    <div className="stat-panel-head">
      <h4 id={titleId} className="chart-title stat-panel-title">{title}</h4>
      {subtitle && <span className="stat-panel-sub">{subtitle}</span>}
      {link && (
        <button type="button" className="link-btn stat-panel-link" onClick={link.onOpen}>
          {link.label}
        </button>
      )}
    </div>
  );
}
