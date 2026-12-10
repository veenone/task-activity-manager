import { useEffect, useRef, useState } from "react";
import { hostChanged } from "@agile-suite/core";
import { ConfluenceSettings, SetConfluenceSettings, errMsg } from "../../api";
import type { profile } from "../../../wailsjs/go/models";

const NONE: profile.ConfluenceConfig = { baseURL: "", spaceKey: "", rootPageID: "", reportsSpaceKey: "", reportsRootPageID: "" };

// useConfluence holds where a profile's review sessions are published (#697).
// The settings are core's, shared with TAM, so the fields XTM does not show
// (TAM's reports space) are carried through a save unchanged. active is false
// on a workspace connection, which has no Confluence of its own.
export function useConfluence(profileId: string | undefined, active: boolean) {
  const [stored, setStored] = useState<profile.ConfluenceConfig>(NONE);
  const [url, setUrl] = useState("");
  const [space, setSpace] = useState("");
  const [parent, setParent] = useState("");
  const [token, setToken] = useState("");
  // The choice to carry the stored token to another host (#714).
  const [keepTicked, setKeepTicked] = useState(false);
  // A failed load blocks Save, so unreadable settings are never overwritten.
  const [loadError, setLoadError] = useState("");

  const loadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!active || !profileId || loadedFor.current === profileId) return;
    loadedFor.current = profileId;
    let cancelled = false;
    ConfluenceSettings(profileId).then(
      (c) => {
        if (cancelled) return;
        setStored(c);
        setUrl(c.baseURL);
        setSpace(c.spaceKey);
        setParent(c.rootPageID);
        setLoadError("");
      },
      (e) => {
        if (cancelled) return;
        loadedFor.current = null;
        setLoadError(errMsg(e));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [active, profileId]);

  // A URL with no space key is an edit in progress; Save waits for it.
  const partial = active && url.trim() !== "" && space.trim() === "";
  // Another Confluence host needs its own token or the keep option; the
  // backend refuses the save otherwise (#714).
  const moved = active && hostChanged(stored.baseURL, url.trim());
  const keepToken = moved && keepTicked;
  const valid = !partial && (!active || loadError === "") && !(moved && !keepToken && token.trim() === "");
  const changed =
    url.trim() !== stored.baseURL || space.trim() !== stored.spaceKey || parent.trim() !== stored.rootPageID || token.trim() !== "";

  // save writes the settings for a profile that was just saved. The profile
  // exists by then, so a failure comes back as a warning.
  async function save(id: string): Promise<string | void> {
    if (!active || !changed) return;
    const next = { ...stored, baseURL: url.trim(), spaceKey: space.trim(), rootPageID: parent.trim() };
    try {
      await SetConfluenceSettings(id, next, token.trim(), keepToken);
      setKeepTicked(false);
      setStored(next);
      setToken("");
    } catch (e) {
      return `Profile saved, but the Confluence settings could not be saved: ${errMsg(e)}`;
    }
  }

  return {
    hasToken: stored.baseURL !== "", url, setUrl, space, setSpace, parent, setParent, token, setToken, moved, keepToken, setKeepToken: setKeepTicked,
    loadError, partial, valid, save,
  };
}

export type ConfluenceSettingsState = ReturnType<typeof useConfluence>;
