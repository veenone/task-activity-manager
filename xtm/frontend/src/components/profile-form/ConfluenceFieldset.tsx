import { KeepToken } from "@agile-suite/core";
import type { ConfluenceSettingsState } from "./useConfluence";

// ConfluenceFieldset is where the profile's review sessions are published.
// TAM reads the same settings for its rituals.
export function ConfluenceFieldset({ c, active }: { c: ConfluenceSettingsState; active: boolean }) {
  if (!active) return null;
  return (
    <fieldset className="profile-bug-tracker">
      <legend>Confluence</legend>
      <p className="field-hint">
        Closed review sessions are published under the parent page, or at the top of the space when it is empty. TAM
        uses the same settings for this profile. Leave the URL empty to keep publishing off.
      </p>
      {c.loadError && (
        <div className="error-text">
          Could not load the saved Confluence settings: {c.loadError}. Saving now could overwrite them.
        </div>
      )}
      <label>
        Confluence URL
        <input
          value={c.url}
          onChange={(e) => c.setUrl(e.target.value)}
          placeholder="https://confluence.example.com"
          spellCheck={false}
        />
      </label>
      <label>
        Space key
        <input value={c.space} onChange={(e) => c.setSpace(e.target.value)} spellCheck={false} />
        {c.partial && <span className="field-error">Enter the space key the pages go to.</span>}
      </label>
      <label>
        Parent page id
        <input value={c.parent} onChange={(e) => c.setParent(e.target.value)} spellCheck={false} />
      </label>
      {c.move.moved && (
        <KeepToken
          hint="This Confluence URL points at another server than the saved one, so it needs a new token."
          canKeep={c.move.canKeep}
          keep={c.move.keep}
          onKeepChange={c.move.setKeep}
          what="Confluence token"
        />
      )}
      {!c.move.keeps && (
        <label>
          Confluence token
          <input
            type="password"
            autoComplete="off"
            value={c.token}
            placeholder={c.move.moved ? "Token for the new server" : c.hasToken ? "Leave empty to keep the stored token" : ""}
            onChange={(e) => c.setToken(e.target.value)}
          />
        </label>
      )}
    </fieldset>
  );
}
