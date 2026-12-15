import { useQuery } from "@tanstack/react-query";
import {
  GetExecutionsForPlans,
  GetStatistics,
  GetTraceGraph,
  GetTraceabilitySankey,
  ListBugsWithTests,
  ListContainers,
  ListRequirementsWithCoverage,
  type TraceFilter,
} from "../api";
import { call } from "../lib/apiCall";
import { keys } from "./keys";

// TraceabilityView's read-only loads (Phase 4c). All keys sit under the
// [profileId, "traceability"] prefix so invalidateProfileData refreshes the
// whole view; the graph re-keys on its filters.

// useTraceabilityStats loads the unfiltered profile statistics the view checks
// before drawing.
export function useTraceabilityStats(profileId: string) {
  return useQuery({
    queryKey: keys.traceabilityStats(profileId),
    queryFn: () => call(() => GetStatistics(profileId, "", "", "")),
    enabled: !!profileId,
  });
}

// useTraceabilityReqOptions loads the requirement filter options.
export function useTraceabilityReqOptions(profileId: string) {
  return useQuery({
    queryKey: keys.traceabilityReqOptions(profileId),
    queryFn: () => call(() => ListRequirementsWithCoverage(profileId)),
    enabled: !!profileId,
  });
}

// useTraceGraph loads the traceability graph (#711) for the current filters;
// it re-keys on every one of them.
export function useTraceGraph(profileId: string, filter: TraceFilter) {
  return useQuery({
    queryKey: keys.traceGraph(profileId, filter),
    queryFn: () => call(() => GetTraceGraph(profileId, filter)),
    enabled: !!profileId,
  });
}

// usePlanExecSankey loads the plan -> execution -> status Sankey (#771) for the
// selected plans, executions and the cross-project toggle, while it is shown.
export function usePlanExecSankey(profileId: string, planSel: string[], execSel: string[], crossProject: boolean, shown: boolean) {
  return useQuery({
    queryKey: keys.planExecSankey(profileId, planSel, execSel, crossProject),
    queryFn: () => call(() => GetTraceabilitySankey(profileId, planSel, execSel, crossProject)),
    enabled: !!profileId && shown,
  });
}

// useTraceabilityPlanContainers loads the Test Plan options for the plan filter.
export function useTraceabilityPlanContainers(profileId: string) {
  return useQuery({
    queryKey: keys.traceabilityPlanContainers(profileId),
    queryFn: () => call(() => ListContainers(profileId, "testplan")),
    enabled: !!profileId,
  });
}

// useTraceabilityExecContainers loads the Test Execution containers; the view
// derives the distinct parent options from them.
export function useTraceabilityExecContainers(profileId: string) {
  return useQuery({
    queryKey: keys.traceabilityExecContainers(profileId),
    queryFn: () => call(() => ListContainers(profileId, "testexec")),
    enabled: !!profileId,
  });
}

// useTraceabilityExecutions loads the executions that cascade from the selected
// plans; re-keys on the plan selection.
export function useTraceabilityExecutions(
  profileId: string,
  planSel: string[],
) {
  return useQuery({
    queryKey: keys.traceabilityExecutions(profileId, planSel),
    queryFn: () => call(() => GetExecutionsForPlans(profileId, planSel)),
    enabled: !!profileId,
    // Keep the previous executions visible while a new plan selection loads, so
    // the dropdown count doesn't blink to 0 mid-cascade. The prune effect keys
    // on the query data ref, which placeholderData holds stable during the
    // refetch, so it still prunes only once the new options land.
    placeholderData: (prev) => prev,
  });
}

// useTraceabilityBugs loads the bugs-with-tests list for the cross-project view;
// only fetched while the cross-project toggle is on.
export function useTraceabilityBugs(profileId: string, crossProject: boolean) {
  return useQuery({
    queryKey: keys.traceabilityBugs(profileId),
    queryFn: () => call(() => ListBugsWithTests(profileId)),
    enabled: !!profileId && crossProject,
  });
}
