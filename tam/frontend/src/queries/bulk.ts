import { useQuery } from "@tanstack/react-query";
import { call } from "@agile-suite/core";
import { ListProjectTypes, ListTaskPresets } from "../api";

const SESSION = 30 * 60 * 1000;

export const bulkKeys = {
  presets: (profileId: string) => ["taskPresets", profileId] as const,
  types: (profileId: string, project: string) => ["bulkTypes", profileId, project] as const,
};

export function useTaskPresets(profileId: string) {
  return useQuery({
    queryKey: bulkKeys.presets(profileId),
    queryFn: () => call(() => ListTaskPresets(profileId)),
    enabled: !!profileId,
  });
}

// The issue types one project offers, "" being the profile's own.
export function useTypesOf(profileId: string, project: string) {
  return useQuery({
    queryKey: bulkKeys.types(profileId, project),
    queryFn: () => call(() => ListProjectTypes(profileId, project)),
    enabled: !!profileId,
    staleTime: SESSION,
    retry: false,
  });
}
