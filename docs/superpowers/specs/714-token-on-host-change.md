# A token stays with its host (#714)

A stored token belongs to the server it was made for. #698 stopped a copied profile from sending its source's token to another host. This change closes the same gap on edits.

## Rule

`profile.CheckHostChange(oldURL, newURL, token, keep)` in `core/profile/hostchange.go` is the one decision. A save that sends no token (blank after trimming) is refused when both URLs name a host and `SameHost` says they differ, unless `keep` is true. A new profile (empty old URL), `demo` and a path or case change on the same host are not a move. The error says what to do: enter a token for the new server, or tick the keep option. `TokenToReuse` takes the same flag for the copy path.

## Where it applies

| Path | Check |
|---|---|
| TAM `UpdateProfile`, `SetConfluenceConfig`, `CreateProfileCopy` | `CheckHostChange` / `Copy` |
| XTM `UpdateProfile`, `SaveBugConnection`, `UpdateConnection`, `CreateProfileCopy` | `CheckHostChange` / `Copy` |
| XTM and PIE `SetConfluenceSettings` | `Manager.SaveConfluence` |
| PIE `UpdateProfile`, `CreateProfileCopy` | `CheckHostChange` / `Copy` |

TAM's `SetConfluenceConfig` used to delete the Confluence token on a new host. It now refuses the save, like the others. `SaveConfluence` used to ask for a token on any changed URL string; it now asks only when the host changes, and still forgets the recorded pages on any new URL.

## The keep flag

A trailing `keepToken bool` argument on each binding, never stored. The form sends `true` only when it offered the option and it was ticked.

## Forms

`hostChanged` in `frontend/core/src/components/profile/profileValidation.ts` mirrors the Go rule and has the same test table. `useProfileForm` exposes `offerKeep`, `keepToken` and `setKeepToken`; the token field shows a note and Save waits while the URL has moved and neither a token nor the option is given. `KeepTokenOption` is the checkbox, shared by TAM's and XTM's Confluence and XTM's bug tracker fields and PIE's own form. The copy form shows it when the copy leaves its source's host. A token typed together with the option is not sent: the option wins.

## Not covered

A real Jira or Confluence was not contacted. `SharedConnections` in PIE copies a TAM or XTM profile's URL with it and does not change.
