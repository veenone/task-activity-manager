// useTokenMove holds the keep option for one stored token whose URL the form
// can change (#714): the Confluence token, XTM's bug tracker and PIE's Jira
// token. useProfileForm does the same for the shared Jira token itself.
import { useState } from "react";
import { tokenMove } from "../profileValidation";

// storedUrl is the URL the stored token was made for ("" when none is
// stored); url and token are what the form holds now. blocks is true while
// Save must wait: the URL left the stored host with neither a new token nor
// the keep option. keeps is what the save call sends as keepToken.
export function useTokenMove(storedUrl: string, url: string, token: string) {
  const [keep, setKeep] = useState(false);
  const move = storedUrl ? tokenMove(storedUrl, url.trim()) : { moved: false, canKeep: false };
  const keeps = move.moved && move.canKeep && keep;
  return { ...move, keep, setKeep, keeps, blocks: move.moved && !keeps && token.trim() === "" };
}

export type TokenMove = ReturnType<typeof useTokenMove>;
