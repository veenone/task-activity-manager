import { useState } from "react";
import { createPortal } from "react-dom";
import { Menu, call, errMsg } from "@agile-suite/core";
import type { PublishedPage, ReportDocument } from "../api";
import {
  busyLine,
  isBusyRefusal,
  nothingToPublishLine,
  partlyPublishedLine,
  publishedLine,
  publisherAnnouncement,
  publisherStatusWord,
  savedLine,
} from "../lib/publishText";

// DocumentOutputs is a document leaving the screen: a Confluence page, a
// spreadsheet and a deck. It is the buttons, the per-output states and the
// ribbon, for any view that builds a ReportDocument: the sprint report
// (ReportOutputs), the Releases and Sprints views and the Release timeline.
//
// The caller says how each output is made, because only it knows what the
// document is about: where a page hangs, which export kind names the file.
// prepare is the step that has to wait for the click (rasterising a chart,
// reading a count), so it is not done on every render for a button nobody
// pressed.
//
// Publishing is a write. It happens on the button and never on a view's
// mount, and it says which page it wrote. Each output carries its own state
// because the three finish independently, and one shared state used to wipe a
// confirmation naming a Confluence page the moment a file was also exported.

interface Props {
  // doc is null for a document there is nothing to publish, which leaves the
  // buttons disabled with the reason beside them.
  doc: ReportDocument | null;
  prepare?: (doc: ReportDocument) => Promise<ReportDocument>;
  publish: (doc: ReportDocument) => Promise<PublishedPage>;
  exportXlsx: (doc: ReportDocument) => Promise<string>;
  exportPptx: (doc: ReportDocument) => Promise<string>;
  // What the outputs carry, said before anything has been pressed.
  intro: string;
  // menuIn turns the three buttons into one Actions menu and draws it in
  // that element, for a view whose head has room for one control and whose
  // body has no height to spare for a bar (#768). It is null until the view
  // has mounted the element. The states stay where this component is.
  menuIn?: HTMLElement | null;
}

// A publisher is idle until it is used. "failed" carries a reason, "done"
// carries where the output went, and "warned" carries both: the page that was
// written and the chart that did not reach it. A refused attachment is not a
// failed publish, because the tables on the page are the report.
type Status = "idle" | "running" | "done" | "warned" | "failed";
type Outcome = { status: Status; message: string };

const IDLE: Outcome = { status: "idle", message: "" };

// The three, in the order they are offered. The label is what the ribbon and
// the announcement call each one, so it is a noun for the thing produced
// rather than the verb on the button: a ribbon cell reading "Export a deck"
// would be describing the button, not its state.
const PUBLISHERS = [
  { id: "publish", label: "Confluence page", action: "Publish to Confluence" },
  { id: "xlsx", label: "Spreadsheet", action: "Export a spreadsheet" },
  { id: "pptx", label: "Deck", action: "Export a deck" },
] as const;

type PublisherID = (typeof PUBLISHERS)[number]["id"];

