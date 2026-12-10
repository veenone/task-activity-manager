interface Props {
  checked: boolean;
  onChange: (v: boolean) => void;
}

// KeepTokenOption is the unticked choice to carry the stored token to another
// host, for a mirrored server with the same account (#714). The forms show it
// only when the URL moved off the host the token was made for.
export function KeepTokenOption({ checked, onChange }: Props) {
  return (
    <label className="keep-token-option">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        Keep the current token for the new host
        <span className="field-hint muted"> Use this for a mirrored server where the same account and token work.</span>
      </span>
    </label>
  );
}
