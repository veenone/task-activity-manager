import { useEffect, useId, useRef, useState } from "react";
import { errMsg } from "../../../lib/errMsg";
import { hostChanged, jiraUrlError, normalizeJiraUrl, projectKeyError, sameHost } from "../profileValidation";

// What the form hands the app's adapter: every shared field, cleaned. url is
// normalised, key is upper-cased in "jira" key mode, and token is the
// credential to send ("" on edit means keep the stored one).
export interface ProfileFormFields {
  name: string;
  url: string;
  key: string;
  scope: string;
  token: string;
  caCert: string;
  allowTls: boolean;
  // The profile whose stored credential a new profile reuses, or "".
  reuseFrom: string;
  // The user chose to carry the stored token to another host (#714). Only
  // true when the form offered the choice and it was ticked.
  keepToken: boolean;
}

// The two calls that differ between the apps. test resolves to the account
// name it connected as; stored is true when the form is editing and no new
// credential was typed, so the app tests the credential it already has.
// save resolves to nothing, or to a warning when the main write went through
// but something after it did not.
export interface ProfileFormAdapter {
  test(fields: ProfileFormFields & { stored: boolean }): Promise<string>;
  save(fields: ProfileFormFields): Promise<string | void>;
}

// A profile the new one can start from or reuse a credential of.
export interface ReuseCandidate {
  id: string;
  name: string;
  projectKey: string;
  // Its server. The stored token is only reused on the same host.
  jiraUrl?: string;
}

// An app that does not use the token field (XTM's Kiwi login) reports its own
// credential: the value to send, whether one was typed, and whether what was
// typed is unusable.
export interface CredentialOverride {
  value: string;
  entered: boolean;
  invalid: boolean;
}

export interface ProfileFormOptions<C extends ReuseCandidate = ReuseCandidate> {
  isDemoUrl: (url: string) => boolean;
  // The stored values when editing.
  seed?: { name?: string; url?: string; key?: string; scope?: string; caCert?: string; allowTls?: boolean };
  isEdit?: boolean;
  // "jira" upper-cases the key and checks its shape; "free" takes it as typed.
  keyMode?: "jira" | "free";
  checkKeyPattern?: boolean;
  // A demo URL needs no credential (TAM). XTM asks for one either way.
  demoNeedsNoToken?: boolean;
  // Whether an edit can be tested against the stored credential. A workspace
  // connection has no such call, so it always needs a typed one.
  canTestStored?: boolean;
  reuseCandidates?: C[];
  // The candidate a new profile starts as a copy of, when the form opens from
  // a profile's Copy action (#698). seed then carries that profile's fields.
  startFrom?: string;
  credential?: CredentialOverride;
  // The app's own fields are valid; Save waits for them.
  extraValid?: boolean;
  // The stored key and URL; changing either clears the profile's cache.
  cacheBaseline?: { key: string; url: string };
  // Something else the app knows clears the cache, such as a new backend.
  clearsCacheToo?: boolean;
  adapter: ProfileFormAdapter;
  // Told whenever the form starts or stops holding input that differs from
  // what it opened with, so a dialog can ask before closing over it.
  onDirtyChange?: (dirty: boolean) => void;
}