export function DocumentOutputs({ doc, prepare, publish, exportXlsx, exportPptx, intro, menuIn }: Props) {
  const asMenu = menuIn !== undefined;
  const [outcomes, setOutcomes] = useState<Record<PublisherID, Outcome>>({
    publish: IDLE,
    xlsx: IDLE,
    pptx: IDLE,
  });
  // The last change, for the one live region. A screen reader is told what
  // changed rather than having three regions announce at once.
  const [announcement, setAnnouncement] = useState("");

  function set(id: PublisherID, label: string, next: Outcome) {
    setOutcomes((prev) => ({ ...prev, [id]: next }));
    setAnnouncement(publisherAnnouncement(label, next.status, next.message));
  }

  // An export answers with the path it wrote, or "" when the user closed the
  // save dialog. Nothing was written then, so the publisher goes back to
  // idle: a cancel is neither a success to announce nor a failure to colour.
  function outcomeOf(message: string): Outcome {
    return message ? { status: "done", message } : IDLE;
  }

  function run(id: PublisherID, label: string, action: () => Promise<Outcome>) {
    set(id, label, { status: "running", message: "" });
    void call(action)
      .then((next) => set(id, label, next))
      .catch((e) => set(id, label, { status: "failed", message: errMsg(e) }));
  }

  // One at a time, because two exports would put two save dialogs on screen
  // and publishing takes the profile's lock. Which one is running is what
  // the ribbon now says.
  const running = PUBLISHERS.find((p) => outcomes[p.id].status === "running");
  const busy = running !== undefined || !doc;

  function onRun(id: PublisherID, label: string) {
    if (!doc) return;
    const ready = async () => (prepare ? prepare(doc) : doc);
    if (id === "publish") {
      run(id, label, async () => {
        // A warning means the page is written and a chart is not on it. The
        // page is the outcome either way, so it is named either way.
        const page = await publish(await ready());
        return page.warning
          ? { status: "warned", message: partlyPublishedLine(page.title, page.warning) }
          : { status: "done", message: publishedLine(page.title) };
      });
      return;
    }
    const exportIt = id === "xlsx" ? exportXlsx : exportPptx;
    run(id, label, async () => {
      const path = await exportIt(await ready());
      return outcomeOf(path ? savedLine(path) : "");
    });
  }

  // Whether the ribbon has anything to report. Issue #90 gave an unused
  // publisher the word "Ready" so that a blank cell beside two filled ones
  // would not read as a problem, and that still holds once the ribbon is
  // live. It was never a reason to mount three cells saying "Ready" under
  // three enabled buttons before anything has run: they state what the
  // buttons state, and this view pays for every row out of the velocity
  // table's height.
  const used = PUBLISHERS.some((p) => outcomes[p.id].status !== "idle");

  return (
    <>
      {/* The buttons and nothing else. This used to be a .report-actions
          nested inside the view's own .report-actions, so one rule carrying
          flex-wrap and a 70ch cap applied twice and the strip wrapped to
          three rows at every width. The row is its own class now and the view
          owns the bar around it. */}
      {asMenu ? (
        menuIn && createPortal(
          <Menu
            label="Actions"
            align="right"
            triggerClassName="btn"
            title={intro}
            items={PUBLISHERS.map((p) => ({ key: p.id, label: p.action, disabled: busy, onClick: () => onRun(p.id, p.label) }))}
          />,
          menuIn,
        )
      ) : (
        <div className="report-outputs-row">
          {PUBLISHERS.map((p) => (
            <button key={p.id} type="button" className="btn" disabled={busy} onClick={() => onRun(p.id, p.label)}>
              {p.action}
            </button>
          ))}
        </div>
      )}
      {/* One region for all three. Three of them announce over each other,
          and a region mounted with its text already inside announces
          unreliably, so this one is always present and only its text
          changes. */}
      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
      {/* One slot under the buttons, never empty and never twice filled: the
          reason the controls are dead, or what the outputs will carry before
          anyone has pressed one, or where the three of them got to. The
          guidance used to be a flex item inside the button strip, 233
          characters of it, which is what guaranteed the wrap. */}
      {!doc ? (
        <p className="muted small report-outputs-note">{nothingToPublishLine()}</p>
      ) : !used ? (
        // A menu keeps the sentence on its trigger: the bar it used to open
        // is the height the view asked to have back.
        !asMenu && <p className="muted small report-outputs-note">{intro}</p>
      ) : (
      <ul className="report-ribbon">
        {PUBLISHERS.map((p) => {
          const o = outcomes[p.id];
          return (
            // The accessible name is the label and the state together, so a
            // reader moving through the ribbon hears which publisher each
            // cell is about.
            <li
              key={p.id}
              className={`report-ribbon-item report-ribbon-${o.status}`}
              aria-label={`${p.label}: ${publisherStatusWord(o.status)}`}
            >
              <span className="report-ribbon-label">{p.label}</span>
              <span className="report-ribbon-state">{publisherStatusWord(o.status)}</span>
              {(o.status === "done" || o.status === "warned") && (
                <span className="muted small report-ribbon-note">{o.message}</span>
              )}
              {o.status === "failed" && (
                <span className="error-text small report-ribbon-note" role="alert">
                  {isBusyRefusal(o.message) ? busyLine(o.message) : o.message}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      )}
    </>
  );
}
