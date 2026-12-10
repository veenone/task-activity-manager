import { hostChanged } from "@agile-suite/core";
import { useCallback, useEffect, useState } from "react";
import { GetConfluenceConfig, GetProfileProjects, GetProfileSetting, GetSettings, SetConfluenceConfig, SetExtraProjects, SetProfileSetting } from "../../api";
import type { Profile } from "../../api";
import { readRootPageInput } from "../../lib/confluenceRoot";
import { EXTRA_PROJECTS_NOT_KEYS, parseExtraProjects } from "../../lib/extraProjects";

// REQUIREMENT_TYPE_KEY is the per-profile setting holding the Jira issue type
// name TAM syncs as a requirement. It lives in tam.db, not on the shared
// profile row, so it is read and written separately from the profile itself.
const REQUIREMENT_TYPE_KEY = "requirement_issue_type";

// DETAIL_CACHE_KEY is the per-profile setting holding how long a cached issue
// detail is served before TAM asks Jira again. It lives in tam.db beside the
// requirement type and is read and written the same way.
const DETAIL_CACHE_KEY = "detail_cache_minutes";

export const DETAIL_MINUTES_NOT_A_NUMBER =
  "Minutes is a whole number, such as 10. Use 0 to keep issue details cached until a Refresh.";

// detailMinutesError checks the freshness field. Blank is the default (ten
// minutes) and 0 is the offline setting, so the only thing refused is a value
// that is not a whole number of minutes.
function detailMinutesError(value: string): string {
  const v = value.trim();
  if (v === "" || /^\d+$/.test(v)) return "";
  return DETAIL_MINUTES_NOT_A_NUMBER;
}

