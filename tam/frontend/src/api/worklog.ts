import * as App from "../../wailsjs/go/main/App";
import type { Issue, Worklog } from "./issues";

// LoggedWork is one worklog with the issue it was logged on. summary is what
// Jira calls the issue, for a row the cache does not hold.
export interface LoggedWork {
  key: string;
  summary: string;
  log: Worklog;
}

// WorklogRow is one issue in the Worklog view's grid. assigned says it is the
// reader's and still open. cached says TAM holds it, which is what lets work
// be journalled against it: a row Jira knows and the cache does not is read
// only.
export interface WorklogRow {
  issue: Issue;
  assigned: boolean;
  cached: boolean;
}

export interface WorklogWeekView {
  rows: WorklogRow[];
  entries: LoggedWork[];
  // The days are outside the ones the last sync stored, so there is nothing
  // to draw and the view points at Sync (#689).
  notSynced?: boolean;
  // The Jira instance has its worklog feature turned off, so no sync can fill
  // the view and TAM neither reads nor logs worklogs there.
  worklogsDisabled?: boolean;
}

// SETTING_WORKLOG_DAY_HOURS is the profile setting that holds how many hours
// the reader means to log on a workday. Unset reads as DEFAULT_DAY_HOURS.
export const SETTING_WORKLOG_DAY_HOURS = "worklog_day_hours";
export const DEFAULT_DAY_HOURS = 8;
// MIN_DAY_HOURS and MAX_DAY_HOURS bound the day target the Worklog view takes.
export const MIN_DAY_HOURS = 0.5;
export const MAX_DAY_HOURS = 24;

// WorklogWeek is the reader's own time for the days fromDay to toDay
// ("2026-11-16"): Jira's entries as the last sync stored them and the pending
// ones, with the issues to draw them against. It asks Jira nothing.
export const WorklogWeek: (profileId: string, fromDay: string, toDay: string) => Promise<WorklogWeekView> =
  App.WorklogWeek as unknown as (profileId: string, fromDay: string, toDay: string) => Promise<WorklogWeekView>;

// EditPendingWorklog rewrites an entry Commit has not sent. A blank started
// keeps the entry's own.
export const EditPendingWorklog: (profileId: string, pendingId: number, key: string, timeSpent: string, comment: string, started: string) => Promise<void> =
  App.EditPendingWorklog;

// EditWorklog and DeleteWorklog journal a change to the reader's own entry in
// Jira. was is the entry as shown, which Commit holds Jira's against.
export const EditWorklog: (profileId: string, key: string, was: Worklog, timeSpent: string, comment: string, started: string) => Promise<void> =
  App.EditWorklog as unknown as (profileId: string, key: string, was: Worklog, timeSpent: string, comment: string, started: string) => Promise<void>;
export const DeleteWorklog: (profileId: string, key: string, was: Worklog) => Promise<void> =
  App.DeleteWorklog as unknown as (profileId: string, key: string, was: Worklog) => Promise<void>;

// SETTING_TEAM_LEADER is "1" on a profile whose user leads a team. The leader
// switches it on in the Worklog view; Confluence still decides which member
// pages can be read.
export const SETTING_TEAM_LEADER = "team_leader";

// TeamMember is one member's entries for the week, as a leader reads them from
// the member's own worklog pages. found says a page exists for the year;
// problem says why a page that exists could not be read.
export interface TeamMember {
  user: string;
  found: boolean;
  problem: string;
  entries: LoggedWork[];
}

// TeamWorklogs is every member's entries for the days fromDay to toDay. It
// reads Confluence and writes nothing.
export const TeamWorklogs: (profileId: string, fromDay: string, toDay: string) => Promise<TeamMember[]> =
  App.TeamWorklogs as unknown as (profileId: string, fromDay: string, toDay: string) => Promise<TeamMember[]>;

// WorklogTallyResult is what TallyWorklogPages found and did: the user's
// entries on the Confluence pages, how many Jira already held, how many were
// added, the ones that cannot go to Jira, both totals in seconds, and the
// entries Jira lacks that were not among the approved.
export interface WorklogTallyResult {
  onPage: number;
  inJira: number;
  added: number;
  failed: string[];
  pageSeconds: number;
  jiraSeconds: number;
  missing: LoggedWork[];
}

// TallyWorklogPages adds to Jira the approved page entries Jira does not hold
// (#773) and leaves the pages alone. With none approved it writes nothing and
// answers what is missing.
export const TallyWorklogPages: (profileId: string, approved: LoggedWork[]) => Promise<WorklogTallyResult> =
  App.TallyWorklogPages as unknown as (profileId: string, approved: LoggedWork[]) => Promise<WorklogTallyResult>;
