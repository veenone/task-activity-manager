import { useQuery } from "@tanstack/react-query";
import { call } from "@agile-suite/core";
import { GetProfileProjects } from "../api";
import { keys } from "./keys";

// useProfileProjects is the Jira projects a profile covers, its own key first.
// A profile with one project gets a one-entry list, which is how the views
// know to leave their project controls out (#699).
export function useProfileProjects(profileId: string) {
  return useQuery({
    queryKey: keys.profileProjects(profileId),
    queryFn: () => call(() => GetProfileProjects(profileId)),
    enabled: !!profileId,
  });
}
