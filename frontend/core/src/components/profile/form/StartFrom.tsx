// The "Start from" choice at the top of a new-profile form (#698): a blank
// profile, or a copy of one the user already has. One component, so TAM, XTM
// and PIE show the same control in the same place.
import { Fragment, useId, type ReactNode } from "react";
import type { ProfileFormApi, ReuseCandidate } from "./useProfileForm";

export interface StartFromGroup {
  // Shown as an optgroup when set (PIE has two kinds of source).
  label?: string;
  options: { value: string; label: string }[];
}

interface FieldProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  blank: string;
  groups: StartFromGroup[];
  hint?: ReactNode;
}

// StartFromField is the select itself, for a form that keeps its own state.
export function StartFromField({ label = "Start from", value, onChange, blank, groups, hint }: FieldProps) {
  const hintId = useId();
  const option = (o: { value: string; label: string }) => (
    <option key={o.value} value={o.value}>{o.label}</option>
  );
  // The hint sits outside the label, so the select's name is the label alone.
  return (
    <>
      <label>
        {label}
        <select value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? hintId : undefined}>
          <option value="">{blank}</option>
          {groups.map((g, i) =>
            g.label ? <optgroup key={g.label} label={g.label}>{g.options.map(option)}</optgroup> : <Fragment key={i}>{g.options.map(option)}</Fragment>,
          )}
        </select>
      </label>
      {hint && <span id={hintId} className="field-hint muted">{hint}</span>}
    </>
  );
}

// How an app words the choice for the shared form.
export interface ReuseWording<C extends ReuseCandidate = ReuseCandidate> {
  label: string;
  blank: string;
  option: (p: C) => string;
  hint?: ReactNode;
}

interface Props<C extends ReuseCandidate> {
  f: ProfileFormApi<C>;
  reuse: ReuseWording<C>;
  // Runs when a profile is picked, after the choice is recorded; the app
  // fills the form from that profile here.
  onReuse?: (id: string) => void;
}

// ProfileStartFrom is StartFromField for a form built on useProfileForm. It
// shows only on create, and only when there is a profile to start from.
export function ProfileStartFrom<C extends ReuseCandidate>({ f, reuse, onReuse }: Props<C>) {
  if (f.isEdit || f.reusable.length === 0) return null;
  return (
    <StartFromField
      label={reuse.label}
      value={f.reuseFrom}
      onChange={(id) => {
        f.setReuseFrom(id);
        onReuse?.(id);
      }}
      blank={reuse.blank}
      groups={[{ options: f.reusable.map((p) => ({ value: p.id, label: reuse.option(p) })) }]}
      hint={reuse.hint}
    />
  );
}
