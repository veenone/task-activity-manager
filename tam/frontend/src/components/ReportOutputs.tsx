import type { RefObject } from "react";
import { ExportSprintReportPPTX, ExportSprintReportXLSX, PublishSprintReport } from "../api";
import type { ReportDocument, ReportPerson, SprintReport } from "../api";
import { chartImages } from "../lib/chartImage";
import { reportDocument } from "../lib/reportDocument";
import { sprintDoneAgreement } from "../queries/doneAgreement";
import { DocumentOutputs } from "./DocumentOutputs";

// ReportOutputs is the report leaving the screen: a Confluence page, a
// spreadsheet and a deck.
//
// All three render the one document lib/reportDocument builds, so a figure
// reads the same in the app, on the page, in the sheet and on the slide.
// None of them reaches Jira.
//
// The document arrives as a prop rather than being built here, because there
// is more than one kind: a sprint's, and a kanban board's column capacity,
// which has no sprint to build one from. This bar is the buttons, the states
// and the ribbon, and it publishes whatever document it was handed.
//
// Publishing is a write. It happens on this button and never on the view's
// mount, and it says which page it wrote, because a write that answers
// "done" leaves the user to go and find out what it did.
//
// A report that is unavailable has no document at all, which is what leaves
// these three controls disabled with the reason beside them rather than
// letting somebody publish a page of zeroes.
//
// Each publisher carries its own state, and the ribbon under the buttons
// shows all three. They used to share one "running" string and one outcome,
// which meant a confirmation naming a page written to Confluence was wiped
// the moment the user also exported a file. The three finish independently,
// so they report independently.

interface Props {
  profileId: string;
  boardId: number;
  // doc is the report as something other than a screen, null for a report
  // there is nothing to publish. The caller words it, because what a document
  // is built from differs: a sprint report is built from its series, and a
  // kanban board's from the columns in the cache.
  doc: ReportDocument | null;
  // sprint is what a sprint report adds on the click, and its absence is what
  // makes this bar a kanban board's as well. A kanban report has no chart to
  // rasterise and no done agreement to count, so it publishes the document it
  // was given, under the board rather than under a sprint's own page.
  sprint?: {
    report: SprintReport;
    live: boolean;
    // The board allocation (#288), when the view has read it.
    allocation?: ReportPerson[];
    // charts is the report frame the view drew, and the only place a picture
    // is looked for. The charts are in the DOM rather than in the report, so
    // they are collected on the click: rasterising three of them on every
    // render would be work for a button nobody pressed.
    charts: RefObject<HTMLDivElement | null>;
  };
  // menuIn is DocumentOutputs' own: where the three are drawn as one menu.
  menuIn?: HTMLElement | null;
}

const INTRO =
  "The page, the spreadsheet and the deck carry these figures as tables, with the caveats on them, and the charts as pictures. On the page the charts are attached files the page references.";

export function ReportOutputs({ profileId, boardId, doc, sprint, menuIn }: Props) {
  // drawn is a sprint report's document with the pictures of the charts on
  // screen in it, and the sprint's done agreement beside them. The document
  // passed in is what it falls back to, which is the same document without
  // either, and it is the whole answer for a report with no sprint behind it.
  //
  // Both are collected on the click rather than on every render, for the same
  // reason: the pictures cost a rasterise apiece, and what the agreement
  // section says belongs to the moment the page was written. Both reads are
  // local, and a failure in either refuses the publish through run's own
  // error handling rather than writing a report with a section missing.
  async function prepare(built: ReportDocument): Promise<ReportDocument> {
    if (!sprint) return built;
    const { report, live, charts } = sprint;
    const images = await chartImages(charts.current);
    const agreement = await sprintDoneAgreement(profileId, boardId, report.series.sprintId, report.series.issues ?? []);
    return reportDocument(report, live, images, agreement, sprint.allocation) ?? built;
  }

  // A kanban board has no sprint, so the page hangs off the profile's reports
  // root rather than under a sprint's own page, which is what Go answers with
  // for a sprint id no ritual document can be keyed on.
  const sprintId = sprint?.report.series.sprintId ?? 0;
  return (
    <DocumentOutputs
      doc={doc}
      prepare={prepare}
      publish={(built) => PublishSprintReport(profileId, boardId, sprintId, built)}
      exportXlsx={ExportSprintReportXLSX}
      exportPptx={ExportSprintReportPPTX}
      intro={INTRO}
      menuIn={menuIn}
    />
  );
}
