// Validation for the Jira fields of a profile, shared by both apps'
// ProfileForm. Each app passes its own idea of a demo URL, since XTM also
// accepts its Kiwi demo forms.

// normalizeJiraUrl trims surrounding whitespace and strips trailing slashes so
// the stored base URL is clean: "https://jira.example.com/" or a pasted
// ".../secure/Dashboard.jspa " reduces to the bare base.
export function normalizeJiraUrl(url: string): string {
  return url.trim().replace(/[\s/]+$/, "");
}

// jiraUrlError validates the Jira base URL. A URL the app counts as a demo is
// allowed; otherwise it must be a well-formed http(s) URL with a host and no
// spaces. Blank is left to the Save button, which is disabled without a URL.
export function jiraUrlError(url: string, isDemo: (url: string) => boolean): string {
  const u = normalizeJiraUrl(url);
  if (u === "" || isDemo(u)) return "";
  if (/\s/.test(u)) return "The URL must not contain spaces.";
  let parsed: URL;
  try {
    parsed = new URL(u);
  } catch {
    return "Enter a full base URL, e.g. https://jira.example.com (or 'demo').";
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return "The URL must start with http:// or https:// (or be 'demo').";
  }
  if (!parsed.hostname) {
    return "The URL must include a host, e.g. https://jira.example.com.";
  }
  return "";
}

// sameHost mirrors profile.SameHost in core/profile/copy.go: the same scheme,
// host and port, ignoring case, a default port and the path. A copy reuses
// its source's token only then (#698). "demo" has no host and matches nothing.
export function sameHost(a: string, b: string): boolean {
  const key = (u: string) => {
    try {
      const p = new URL(u.trim());
      return p.hostname ? `${p.protocol}//${p.hostname}:${p.port}` : "";
    } catch {
      return "";
    }
  };
  const ka = key(a);
  return ka !== "" && ka === key(b);
}

// tokenMove mirrors profile.CheckTokenMove in core/profile/host_move.go: does
// saving `to` where `from` was take a stored token to another server (#714)?
// moved says it does, so a new token or the keep option is needed; canKeep
// says `from` had a server, so there is a token to keep. sameHost(u, u) is
// true exactly when u has a host, which "demo" has not.
export function tokenMove(from: string, to: string): { moved: boolean; canKeep: boolean } {
  return { moved: sameHost(to, to) && !sameHost(from, to), canKeep: sameHost(from, from) };
}

// projectKeyError checks a Jira project key against the shape Jira documents:
// a letter first, then letters, digits and underscores (e.g. RND_P_4TFINT_05);
// any case is accepted and upper-cased on input. That shape is a convention of
// an instance rather than a rule, so an app can switch the check off and let
// Jira decide (#99). Blank is left to the Save button.
export function projectKeyError(key: string, checkPattern = true): string {
  const k = key.trim();
  if (k === "" || !checkPattern) return "";
  if (!/^[A-Z][A-Z0-9_]+$/.test(k)) {
    return "Project key must start with a letter and use only letters, digits, and underscores. No spaces, slashes, or other special characters.";
  }
  return "";
}

// copyName is the name a new profile starts with when it copies p (#698). It is a
// suggestion: the user changes it before saving.
export function copyName(p: { name: string }): string {
  return `Copy of ${p.name}`;
}
