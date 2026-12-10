import { PublishReportDocument, ExportReportPPTX, ExportReportXLSX } from "../api";
import type { ReportDocument } from "../api";
import { DocumentOutputs } from "./DocumentOutputs";

// ViewOutputs is DocumentOutputs for a view's own document (Releases, Sprints,
// the Release timeline): the page goes under the profile's reports root and the
// files are named for kind. build is the click-time step for what a view has
// to gather first, such as each release's issues.
export function ViewOutputs({ profileId, kind, doc, build, intro }: {
  profileId: string;
  kind: "releases" | "sprints" | "release-timeline";
  doc: ReportDocument | null;
  build?: (doc: ReportDocument) => Promise<ReportDocument>;
  intro: string;
}) {
  return (
    <DocumentOutputs
      doc={doc}
      prepare={build}
      publish={(d) => PublishReportDocument(profileId, d)}
      exportXlsx={(d) => ExportReportXLSX(kind, d)}
      exportPptx={(d) => ExportReportPPTX(kind, d)}
      intro={intro}
    />
  );
}
