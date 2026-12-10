import type { ProfileFormAdapter } from "@agile-suite/core";
import { AddConnection, CreateProfile, CreateProfileCopy, SetProfileCrossProjectSources, TestConnection, TestProfileConnection, UpdateConnection, UpdateProfile } from "../../api";
import type { Connection, Profile } from "../../api";
import type { XtmProfileExtras } from "./useXtmProfileExtras";
import type { BugTracker } from "./useBugTracker";
import type { ExecNesting } from "./useExecNesting";
import type { ConfluenceSettingsState } from "./useConfluence";

// testWith tests the connection on the selected backend, or the stored
// credential of a profile being edited with none typed. TestProfileConnection
// reads the backend from the saved profile.
function testWith(x: XtmProfileExtras, profileId?: string): ProfileFormAdapter["test"] {
  return (i) =>
    i.stored && profileId
      ? TestProfileConnection(profileId, i.url, i.caCert, i.allowTls, i.keepToken)
      : TestConnection(i.url, i.token, i.caCert, i.allowTls, x.backend);
}

// profileAdapter saves a profile (create, create as a copy of another
// profile, or update), then its cross-project sources and Kiwi bug tracker,
// execution nesting and Confluence settings, which are separate writes. A
// failure in any comes back as a warning: the profile exists by then, so
// onCreated still fires and a retry updates it rather than creating a second one.
export function profileAdapter(x: XtmProfileExtras, b: BugTracker, n: ExecNesting, c: ConfluenceSettingsState, profile: Profile | undefined, onCreated?: (p: Profile) => void): ProfileFormAdapter {
  return {
    test: testWith(x, profile?.id),
    save: async (i) => {
      const p = profile
        ? await UpdateProfile(profile.id, i.name, i.url, i.key, i.scope, x.bugIssueType.trim(), x.bugProjectMode, x.bugProjKey, i.token, i.caCert, i.allowTls, x.backend, i.keepToken)
        : i.reuseFrom !== ""
          ? await CreateProfileCopy(i.name, i.url, i.key, i.scope, x.bugIssueType.trim(), x.bugProjectMode, x.bugProjKey, i.token, i.caCert, i.allowTls, x.backend, i.reuseFrom, i.keepToken)
          : await CreateProfile(i.name, i.url, i.key, i.scope, x.bugIssueType.trim(), x.bugProjectMode, x.bugProjKey, i.token, i.caCert, i.allowTls, x.backend);
      await SetProfileCrossProjectSources(p.id, x.crossProjectSources.trim());
      const warnings = [await b.save(p.id), await n.save(p.id), await c.save(p.id)].filter(Boolean);
      onCreated?.(p);
      return warnings.length > 0 ? warnings.join(" ") : undefined;
    },
  };
}

// connectionAdapter saves a workspace connection. A connection has no call to
// test its stored credential, so the form always asks for a typed one.
export function connectionAdapter(x: XtmProfileExtras, connection: Connection | undefined, workspaceId: string | undefined, onSaved?: (c: Connection) => void): ProfileFormAdapter {
  return {
    test: testWith(x),
    save: async (i) => {
      const c = connection
        ? await UpdateConnection(connection.id, i.name, x.backend, i.url, i.key, i.scope, x.bugIssueType.trim(), x.bugProjectMode, x.bugProjKey, i.token, i.caCert, i.allowTls, x.role, i.keepToken)
        : await AddConnection(workspaceId!, i.name, x.backend, i.url, i.key, i.scope, x.bugIssueType.trim(), x.bugProjectMode, x.bugProjKey, i.token, i.caCert, i.allowTls, x.role);
      onSaved?.(c);
    },
  };
}
