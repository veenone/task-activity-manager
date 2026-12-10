import type { ReactNode } from "react";
import type { ProfileFormApi, ReuseCandidate } from "./useProfileForm";
import { KeepTokenOption } from "./KeepTokenOption";
import { Icon } from "../../EditorToolbar/icons";

export type { ReuseWording } from "./StartFrom";

interface Props<C extends ReuseCandidate> {
  f: ProfileFormApi<C>;
  // Shown instead of the token field (XTM's Kiwi username and password).
  credential?: ReactNode;
}

// TokenFields is the personal access token with its show and hide toggle.
// The profile to start from is picked above the fields (ProfileStartFrom); the
// token field goes away once one is picked, and comes back when the URL
// leaves that profile's host (#698).
export function TokenFields<C extends ReuseCandidate>({ f, credential }: Props<C>) {
  const offerReuse = !f.isEdit && f.reusable.length > 0;
  const placeholder = f.isEdit
    ? f.offerKeep ? "Token for the new server" : "Leave blank to keep the current token"
    : f.demoFree
      ? "not needed for a demo profile"
      : "Jira PAT (stored in Windows Credential Manager)";
  return (
    <>
      {f.needsNewToken && (
        <p className="field-hint muted">
          This copy points at another server than the profile it starts from, so it needs its own token.
        </p>
      )}
      {f.isEdit && f.offerKeep && (
        <p className="field-hint muted">
          This URL points at another server than the one the saved token was made for, so enter a token for it.
        </p>
      )}
      {(f.isEdit || f.reuseFrom === "" || f.needsNewToken) && (credential ?? (
        <label>
          {offerReuse ? "New token" : "Personal Access Token"}
          <div className="pat-field">
            <input
              type={f.showToken ? "text" : "password"}
              value={f.token}
              onChange={(e) => f.setToken(e.target.value)}
              placeholder={placeholder}
              autoComplete="off"
            />
            <button
              type="button"
              className="btn btn-ghost pat-toggle"
              onClick={() => f.setShowToken((v) => !v)}
              title={f.showToken ? "Hide token" : "Show token"}
              aria-label={f.showToken ? "Hide token" : "Show token"}
            >
              <Icon name={f.showToken ? "eyeOff" : "eye"} />
            </button>
          </div>
        </label>
      ))}
      {f.offerKeep && <KeepTokenOption checked={f.keepToken} onChange={f.setKeepToken} />}
    </>
  );
}
