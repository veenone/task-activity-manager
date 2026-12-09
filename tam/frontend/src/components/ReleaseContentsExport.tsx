import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errMsg } from "@agile-suite/core";
import { ExportReleaseContents, type ReleaseContentsExportRow, type VersionSummary } from "../api";
import { groupReleaseIssues, orderReleaseContents, releaseContentsState } from "../lib/releaseContents";
import { versionIssuesOptions } from "../queries/releases";

export function ReleaseContentsExport({ profileId, releases, today }: {
  profileId: string;
  releases: VersionSummary[];
  today: string;
}) {
  const cache = useQueryClient();
  const save = useMutation({
    mutationFn: async () => {
      const document: ReleaseContentsExportRow[] = [];
      for (const release of orderReleaseContents(releases)) {
        const issues = await cache.fetchQuery(versionIssuesOptions(profileId, release.id));
        document.push({
          name: release.name,
          state: releaseContentsState(release, today),
          groups: groupReleaseIssues(issues).map(([status, group]) => ({
            status,
            issues: group.map(({ key, summary }) => ({ key, summary })),
          })),
        });
      }
      return ExportReleaseContents(profileId, document);
    },
  });

  return (
    <>
      <button type="button" className="btn" disabled={save.isPending || releases.length === 0} onClick={() => save.mutate()}>
        {save.isPending ? "Exporting…" : "Export to Excel"}
      </button>
      {save.isError && <p className="error-text" role="alert">Could not export release contents. {errMsg(save.error)}</p>}
      {save.data && <p className="muted" role="status">Saved {save.data}</p>}
    </>
  );
}
