import { useId } from "react";
import type { ReactNode } from "react";
import type { Bucket, Statistics } from "../../api";
import { DuplicatesCard } from "../DuplicatesCard";
import { BucketBars } from "./BucketBars";
import { ChartPanel, PanelHead, type PanelLink } from "./ChartPanel";
import { TrendColumns } from "./TrendColumns";
import type { DashboardTarget } from "./targets";

// DashboardSections is the dashboard under its headline tiles, grouped by
// the question each panel answers: how far testing has got (Progress), what
// state the tests are in (Quality), and what they reach (Coverage). Every
// panel links to the list it summarises.

type Open = (t: DashboardTarget) => void;

export function DashboardSections({ stats, onOpen }: { stats: Statistics; onOpen: Open }) {
  const link = (label: string, target: DashboardTarget): PanelLink => ({ label, onOpen: () => onOpen(target) });
  const tests = link("Open tests", "tests");
  return (
    <>
      <Section title="Progress">
        <Bars
          title="Execution results"
          subtitle={`${stats.executedTests.toLocaleString()} of ${stats.total.toLocaleString()} tests in an execution`}
          buckets={stats.byRunStatus}
          noun="runs"
          outcomes
          link={link("Open containers", "plans")}
          empty="No executions synced."
        />
        <ChartPanel
          title="Updated by month"
          link={tests}
          buckets={stats.updatedTrend}
          empty={stats.updatedTrend.length === 0 ? "No update timestamps available." : undefined}
        >
          {(width, titleId) => <TrendColumns buckets={stats.updatedTrend} width={width} titleId={titleId} />}
        </ChartPanel>
      </Section>
      <Section title="Quality">
        <Bars title="By status" buckets={stats.byStatus} link={tests} />
        <Bars title="By priority" buckets={stats.byPriority} link={tests} />
        <Bars title="Top labels" buckets={stats.byLabel} link={tests} empty="No labels in use." />
        <div className="dashboard-span">
          <DuplicatesCard onOpen={() => onOpen("duplicates")} />
        </div>
      </Section>
      <Section title="Coverage">
        <Bars
          title="Requirement coverage"
          buckets={stats.byCoverage}
          noun="requirements"
          outcomes
          link={link("Open gap analysis", "gaps")}
          empty="No requirements synced."
        />
        <Bars
          title="Tests per requirement"
          buckets={stats.byRequirement}
          link={link("Open requirements", "requirements")}
          empty="No requirements synced."
        />
        <Bars title="By folder (top-level)" buckets={stats.byFolder} link={link("Open folders", "folders")} empty="No folders synced." />
        <Bars title="By component" buckets={stats.byComponent} link={link("Open components", "components")} empty="No components synced." />
        {(stats.testSets > 0 || stats.testPlans > 0 || stats.testExecutions > 0) && (
          <Containers stats={stats} link={link("Open containers", "plans")} />
        )}
      </Section>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="dashboard-section" aria-labelledby={id}>
      <h3 id={id} className="dashboard-section-title">{title}</h3>
      <div className="stat-grid">{children}</div>
    </section>
  );
}

function Bars({ title, subtitle, buckets, noun = "tests", outcomes, link, empty = "No data." }: {
  title: string;
  subtitle?: string;
  buckets: Bucket[];
  noun?: string;
  outcomes?: boolean;
  link: PanelLink;
  empty?: string;
}) {
  return (
    <ChartPanel
      title={title}
      subtitle={subtitle}
      link={link}
      buckets={buckets}
      noun={noun.charAt(0).toUpperCase() + noun.slice(1)}
      empty={buckets.length === 0 ? empty : undefined}
    >
      {(width, titleId) => (
        <BucketBars buckets={buckets} width={width} titleId={titleId} noun={noun} outcomes={outcomes} />
      )}
    </ChartPanel>
  );
}

// Containers is how many Test Sets, Plans and Executions there are and how
// many tests each reaches. Three facts with no shape to them, so a list.
function Containers({ stats, link }: { stats: Statistics; link: PanelLink }) {
  const id = useId();
  const total = stats.total.toLocaleString();
  return (
    <div className="stat-panel" role="group" aria-labelledby={id}>
      <PanelHead titleId={id} title="Test Sets & Plans" link={link} />
      <ul className="container-stat-list">
        <li>
          <span>Test Sets</span>
          <span>{`${stats.testSets} · ${stats.testsInSet.toLocaleString()} of ${total} tests covered`}</span>
        </li>
        <li>
          <span>Test Plans</span>
          <span>{`${stats.testPlans} · ${stats.testsInPlan.toLocaleString()} tests covered`}</span>
        </li>
        <li>
          <span>Test Executions</span>
          <span>{`${stats.testExecutions} · ${stats.executedTests.toLocaleString()} tests executed`}</span>
        </li>
      </ul>
    </div>
  );
}
