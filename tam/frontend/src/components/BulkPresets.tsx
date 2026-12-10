import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { call, errMsg, useConfirm } from "@agile-suite/core";
import { DeleteTaskPreset, SaveTaskPreset } from "../api";
import { bulkKeys, useTaskPresets } from "../queries/bulk";

interface Props {
  profileId: string;
  text: string;
  // Called with a preset's text when the user picks one.
  onLoad: (text: string) => void;
}

// BulkPresets picks, saves and deletes the profile's presets. A preset is
// saved under the name typed: the same name again replaces its text, which
// is how one is edited.
export function BulkPresets({ profileId, text, onLoad }: Props) {
  const qc = useQueryClient();
  const { confirm } = useConfirm();
  const presets = useTaskPresets(profileId);
  const [picked, setPicked] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const list = presets.data ?? [];

  async function run(act: () => Promise<{ name: string; text: string }[]>) {
    setBusy(true);
    setError("");
    try {
      qc.setQueryData(bulkKeys.presets(profileId), await call(act));
      return true;
    } catch (err) {
      setError(errMsg(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function pick(next: string) {
    setPicked(next);
    const hit = list.find((p) => p.name === next);
    if (hit) {
      setName(hit.name);
      onLoad(hit.text);
    }
  }

  async function save() {
    if (await run(() => SaveTaskPreset(profileId, name, text))) setPicked(name.trim());
  }

  async function remove() {
    const ok = await confirm({
      title: "Delete this preset?",
      message: `"${picked}" is removed from this profile. Issues already drafted from it stay.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (ok && (await run(() => DeleteTaskPreset(profileId, picked)))) {
      setPicked("");
      setName("");
    }
  }

  return (
    <fieldset className="bulk-presets">
      <legend className="muted small">Presets</legend>
      <div className="bulk-presets-row">
        <label className="muted small" htmlFor="bulk-preset">Preset</label>
        <select id="bulk-preset" className="detail-input" value={picked} onChange={(e) => pick(e.target.value)}>
          <option value="">{list.length === 0 ? "(none saved)" : "(none chosen)"}</option>
          {list.map((p) => (
            <option key={p.name} value={p.name}>{p.name}</option>
          ))}
        </select>
        <button type="button" className="btn" disabled={busy || picked === ""} onClick={() => void remove()}>
          Delete preset
        </button>
      </div>
      <div className="bulk-presets-row">
        <label className="muted small" htmlFor="bulk-preset-name">Preset name</label>
        <input id="bulk-preset-name" className="detail-input" type="text" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="button" className="btn" disabled={busy || name.trim() === "" || text.trim() === ""} onClick={() => void save()}>
          Save preset
        </button>
      </div>
      {error && <p className="error-text small" role="alert">{error}</p>}
    </fieldset>
  );
}
