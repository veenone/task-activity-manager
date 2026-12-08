import { useMemo, useState } from "react";
import type { SortColumn, VersionSummary } from "../api";
import { implemented } from "../lib/releaseTimeline";
import { sortIssues } from "../lib/releases";
import { useVersionIssues } from "../queries/releases";
import { IssueTable } from "./IssueTable";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

interface Props {
  profileId: string;
  release: VersionSummary;
  selectedKey: string;
  onSelectIssue: (key: string) => void;
}

// ReleaseImplemented is what the release picked on the timeline delivered
// (#691): its finished issues, one table per issue type with the count in
// the heading, and how many of its issues are still open.
export function ReleaseImplemented({ profileId, release, selectedKey, onSelectIssue }: Props) {
  const issuesQuery = useVersionIssues(profileId, release.id);
  const [sort, setSort] = useState<SortColumn | "">("");
  const [desc, setDesc] = useState(false);
  const { groups, open } = useMemo(() => implemented(issuesQuery.data ?? []), [issuesQuery.data]);

  function onSort(column: SortColumn) {
    if (sort === column) setDesc(!desc);
    else {
      setSort(column);
      setDesc(false);
    }
  }

  function body() {
    if (issuesQuery.isError) return <p className="error-text">{`Could not load this release's issues: ${issuesQuery.error.message}`}</p>;
    if (issuesQuery.isLoading) return <p className="muted">Loading the issues</p>;
    if (groups.length === 0) return <p className="muted">{open ? "Nothing in this release is finished yet." : "No issue TAM holds is in this release."}</p>;
    // The first table says the order; the rest share it, as they share the sort.
    return groups.map((g, i) => (
      <div key={g.label} className="release-type-group">
        <h4 className="release-type-name">{`${g.label} (${g.issues.length})`}</h4>
        <IssueTable issues={sortIssues(g.issues, sort, desc)} selectedKey={selectedKey} onSelect={onSelectIssue} sort={sort} desc={desc} onSort={onSort} hideOrder={i > 0} />
      </div>
    ));
  }

  return (
    <section className="release-section" aria-label={`What ${release.name} implemented`}>
      <div className="release-section-head">
        <h3 className="release-section-name">{release.name}</h3>
        {issuesQuery.data && <span className="muted small">{`${count(open, "issue")} still open`}</span>}
      </div>
      {body()}
    </section>
  );
}
