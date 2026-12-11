import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { call } from "@agile-suite/core";
import { DEFAULT_DAY_HOURS, DeleteWorklog, EditPendingWorklog, EditWorklog, GetProfileSetting, SETTING_TEAM_LEADER, SETTING_WORKLOG_DAY_HOURS, SetProfileSetting, TeamWorklogs, WorklogWeek } from "../api";
import type { Worklog } from "../api";
import { invalidateWrites } from "./invalidate";
import { keys } from "./keys";

// useWorklogWeek is the reader's own time for a run of days, read from what
// the last sync stored (#689). A sync, a commit and every local write
// invalidate it; a failure is shown rather than retried behind the reader's
// back.
export function useWorklogWeek(profileId: string, fromDay: string, toDay: string) {
  return useQuery({
    queryKey: keys.worklogWeek(profileId, fromDay, toDay),
    queryFn: () => call(() => WorklogWeek(profileId, fromDay, toDay)),
    enabled: !!profileId,
    retry: false,
  });
}

// dayHours reads the stored target. Anything that is not a number of hours a
// day can hold falls back to the default rather than drawing every day as
// complete or as impossible.
export function dayHours(stored: string | undefined): number {
  const n = Number(stored);
  return stored && Number.isFinite(n) && n > 0 && n <= 24 ? n : DEFAULT_DAY_HOURS;
}

export function useDayHours(profileId: string) {
  return useQuery({
    queryKey: keys.worklogDayHours(profileId),
    queryFn: () => call(() => GetProfileSetting(profileId, SETTING_WORKLOG_DAY_HOURS)),
    enabled: !!profileId,
    select: dayHours,
  });
}

export function useSetDayHours(profileId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (hours: number) => call(() => SetProfileSetting(profileId, SETTING_WORKLOG_DAY_HOURS, String(hours))),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.worklogDayHours(profileId) }),
  });
}

// useTeamLeader reads whether the profile's user leads a team.
export function useTeamLeader(profileId: string) {
  return useQuery({
    queryKey: keys.teamLeader(profileId),
    queryFn: () => call(() => GetProfileSetting(profileId, SETTING_TEAM_LEADER)),
    enabled: !!profileId,
    select: (v) => v === "1",
  });
}

export function useSetTeamLeader(profileId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (leader: boolean) => call(() => SetProfileSetting(profileId, SETTING_TEAM_LEADER, leader ? "1" : "")),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.teamLeader(profileId) }),
  });
}

// useTeamWorklogs reads every member's entries for a week. It runs only while
// the leader setting is on, and a failure is shown rather than retried.
export function useTeamWorklogs(profileId: string, fromDay: string, toDay: string, enabled: boolean) {
  return useQuery({
    queryKey: keys.teamWorklog(profileId, fromDay, toDay),
    queryFn: () => call(() => TeamWorklogs(profileId, fromDay, toDay)),
    enabled: enabled && !!profileId,
    retry: false,
  });
}

export interface WorklogEdit {
  // was is the entry as shown, and from the issue it is on.
  was: Worklog;
  from: string;
  key: string;
  timeSpent: string;
  comment: string;
  started: string;
}

// useEditWorklog corrects an entry: one the journal holds is rewritten in its
// row, one Jira holds is journalled as a change to it.
export function useEditWorklog(profileId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ was, key, timeSpent, comment, started }: WorklogEdit) =>
      call(() =>
        was.pending && !was.id
          ? EditPendingWorklog(profileId, was.pendingId ?? 0, key, timeSpent, comment, started)
          : EditWorklog(profileId, key, was, timeSpent, comment, started),
      ),
    onSuccess: (_, v) => Promise.all([invalidateWrites(qc, profileId, v.from), invalidateWrites(qc, profileId, v.key)]),
  });
}

export function useDeleteWorklog(profileId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, was }: { key: string; was: Worklog }) => call(() => DeleteWorklog(profileId, key, was)),
    onSuccess: (_, v) => invalidateWrites(qc, profileId, v.key),
  });
}
