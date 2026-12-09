import { useEffect, useRef, useState } from "react";
import { GetExecChildLinkType, ListRequirementLinkTypeDetails, SetExecChildLinkType, errMsg } from "../../api";

export interface LinkTypeOption {
  name: string;
  inward: string;
  outward: string;
}

// useExecNesting holds the Jira link type an Xray profile reads as "contains"
// for Test Executions held by other Test Executions (#688). The list comes
// from the profile's own instance, so it is only offered when editing a saved
// Xray profile. Like the bug tracker, it is its own write after the profile
// save; an empty value turns nesting off.
export function useExecNesting(profileId: string | undefined, active: boolean) {
  const [types, setTypes] = useState<LinkTypeOption[]>([]);
  const [stored, setStored] = useState("");
  const [linkType, setLinkType] = useState("");
  const [loadError, setLoadError] = useState("");

  const loadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!active || !profileId || loadedFor.current === profileId) return;
    loadedFor.current = profileId;
    let cancelled = false;
    Promise.all([GetExecChildLinkType(profileId), ListRequirementLinkTypeDetails(profileId)])
      .then(([current, list]) => {
        if (cancelled) return;
        setStored(current);
        setLinkType(current);
        setTypes(list ?? []);
        setLoadError("");
      })
      .catch((e) => {
        if (cancelled) return;
        loadedFor.current = null;
        setLoadError(errMsg(e));
      });
    return () => {
      cancelled = true;
    };
  }, [active, profileId]);

  // save writes the choice for a profile that was just saved. A failure comes
  // back as a warning, since the profile itself is already saved.
  async function save(id: string): Promise<string | void> {
    if (!active || loadError || linkType === stored) return;
    try {
      await SetExecChildLinkType(id, linkType);
      setStored(linkType);
    } catch (e) {
      return `Profile saved, but the nested executions link type could not be saved: ${errMsg(e)}`;
    }
  }

  return { active, types, linkType, setLinkType, loadError, save };
}

export type ExecNesting = ReturnType<typeof useExecNesting>;
