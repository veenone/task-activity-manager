import { useEffect, useRef, useState } from "react";
import { useTokenMove } from "@agile-suite/core";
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

  // The stored token belongs to the stored URL's server (#714).
  const move = useTokenMove(stored.baseURL, url, token);
  // A URL with no space key is an edit in progress; Save waits for it, and
  // for a token or the keep option when the URL moved to another server.
  const partial = active && url.trim() !== "" && space.trim() === "";
  const valid = !partial && (!active || (loadError === "" && !move.blocks));
  const changed =
    url.trim() !== stored.baseURL || space.trim() !== stored.spaceKey || parent.trim() !== stored.rootPageID || token.trim() !== "";

  // save writes the settings for a profile that was just saved. The profile
  // exists by then, so a failure comes back as a warning.
  async function save(id: string): Promise<string | void> {
    if (!active || !changed) return;
    const next = { ...stored, baseURL: url.trim(), spaceKey: space.trim(), rootPageID: parent.trim() };
    try {
      await SetConfluenceSettings(id, next, move.keeps ? "" : token.trim(), move.keeps);
      setStored(next);
      setToken("");
      move.setKeep(false);
    } catch (e) {
      return `Profile saved, but the Confluence settings could not be saved: ${errMsg(e)}`;
    }
  }

  return {
    hasToken: stored.baseURL !== "", url, setUrl, space, setSpace, parent, setParent, token, setToken, move,
    loadError, partial, valid, save,
  };
}

export type ConfluenceSettingsState = ReturnType<typeof useConfluence>;