// useProfileForm holds the fields both apps' profile forms share, their
// validation, and the test and save flow. Everything app-specific reaches it
// through the options: the adapter for the calls, a credential override, and
// extraValid for fields the app renders itself.
export function useProfileForm<C extends ReuseCandidate = ReuseCandidate>(o: ProfileFormOptions<C>) {
  const keyMode = o.keyMode ?? "jira";
  const isEdit = !!o.isEdit;
  const [name, setName] = useState(o.seed?.name ?? "");
  const [url, setUrl] = useState(o.seed?.url ?? "");
  const [key, setKeyRaw] = useState(o.seed?.key ?? "");
  const [scope, setScope] = useState(o.seed?.scope ?? "");
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [reuseFrom, setReuseFrom] = useState(o.startFrom ?? "");
  const [keepTicked, setKeepTicked] = useState(false);
  const [caCert, setCaCert] = useState(o.seed?.caCert ?? "");
  const [allowTls, setAllowTls] = useState(o.seed?.allowTls ?? false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState("");
  const [testOk, setTestOk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const urlErrorId = useId();
  const keyErrorId = useId();

  const setKey = (v: string) => setKeyRaw(keyMode === "jira" ? v.toUpperCase() : v);
  const demo = o.isDemoUrl(normalizeJiraUrl(url));
  const urlError = jiraUrlError(url, o.isDemoUrl);
  const keyError = keyMode === "free" ? "" : projectKeyError(key, o.checkKeyPattern ?? true);
  const reusable = o.reuseCandidates ?? [];

  const cred = o.credential ?? { value: token.trim(), entered: token.trim() !== "", invalid: false };
  const demoFree = !!o.demoNeedsNoToken && demo;
  // A picked profile's token is reused only on its own host; anywhere else
  // the copy needs a token of its own, as the backend insists (#698).
  const source = reusable.find((c) => c.id === reuseFrom);
  const sameServer = !!source && sameHost(normalizeJiraUrl(url), source.jiraUrl ?? "");
  // The stored token is on offer to carry to another server, on an edit that
  // moves the URL and on a copy that leaves its source's host (#714). The
  // backend refuses the save otherwise.
  const offerKeep = !demoFree && (isEdit ? hostChanged(o.seed?.url ?? "", normalizeJiraUrl(url)) : !!source && !sameServer);
  const keepToken = offerKeep && keepTicked;
  const reusesToken = sameServer || (!!source && keepToken);
  const needsNewToken = !!source && !reusesToken && !demoFree;
  const movedNeedsToken = isEdit && offerKeep && !keepToken;
  const tokenSatisfied = (isEdit && !movedNeedsToken) || demoFree || reusesToken || cred.entered;
  const canTest =
    url.trim() !== "" && urlError === "" && !cred.invalid &&
    (cred.entered || demoFree || (isEdit && !movedNeedsToken && (o.canTestStored ?? true)));
  const canSave =
    name.trim() !== "" && url.trim() !== "" && urlError === "" &&
    key.trim() !== "" && keyError === "" && tokenSatisfied && !cred.invalid &&
    (o.extraValid ?? true);
  const s = o.seed ?? {};
  const dirty =
    name !== (s.name ?? "") || url !== (s.url ?? "") || key !== (s.key ?? "") ||
    scope !== (s.scope ?? "") || caCert !== (s.caCert ?? "") || allowTls !== (s.allowTls ?? false) ||
    token !== "" || reuseFrom !== "" || keepTicked || !!o.credential?.entered;
  const onDirtyChange = useRef(o.onDirtyChange);
  useEffect(() => { onDirtyChange.current = o.onDirtyChange; }, [o.onDirtyChange]);
  useEffect(() => {
    onDirtyChange.current?.(dirty);
  }, [dirty]);
  const willClearCache =
    !!o.cacheBaseline &&
    (key.trim() !== o.cacheBaseline.key || normalizeJiraUrl(url) !== o.cacheBaseline.url || !!o.clearsCacheToo);

  function fields(): ProfileFormFields {
    return {
      name: name.trim(),
      url: normalizeJiraUrl(url),
      key: keyMode === "jira" ? key.trim().toUpperCase() : key.trim(),
      scope: scope.trim(),
      // A hidden field sends nothing: a token typed before the URL came back
      // to the source's host is not this profile's.
      token: reusesToken || keepToken ? "" : cred.value,
      caCert: caCert.trim(),
      allowTls,
      reuseFrom,
      keepToken,
    };
  }

  async function test() {
    setTesting(true);
    setTestResult("");
    setTestOk(false);
    try {
      const user = await o.adapter.test({ ...fields(), stored: isEdit && cred.value === "" });
      setTestResult(`Connected as ${user}`);
      setTestOk(true);
    } catch (e) {
      setTestResult(errMsg(e));
    } finally {
      setTesting(false);
    }
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const warning = await o.adapter.save(fields());
      if (warning) setError(warning);
      // The typed token is stored now. Blank is "keep the stored one" on an
      // edit, and leaving it typed would count as unsaved input.
      if (isEdit) setToken("");
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSaving(false);
    }
  }

  return {
    name, setName, url, setUrl, key, setKey, scope, setScope, token, setToken, showToken, setShowToken,
    reuseFrom, setReuseFrom, needsNewToken, offerKeep, keepToken, setKeepToken: setKeepTicked, movedNeedsToken, caCert, setCaCert, allowTls, setAllowTls,
    testing, testResult, testOk, saving, error, setError,
    isEdit, demo, demoFree, keyMode, urlError, keyError, urlErrorId, keyErrorId, reusable,
    canTest, canSave, willClearCache, fields, test, save,
  };
}

export type ProfileFormApi<C extends ReuseCandidate = ReuseCandidate> = ReturnType<typeof useProfileForm<C>>;
