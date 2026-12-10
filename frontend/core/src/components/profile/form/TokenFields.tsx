import type { ReactNode } from "react";
import type { ProfileFormApi, ReuseCandidate } from "./useProfileForm";
import { Icon } from "../../EditorToolbar/icons";
import { KeepToken } from "./KeepToken";

export type { ReuseWording } from "./StartFrom";

interface Props<C extends ReuseCandidate> {
  f: ProfileFormApi<C>;
  // Shown instead of the token field (XTM's Kiwi username and password).
  credential?: ReactNode;
  // What the keep option calls the credential: "token", or "credential".
  what?: string;
}

// TokenFields is the personal access token with its show and hide toggle.
// The profile to start from is picked above the fields (ProfileStartFrom); the
// token field goes away once one is picked, and comes back when the URL
// leaves that profile's host (#698). An edit whose URL leaves the stored host
// asks for a new token too, with the option to keep the current one (#714).
export function TokenFields<C extends ReuseCandidate>({ f, credential, what = "token" }: Props<C>) {
  const offerReuse = !f.isEdit && f.reusable.length > 0;
  const placeholder = f.isEdit
    ? f.hostMoved ? "Token for the new server" : "Leave blank to keep the current token"
    : f.demoFree
      ? "not needed for a demo profile"
      : "Jira PAT (stored in Windows Credential Manager)";
  return (
    <>
      {f.hostMoved && (
        <KeepToken
          hint={f.isEdit
            ? `This URL points at another server than the saved one, so it needs a new ${what}.`
            : `This copy points at another server than the profile it starts from, so it needs its own ${what}.`}
          canKeep={f.canKeepToken}
          keep={f.keepToken}
          onKeepChange={f.setKeepToken}
          what={what}
        />
      )}
      {(f.needsNewToken || (!f.hostMoved && (f.isEdit || f.reuseFrom === ""))) && (credential ?? (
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
    </>
  );
}
