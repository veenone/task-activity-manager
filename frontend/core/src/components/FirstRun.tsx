// FirstRun stands in for an app's views while no profile exists. Every view
// reads through the active profile, so without one each drew an empty state
// of its own (#526). TAM, XTM and PIE all show this one screen, inside their
// own top bar (#643). The layout is the empty panel from Manage Profiles; the
// button opens the app's profile dialog rather than repeating its form here.

/** The first-run screen: the app's name, one sentence, and a button that calls onCreate. */
export function FirstRun({ appName, onCreate }: { appName: string; onCreate: () => void }) {
  return (
    <section className="profiles-empty" aria-label="Get started">
      <div className="profiles-empty-mark">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.7" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9h18" />
          <circle cx="7" cy="6.5" r="0.6" fill="currentColor" />
        </svg>
      </div>
      <h3>{appName}</h3>
      <p>Connect to your Jira Data Center project to get started.</p>
      <button type="button" className="btn btn-primary btn-block" onClick={onCreate}>
        Create a profile
      </button>
    </section>
  );
}
