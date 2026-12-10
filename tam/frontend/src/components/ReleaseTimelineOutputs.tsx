import { useQueryClient } from "@tanstack/react-query";
import type { VersionSummary } from "../api";
import { timelineDocument } from "../lib/timelineDocument";
import type { CanvasEdge, CanvasNode } from "@agile-suite/core";
import { versionIssuesOptions } from "../queries/releases";
import { ViewOutputs } from "./ViewOutputs";

// ReleaseTimelineOutputs publishes or saves the Release timeline (#692): the
// timeline drawn off screen, and each release with its issues by type. The
// issues and the picture are read when a button is pressed.
export function ReleaseTimelineOutputs({ profileId, name, releases, nodes, edges }: {
  profileId: string;
  name: string;
  releases: VersionSummary[];
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}) {
  const cache = useQueryClient();
  const title = `${name} release timeline`;

  async function build() {
    let image = "";
    try {
      // G6 is loaded with the view, not with the app.
      const { graphImage } = await import("@agile-suite/core/src/g6/G6Canvas");
      image = await graphImage(nodes, edges, null, null);
    } catch {
      image = "";
    }
    const rows = [];
    for (const release of releases) rows.push({ release, issues: await cache.fetchQuery(versionIssuesOptions(profileId, release.id)) });
    return timelineDocument(title, rows, image)!;
  }

  return (
    <ViewOutputs
      profileId={profileId}
      kind="release-timeline"
      doc={timelineDocument(title, releases.map((release) => ({ release, issues: [] })), "")}
      build={build}
      intro="The page, the spreadsheet and the deck hold the timeline as a picture and one section per release, with its dates, status, progress and issues by type."
    />
  );
}
