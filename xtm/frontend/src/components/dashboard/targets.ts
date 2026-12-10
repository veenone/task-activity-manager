// DashboardTarget names the list a dashboard tile or panel opens. The
// Dashboard only names it; MainView turns it into a view, a browse grouping
// or the pending changes dialog, so the dashboard knows nothing of routing.
export type DashboardTarget =
  | "tests"
  | "folders"
  | "components"
  | "plans"
  | "pending"
  | "requirements"
  | "gaps"
  | "duplicates";
