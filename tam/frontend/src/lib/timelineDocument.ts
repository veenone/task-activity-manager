import type { ReportDocument } from "../api";
import { releaseSections } from "./releasesDocument";
import type { ReleaseRow } from "./releasesDocument";

// timelineDocument is the Release timeline as something other than a screen
// (#692): a first section holding the timeline picture, then one section per
// release as the Releases export has them. image is the PNG data URL G6
// drew, or "" when it could not be, in which case the section says so and
// the releases are still exported: the picture is not worth losing the rest.
export function timelineDocument(title: string, rows: ReleaseRow[], image: string): ReportDocument | null {
  if (!rows.length) return null;
  const data = image.replace(/^data:image\/png;base64,/, "");
  const first = {
    heading: "Timeline",
    lines: data ? [] : ["The timeline picture could not be drawn. The releases below are complete."],
    table: { columns: [], rows: [] },
    notes: [],
    images: data ? [{ name: "release-timeline.png", alt: "Release timeline: releases by date, left to right.", data }] : [],
  };
  return { title, sections: [first, ...releaseSections(rows)] };
}
