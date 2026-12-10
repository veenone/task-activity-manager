import { useEffect, useState } from "react";
import { KeepTokenOption, StartFromField, copyName, hostChanged, sameHost, type ProfileFormSlot } from "@agile-suite/core";
import { ConfluenceSettings, CreateProfile, CreateProfileCopy, CreateProfileFromShared, SetConfluenceSettings, SharedConnections, UpdateProfile } from "../wailsjs/go/main/App";
import type { profile } from "../wailsjs/go/models";

// errorText reads what a bound Go method rejected with: Wails sends the error's
// text as a plain string.
export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

// isDemo matches demo.Is in pie/internal/demo: the URL that selects invented data.
export function isDemo(url: string): boolean {
  return url.trim().toLowerCase() === "demo";
}

const CONFLUENCE: { key: "baseURL" | "spaceKey" | "rootPageID"; label: string }[] = [
  { key: "baseURL", label: "Confluence URL" },
  { key: "spaceKey", label: "Space key" },
  { key: "rootPageID", label: "Parent page id" },
];

const NO_CONFLUENCE: profile.ConfluenceConfig = { baseURL: "", spaceKey: "", rootPageID: "", reportsSpaceKey: "", reportsRootPageID: "" };

// ProfileForm is PIE's form inside core's Manage Profiles (#453): the Jira
// connection, then where the profile's cycles are published. A PIE profile
// has no project key, which is why it is not core's shared form. Tokens go
// to the credential store; on an edit an empty one keeps what is stored.
export function ProfileForm({
  profile: editing, onSaved, onCancel, extraActions, profiles = [], copyFrom,
}: ProfileFormSlot<profile.Profile> & { profiles?: profile.Profile[] }) {
  // Opened from a profile's Copy action, the form starts as that copy (#698).
  const initial = editing ? undefined : profiles.find((p) => p.id === copyFrom);
  const [name, setName] = useState(editing?.name ?? (initial ? copyName(initial) : ""));
  const [url, setUrl] = useState(editing?.jiraUrl ?? initial?.jiraUrl ?? "");
  const [token, setToken] = useState("");
  // TAM and XTM profiles a new profile can take its Jira URL and token from
  // (#673). Not offered on an edit.
  const [shared, setShared] = useState<profile.Profile[]>([]);
  // What a new profile starts from: "shared:<id>" for a TAM or XTM
  // connection, "copy:<id>" for a copy of a PIE profile (#698), or "".
  const [startFrom, setStartFrom] = useState(initial ? `copy:${initial.id}` : "");
  const reuseFrom = startFrom.startsWith("shared:") ? startFrom.slice(7) : "";
  const copyOf = profiles.find((p) => startFrom === `copy:${p.id}`);
  // A copy reuses its source's token only on the source's Jira.
  const copyOtherHost = !!copyOf && !sameHost(url, copyOf.jiraUrl);
  // null until an edited or copied profile's settings arrive, so Save cannot
  // write blanks over them.
  const [cc, setCc] = useState<profile.ConfluenceConfig | null>(editing || initial ? null : NO_CONFLUENCE);
  const ccFrom = editing?.id ?? initial?.id;
  const [ccToken, setCcToken] = useState("");
  // Another host than the saved one needs its own token, or the choice to
  // carry the stored one over (#714). savedUrl and ccSavedUrl are the hosts
  // the stored tokens were made for.
  const [savedUrl, setSavedUrl] = useState(editing?.jiraUrl ?? "");
  const [ccSavedUrl, setCcSavedUrl] = useState("");
  const [keepTicked, setKeepTicked] = useState(false);
  const [ccKeepTicked, setCcKeepTicked] = useState(false);
  // The id of a profile this form created, so a retry after a failed
  // Confluence save edits it instead of creating a second one.
  const [id, setId] = useState(editing?.id ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const demo = isDemo(url);
  const jiraMoved = !demo && hostChanged(savedUrl, url.trim());
  const copyNeedsToken = copyOtherHost && !demo;
  const offerKeep = jiraMoved || copyNeedsToken;
  const keepToken = offerKeep && keepTicked;
  const ccMoved = !!cc && hostChanged(ccSavedUrl, cc.baseURL.trim());
  const ccKeep = ccMoved && ccKeepTicked;
  const needsToken =
    (jiraMoved && !keepToken && token.trim() === "") ||
    (copyNeedsToken && !keepToken && token.trim() === "") ||
    (ccMoved && !ccKeep && ccToken.trim() === "");

  useEffect(() => {
    if (editing) return;
    let current = true;
    // Unreadable shared profiles leave the form as it was before them.
    SharedConnections().then((got) => current && setShared(got ?? []), () => {});
    return () => {
      current = false;
    };
  }, [editing]);

  useEffect(() => {
    if (!ccFrom) return;
    let current = true;
    ConfluenceSettings(ccFrom).then(
      (got) => {
        if (!current) return;
        setCc(got);
        setCcSavedUrl(got.baseURL);
      },
      (e) => {
        if (!current) return;
        setError(errorText(e));
        // A copy whose source cannot be read starts without Confluence.
        if (!editing) setCc(NO_CONFLUENCE);
      },
    );
    return () => {
      current = false;
    };
  }, [ccFrom, editing]);

  // choose records what a new profile starts from and fills the form from it.
  function choose(value: string) {
    setStartFrom(value);
    const src = value.startsWith("shared:")
      ? shared.find((p) => value === `shared:${p.id}`)
      : profiles.find((p) => value === `copy:${p.id}`);
    setUrl(src?.jiraUrl ?? "");
    if (!value.startsWith("copy:")) return;
    if (src && (name.trim() === "" || name.startsWith("Copy of "))) setName(copyName(src));
    // Save waits for the source's Confluence settings, as an edit does.
    setCc(null);
    ConfluenceSettings(value.slice(5)).then((got) => {
      setCc(got);
      setCcSavedUrl(got.baseURL);
    }, (e) => {
      setCc(NO_CONFLUENCE);
      setError(errorText(e));
    });
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const jiraToken = demo ? "" : token;
      const p = id
        ? await UpdateProfile(id, name, url, keepToken ? "" : jiraToken, keepToken)
        : reuseFrom
          ? await CreateProfileFromShared(name, reuseFrom)
          : copyOf
            ? await CreateProfileCopy(name, url, copyNeedsToken && !keepToken ? token : "", copyOf.id, keepToken)
            : await CreateProfile(name, url, jiraToken);
      setId(p.id);
      setSavedUrl(url);
      setKeepTicked(false);
      // A new profile without Confluence stores nothing for it.
      if (cc && (editing || cc.baseURL.trim() !== "" || ccToken !== "")) {
        await SetConfluenceSettings(p.id, cc, ccToken, ccKeep);
        setCcSavedUrl(cc.baseURL);
        setCcKeepTicked(false);
      }
      onSaved(p);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="profile-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {!id && (shared.length > 0 || profiles.length > 0) && (
        <StartFromField
          value={startFrom}
          onChange={choose}
          blank="A blank profile"
          groups={[
            { label: "PIE profiles", options: profiles.map((p) => ({ value: `copy:${p.id}`, label: `Copy of: ${p.name}` })) },
            { label: "TAM and XTM connections", options: shared.map((p) => ({ value: `shared:${p.id}`, label: `${p.name} (${p.projectKey}), ${p.jiraUrl}` })) },
          ].filter((g) => g.options.length > 0)}
          hint={
            reuseFrom
              ? "The Jira URL and token of this TAM or XTM profile are copied. Its project is not."
              : copyOf
                ? "Copies the Confluence settings, field names and saved queries, and reuses the stored token on the same Jira."
                : undefined
          }
        />
      )}
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Jira URL
        <input value={url} readOnly={reuseFrom !== ""} placeholder="https://jira.example.com" onChange={(e) => setUrl(e.target.value)} />
      </label>
      {copyNeedsToken && (
        <p className="muted">This copy points at another server than the profile it starts from, so it needs its own token.</p>
      )}
      {jiraMoved && (
        <p className="muted">This URL points at another server than the one the saved token was made for, so enter a token for it.</p>
      )}
      {reuseFrom || (copyOf && !copyNeedsToken) || (keepToken && copyNeedsToken) ? null : demo ? (
        <p className="muted">Demo shows invented issues and needs no token.</p>
      ) : (
        <label>
          Personal access token
          <input
            type="password"
            autoComplete="off"
            value={token}
            placeholder={jiraMoved ? "Token for the new server" : id ? "Leave empty to keep the stored token" : ""}
            onChange={(e) => setToken(e.target.value)}
          />
        </label>
      )}
      {offerKeep && <KeepTokenOption checked={keepToken} onChange={setKeepTicked} />}
      <fieldset className="pie-profile-confluence">
        <legend>Confluence</legend>
        <p className="muted">Published cycles go under the parent page, or at the top of the space when it is empty.</p>
        {cc &&
          CONFLUENCE.map(({ key, label }) => (
            <label key={key}>
              {label}
              <input value={cc[key]} onChange={(e) => setCc({ ...cc, [key]: e.target.value })} />
            </label>
          ))}
        <label>
          Confluence token
          <input
            type="password"
            autoComplete="off"
            value={ccToken}
            placeholder={ccMoved ? "Token for the new Confluence" : id ? "Leave empty to keep the stored token" : ""}
            onChange={(e) => setCcToken(e.target.value)}
          />
        </label>
        {ccMoved && (
          <>
            <p className="muted">This URL points at another Confluence than the one the saved token was made for, so enter a token for it.</p>
            <KeepTokenOption checked={ccKeep} onChange={setCcKeepTicked} />
          </>
        )}
      </fieldset>
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      <div className="form-actions form-actions-end">
        {extraActions}
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={saving || !cc || needsToken}>
          Save
        </button>
      </div>
    </form>
  );
}
