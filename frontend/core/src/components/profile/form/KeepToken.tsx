// The prompt shown when a URL moves to another server while a token is stored
// for the old one (#714): why a new token is needed, and the explicit,
// unticked opt-in to keep the current one there (a mirror with the same
// account). The Jira token, Confluence token and XTM's bug tracker all use it,
// so every form says it the same way.

interface Props {
  hint: string;
  // False when the old URL had no server (demo), so there is nothing to keep.
  canKeep: boolean;
  keep: boolean;
  onKeepChange: (keep: boolean) => void;
  // "token", or "credential" for XTM's Kiwi login.
  what?: string;
}

export function KeepToken({ hint, canKeep, keep, onKeepChange, what = "token" }: Props) {
  return (
    <>
      <p className="field-hint muted">{hint}</p>
      {canKeep && (
        <label className="profile-form-checkbox">
          <input type="checkbox" checked={keep} onChange={(e) => onKeepChange(e.target.checked)} />
          Keep the current {what} for the new server
          <span className="field-hint">Only for a mirror of the same server where your account is the same.</span>
        </label>
      )}
    </>
  );
}
