import type { IssueQuery, TreeQuery } from "../api";

// keys is the single source of query keys, so an invalidation can never
// drift from the read it must refresh. Every key starts with the profile id.
export const keys = {
  issues: (profileId: string, q: IssueQuery) => [profileId, "issues", q] as const,
  issue: (profileId: string, key: string) => [profileId, "issue", key] as const,
  linkedTests: (profileId: string, key: string) =>
    [profileId, "issue", key, "tests"] as const,
  // One issue's worklog: Jira's entries plus the pending ones. It sits under
  // the issue's own key so invalidateWrites refreshes it with everything else
  // a local write can change, and it is only ever fetched while the Work log
  // section is open.
  worklogs: (profileId: string, key: string) =>
    [profileId, "issue", key, "worklogs"] as const,
  // One issue's attachments, Jira's files plus the pending ones. Under the
  // issue's own key for the reason the worklog is.
  attachments: (profileId: string, key: string) =>
    [profileId, "issue", key, "attachments"] as const,
  // One issue's done agreement: the items it is held to and the ticks made
  // against it. The board is in the key because the agreement is a document
  // of the board's, and the sprint because a sprint's additions are part of
  // what its issues are held to. It sits under the issue's own key so an
  // invalidation of that issue refreshes it with everything else.
  doneAgreement: (profileId: string, key: string, boardId: number, sprintId: number) =>
    [profileId, "issue", key, "doneAgreement", boardId, sprintId] as const,
  sprints: (profileId: string) => [profileId, "sprints"] as const,
  // The statuses and people the filter bar offers, read from the cache like
  // the sprints beside it. A sync invalidates it, because a sync is what can
  // add a status or a person the project had not used before.
  filterOptions: (profileId: string) => [profileId, "filterOptions"] as const,
  syncState: (profileId: string) => [profileId, "syncState"] as const,
  pending: (profileId: string) => [profileId, "pending"] as const,
  activity: (profileId: string, key: string) => [profileId, "issue", key, "activity"] as const,
  createFields: (profileId: string, type: string, project = "") => [profileId, "createFields", type, project] as const,
  // The fields Jira lets an issue of this type be edited with. Jira decides
  // that per project and issue type, and a profile has one project, so the
  // type is the whole key: every issue of it shares the answer and asking
  // again per issue would be the same question.
  editableFields: (profileId: string, type: string) => [profileId, "editableFields", type] as const,
  // The journalled edits Jira would refuse, for the whole profile at once,
  // because the dialog that shows them spans every issue with pending work.
  unpushableEdits: (profileId: string) => [profileId, "unpushableEdits"] as const,
  linkTypes: (profileId: string) => [profileId, "linkTypes"] as const,
  // The saved filters and Jira dashboards the Dashboards view picks from,
  // which a sync stores (#689) and so a sync refreshes.
  jiraFilters: (profileId: string) => [profileId, "jiraFilters"] as const,
  jiraDashboards: (profileId: string) => [profileId, "jiraDashboards"] as const,
  // The Dependencies view's graph (#612): a sync stores the links it draws
  // and a local link edit journals them, so both refresh it.
  dependencies: (profileId: string) => [profileId, "dependencies"] as const,
  tree: (profileId: string, q: TreeQuery) => [profileId, "tree", q] as const,
  epics: (profileId: string) => [profileId, "epics"] as const,
  boards: (profileId: string) => [profileId, "boards"] as const,
  boardSprints: (profileId: string, boardId: number) =>
    [profileId, "boardSprints", boardId] as const,
  // One board's sprints with the cards in each, which is the Sprints view's
  // whole read. It is separate from boardSprints, whose rows carry no cards
  // and which the pickers and the ceremonies read.
  boardSprintDetails: (profileId: string, boardId: number) =>
    [profileId, "boardSprintDetails", boardId] as const,
  // Every open sprint across every board the profile has synced, the list a
  // caller with no board of its own offers the Sprint field.
  openSprints: (profileId: string) => [profileId, "openSprints"] as const,
  // The board's open work per assignee (#288). It sits under the board's
  // prefix so whatever refreshes the board refreshes it too.
  boardAllocation: (profileId: string, boardId: number) => [profileId, "board", boardId, "allocation"] as const,
  board: (profileId: string, boardId: number, sprintId: string, swimlane: string) =>
    [profileId, "board", boardId, sprintId, swimlane] as const,
  // What the start dialog opens with: the next sprint's name and the dates
  // the board's own history suggests.
  sprintSuggestion: (profileId: string, boardId: number) =>
    [profileId, "sprintSuggestion", boardId] as const,
  // One sprint's report and its board's velocity table, which arrive
  // together from one call. The board is in the key because a report's done
  // rule comes from its board's last column, so the same sprint reported on
  // from two boards is two different answers. Nothing else belongs here:
  // a rebuild asks the same question as the read beside it, so putting the
  // refresh flag in the key would file the rebuilt report as a second entry
  // and let the view fall back to the stored one.
  sprintReport: (profileId: string, boardId: number, sprintId: number) =>
    [profileId, "sprintReport", boardId, sprintId] as const,
  // The one profile setting the Boards view reads: whether this Jira
  // answered the boards call with no Agile API at all.
  boardsUnavailable: (profileId: string) => [profileId, "boardsUnavailable"] as const,
  // The two profile settings Assigned to me reads to know who "me" is.
  jiraUsername: (profileId: string) => [profileId, "jiraUsername"] as const,
  jiraDisplayName: (profileId: string) => [profileId, "jiraDisplayName"] as const,
  // The Worklog view's read of the reader's own time for a run of days. Every
  // range sits under one prefix, so a local write refreshes the week on
  // screen and the fortnight behind it together.
  worklogWeeks: (profileId: string) => [profileId, "worklogWeek"] as const,
  // The Jira projects a profile covers (#699).
  profileProjects: (profileId: string) => [profileId, "profileProjects"] as const,
  // What the last sync learned the token may do, per project.
  permissions: (profileId: string) => [profileId, "permissions"] as const,
  // The project's releases and components, which a sync rewrites and so do
  // the Releases and Components views' writes. Each view's two reads sit
  // under its catalog key so invalidating it refreshes all three.
  versions: (profileId: string) => [profileId, "versions"] as const,
  versionSummaries: (profileId: string) => [profileId, "versions", "summaries"] as const,
  versionIssues: (profileId: string, id: number) => [profileId, "versions", "issues", id] as const,
  components: (profileId: string) => [profileId, "components"] as const,
  componentSummaries: (profileId: string) => [profileId, "components", "summaries"] as const,
  componentIssues: (profileId: string, id: number) => [profileId, "components", "issues", id] as const,
  worklogWeek: (profileId: string, fromDay: string, toDay: string) =>
    [profileId, "worklogWeek", fromDay, toDay] as const,
  worklogDayHours: (profileId: string) => [profileId, "worklogDayHours"] as const,
  teamLeader: (profileId: string) => [profileId, "teamLeader"] as const,
  teamWorklog: (profileId: string, fromDay: string, toDay: string) => [profileId, "teamWorklog", fromDay, toDay] as const,
};