// useTamProfileExtras holds what TAM's profile form adds to the shared one:
// the requirement issue type, the issue detail freshness, the Confluence
// Rituals settings, and the application setting that decides whether the
// project key is checked. All of it lives in tam.db, keyed by profile id, so
// it is loaded once the profile exists and written after the profile is.
// copyFromId is the profile a new one opens as a copy of, from its Copy
// action (#698); its settings load at once.
export function useTamProfileExtras(profile: Profile | undefined, copyFromId?: string) {
  const [requirementType, setRequirementType] = useState("");
  const [detailMinutes, setDetailMinutes] = useState("");
  // The profile's other Jira projects as typed, comma separated (#699).
  const [extraProjects, setExtraProjects] = useState("");
  const [confluenceURL, setConfluenceURL] = useState("");
  const [confluenceSpace, setConfluenceSpace] = useState("");
  const [confluenceRootPageID, setConfluenceRootPageID] = useState("");
  const [confluenceToken, setConfluenceToken] = useState("");
  const [confluenceLoaded, setConfluenceLoaded] = useState(false);
  // The URL the stored Confluence token was made for, and the choice to carry
  // that token to another one (#714).
  const [confluenceSavedURL, setConfluenceSavedURL] = useState("");
  const [confluenceKeepTicked, setConfluenceKeepTicked] = useState(false);
  // Where sprint reports are published. Both blank is what every profile had
  // before these existed, and it publishes where it always did: the rituals
  // space, under the sprint's own page or the rituals root.
  const [reportsSpace, setReportsSpace] = useState("");
  const [reportsRootPageID, setReportsRootPageID] = useState("");
  // Whether the project key is checked against Jira's documented shape, an
  // application setting (#99). It starts on, which is both the default and
  // what the field did before the setting existed, so a settings read that is
  // slow or fails leaves the check where it has always been.
  const [checkKeyPattern, setCheckKeyPattern] = useState(true);

  // The id of a profile a new one is copied from while its settings load.
  // Save waits for them: saving blanks would overwrite what the copy took.
  const [copying, setCopying] = useState(copyFromId ?? "");

  // The requirement type is only readable once the profile exists, so a new
  // profile starts blank and saves the field after its id comes back. A copy
  // reads the source's (#698).
  const loadSettings = useCallback((id: string, live: () => boolean) =>
    Promise.all([
      GetProfileSetting(id, REQUIREMENT_TYPE_KEY)
        .then((v) => live() && setRequirementType(v))
        .catch(() => {
          /* a missing setting reads as blank; the placeholder says the default */
        }),
      GetProfileSetting(id, DETAIL_CACHE_KEY)
        .then((v) => live() && setDetailMinutes(v))
        .catch(() => {
          /* same: blank is the default freshness */
        }),
      // The first entry is the profile's own key, which has its own field.
      GetProfileProjects(id)
        .then((v) => live() && setExtraProjects((v ?? []).slice(1).join(", ")))
        .catch(() => {
          /* none read means none shown */
        }),
    ]), []);

  useEffect(() => {
    if (!profile) return;
    let live = true;
    void loadSettings(profile.id, () => live);
    return () => {
      live = false;
    };
  }, [profile, loadSettings]);

  useEffect(() => {
    let live = true;
    GetSettings()
      .then((s) => live && setCheckKeyPattern(s.checkProjectKeyPattern !== false))
      .catch(() => { /* unreadable settings leave the check on, its default */ });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!profile) return;
    let live = true;
    Promise.resolve()
      .then(() => GetConfluenceConfig(profile.id))
      .then((c) => {
        if (!live) return;
        setConfluenceURL(c.baseURL);
        setConfluenceSavedURL(c.baseURL);
        setConfluenceSpace(c.spaceKey);
        setConfluenceRootPageID(c.rootPageID);
        setReportsSpace(c.reportsSpaceKey ?? "");
        setReportsRootPageID(c.reportsRootPageID ?? "");
        setConfluenceLoaded(true);
      })
      .catch(() => { /* optional integration remains blank when unavailable */ });
    return () => { live = false; };
  }, [profile]);

  const minutesError = detailMinutesError(detailMinutes);
  // A Sync against a root page id that is not one answers 404 and offers to
  // create a root nobody needed, so the id is checked where it is typed.
  const rootInput = readRootPageInput(confluenceRootPageID, confluenceURL);
  const extraBad = parseExtraProjects(extraProjects).bad;
  const extraProjectsError = extraBad.length > 0 ? EXTRA_PROJECTS_NOT_KEYS : "";
  // Another Confluence host needs its own token or the keep option; the
  // backend refuses the save otherwise (#714).
  const confluenceMoved = hostChanged(confluenceSavedURL, confluenceURL.trim());
  const confluenceKeep = confluenceMoved && confluenceKeepTicked;
  const confluenceNeedsToken = confluenceMoved && !confluenceKeep && confluenceToken.trim() === "";
  const valid = rootInput.error === "" && minutesError === "" && extraProjectsError === "" && copying === "" && !confluenceNeedsToken;

  // copyFrom fills the fields from the profile a new one starts from. The
  // Confluence token stays out of the form: the backend copies it.
  const copyFrom = useCallback(async (id: string) => {
    setCopying(id);
    try {
      await Promise.all([
        loadSettings(id, () => true),
        Promise.resolve()
          .then(() => GetConfluenceConfig(id))
          .then((c) => {
            setConfluenceURL(c.baseURL);
            setConfluenceSavedURL(c.baseURL);
            setConfluenceSpace(c.spaceKey);
            setConfluenceRootPageID(c.rootPageID);
            setReportsSpace(c.reportsSpaceKey ?? "");
            setReportsRootPageID(c.reportsRootPageID ?? "");
          })
          .catch(() => { /* left blank, as for a new profile */ }),
      ]);
    } finally {
      setCopying((was) => (was === id ? "" : was));
    }
  }, [loadSettings]);

  useEffect(() => {
    if (copyFromId) void copyFrom(copyFromId);
  }, [copyFromId, copyFrom]);

  // fillDemo gives a new demo profile the sample Confluence settings.
  const fillDemo = useCallback(() => {
    setConfluenceURL((value) => value || "demo");
    setConfluenceSpace((value) => value || "DEMO");
    setConfluenceRootPageID((value) => value || "demo-root");
  }, []);

  // saveFor writes the extras for a profile the main write just saved.
  async function saveFor(id: string, isEdit: boolean, demo: boolean) {
    await SetProfileSetting(id, REQUIREMENT_TYPE_KEY, requirementType.trim());
    await SetProfileSetting(id, DETAIL_CACHE_KEY, detailMinutes.trim());
    // A new profile with no extras has nothing to write.
    if (isEdit || extraProjects.trim() !== "") {
      await SetExtraProjects(id, parseExtraProjects(extraProjects).keys);
    }
    const typedConfluence = confluenceURL.trim() || confluenceSpace.trim() || confluenceRootPageID.trim() || reportsSpace.trim();
    if ((isEdit && confluenceLoaded) || (!demo && typedConfluence) || confluenceToken.trim()) {
      await SetConfluenceConfig(id, {
        baseURL: confluenceURL.trim(),
        spaceKey: confluenceSpace.trim(),
        rootPageID: rootInput.id,
        reportsSpaceKey: reportsSpace.trim(),
        reportsRootPageID: reportsRootPageID.trim(),
      }, confluenceToken.trim(), confluenceKeep);
      setConfluenceSavedURL(confluenceURL.trim());
      setConfluenceKeepTicked(false);
      setConfluenceURL(confluenceURL.trim().replace(/\/+$/, ""));
      setConfluenceSpace(confluenceSpace.trim());
      setConfluenceRootPageID(rootInput.id);
      setReportsSpace(reportsSpace.trim());
      setConfluenceLoaded(true);
    }
  }

  return {
    requirementType, setRequirementType, detailMinutes, setDetailMinutes, minutesError,
    extraProjects, setExtraProjects, extraProjectsError,
    confluenceURL, setConfluenceURL, confluenceSpace, setConfluenceSpace,
    confluenceRootPageID, setConfluenceRootPageID, confluenceToken, setConfluenceToken, confluenceLoaded,
    confluenceMoved, confluenceKeep, setConfluenceKeep: setConfluenceKeepTicked,
    reportsSpace, setReportsSpace, reportsRootPageID, setReportsRootPageID,
    rootInput, checkKeyPattern, valid, fillDemo, saveFor, copyFrom,
  };
}

export type TamProfileExtras = ReturnType<typeof useTamProfileExtras>;
