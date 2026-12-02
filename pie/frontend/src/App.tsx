import { useEffect, useRef, useState } from "react";
import { ViewTabs, applyTheme, useConfirm, usePrompt, FirstRun } from "@agile-suite/core";
import {
  DefaultProfile,
  DeleteQuery,
  LastRun,
  ListProfiles,
  ListQueries,
  Fields,
  RunQuery,
  SaveQuery,
  StartupError,
} from "../wailsjs/go/main/App";
import type { profile, query, saved } from "../wailsjs/go/models";
import { AboutModal } from "./AboutModal";
import { errorText } from "./ProfileForm";
import { ProfilesModal } from "./ProfilesModal";
import { CasesPage } from "./CasesPage";
import { CyclesPage } from "./CyclesPage";
import { FieldsDialog } from "./FieldsDialog";
import { JiraFilterPicker } from "./JiraFilterPicker";
import { LinkMap } from "./LinkMap";
import { ProjectMap } from "./ProjectMap";
import { ResultsTable } from "./ResultsTable";
import { JqlField } from "./JqlField";
import { KeepOffline } from "./KeepOffline";
import { RunNotes } from "./RunNotes";
import { countText, runAtText } from "./runText";
import { Statistics } from "./Statistics";
import { TracePage } from "./TracePage";
import { type Notice, NoticeContext, StatusBar, useRunProgress } from "./StatusBar";
import { TopBar } from "./TopBar";
import { useCases } from "./useCases";
import { useMenu } from "./useMenu";
import { useReplaceJql } from "./useReplaceJql";
import { type View, VIEWS } from "./views";
import { useClearOnSwitch, ViewScope } from "./viewKeep";

// chooseProfile is the first wanted id the list still holds, else its first
// profile, else none.
function chooseProfile(list: profile.Profile[], ...wanted: string[]): string {
  return wanted.find((id) => id && list.some((p) => p.id === id)) ?? list[0]?.id ?? "";
}

export default function App() {
  const { confirm } = useConfirm();
  const { prompt } = usePrompt();
  const [startupError, setStartupError] = useState("");
  const [profiles, setProfiles] = useState<profile.Profile[] | null>(null);
  const [profileId, setProfileId] = useState("");
  const [managing, setManaging] = useState(false);
  const [defaultId, setDefaultId] = useState("");
  const [jql, setJql] = useState("");
  const [jqlOpen, setJqlOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<query.Result | null>(null);
  const [queries, setQueries] = useState<saved.Query[]>([]);
  // 0 is JQL that has not been saved; its runs are not stored.
  const [queryId, setQueryId] = useState(0);
  // opening counts saved-query opens and profile switches, so a slow stored
  // run cannot land under a query or profile picked after it (#544).
  const opening = useRef(0);
  const [runAt, setRunAt] = useState("");
  const [change, setChange] = useState<{ added: string[]; dropped: string[] } | null>(null);
  const [view, setView] = useState<View>("results");
  const [shownTheme, setShownTheme] = useState(() => document.documentElement.dataset.theme ?? "light");
  const [about, setAbout] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const cases = useCases(profileId, setError);
  const progress = useRunProgress(running);
  useClearOnSwitch(profileId);
  // null until the stored names arrive, so the dialog cannot save blanks over them.
  const [fields, setFields] = useState<saved.Fields | null>(null);
  const [editingFields, setEditingFields] = useState(false);
  // The key whose linked set Trace opens; the map sets it when a key is chosen.
  const [focus, setFocus] = useState<string | null>(null);
  const openInTrace = (key: string) => {
    setFocus(key);
    setView("trace");
  };

  // loadProfiles rereads the list after Manage Profiles changed it. A deleted
  // active profile takes its rows with it.
  async function loadProfiles(select?: string) {
    const list = await ListProfiles();
    setProfiles(list);
    const next = chooseProfile(list, select ?? "", profileId);
    if (next !== profileId) setResult(null);
    setProfileId(next);
  }

  useEffect(() => {
    StartupError()
      .then((problem) => {
        setStartupError(problem);
        if (problem) return;
        // The default profile opens at launch (#453). Nothing is on screen
        // yet, so there are no rows to clear.
        return Promise.all([DefaultProfile(), ListProfiles()]).then(([id, list]) => {
          setDefaultId(id);
          setProfiles(list);
          setProfileId(chooseProfile(list, id));
        });
      })
      .catch((e) => setError(errorText(e)));
  }, []);

  useEffect(() => {
    setQueryId(0);
    setRunAt("");
    setChange(null);
    setQueries([]);
    setFields(null);
    opening.current += 1;
    if (!profileId) return;
    // A slow answer for a profile no longer selected must not land.
    let current = true;
    ListQueries(profileId).then(
      (list) => current && setQueries(list),
      (e) => current && setError(errorText(e)),
    );
    Fields(profileId).then(
      (f) => current && setFields(f),
      (e) => current && setError(errorText(e)),
    );
    return () => {
      current = false;
    };
  }, [profileId]);

  function showRun(r: saved.Run) {
    setResult(r.result);
    setRunAt(r.runAt);
    setChange(r.added && r.dropped ? { added: r.added, dropped: r.dropped } : null);
    setFocus(null);
  }

  async function openQuery(id: number) {
    const mine = ++opening.current;
    setQueryId(id);
    setError("");
    setChange(null);
    if (id === 0) return;
    setJql(queries.find((q) => q.id === id)?.jql ?? "");
    setJqlOpen(false);
    // The rows on screen belong to whatever was open before.
    setResult(null);
    setRunAt("");
    try {
      const r = await LastRun(profileId, id);
      if (mine === opening.current && r.runAt) showRun(r);
    } catch (e) {
      if (mine === opening.current) setError(errorText(e));
    }
  }

  async function saveQuery() {
    const name = await prompt({ title: "Save query as", placeholder: "Name", submitLabel: "Save" });
    if (name === null) return;
    try {
      const q = await SaveQuery(profileId, name, jql);
      setQueries(await ListQueries(profileId));
      setQueryId(q.id);
      setRunAt("");
      setChange(null);
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function deleteQuery() {
    const target = queries.find((q) => q.id === queryId);
    if (!target) return;
    const yes = await confirm({
      title: `Delete ${target.name}?`,
      message: "This removes the saved query and its last run from this computer.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!yes) return;
    try {
      await DeleteQuery(profileId, target.id);
      setQueries(await ListQueries(profileId));
      setQueryId(0);
      setRunAt("");
      setChange(null);
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function run() {
    setRunning(true);
    setError("");
    setNotice(null);
    try {
      let r = await RunQuery(profileId, queryId, jql, false);
      if (r.result.needsConfirm) {
        const yes = await confirm({
          title: "Fetch a large result?",
          message: `This query matches ${r.result.total} issues. PIE fetches at most 5000 of them.`,
          confirmLabel: "Fetch",
          danger: false,
        });
        if (!yes) return; // nothing was fetched, so the last rows stay
        r = await RunQuery(profileId, queryId, jql, true);
      }
      showRun(r);
      // A run stores the JQL it ran on the saved query.
      if (queryId !== 0) setQueries(await ListQueries(profileId));
    } catch (e) {
      // The last good rows stay: a refused query says nothing about them.
      setError(errorText(e));
    } finally {
      setRunning(false);
    }
  }

  const replaceJql = useReplaceJql({ jql, setJql, queries, queryId, openQuery });
  useMenu({
    view: (id: View) => setView(id),
    // Each guard matches the disabled state of the button it stands for.
    profiles: () => !running && setManaging(true),
    fields: () => fields !== null && !running && setEditingFields(true),
    run: () => profileId !== "" && !running && jql.trim() !== "" && void run(),
    theme: (t: string) => {
      applyTheme(t);
      setShownTheme(document.documentElement.dataset.theme ?? "light");
    },
    about: () => setAbout(true),
  });

  if (startupError) {
    return (
      <div className="pie-main">
        <p role="alert" className="error-text">
          Project Issue Explorer could not start: {startupError}
        </p>
      </div>
    );
  }

  const hasProfile = profileId !== "";
  // Issues reached only through a link belong to Trace and the map, not to the
  // rows the analyst asked Jira for.
  const matched = result?.issues.filter((i) => i.matched) ?? [];

  return (
    <NoticeContext.Provider value={setNotice}>
    <ViewScope.Provider value={profileId}>
    <div className="app">
      <TopBar
        profiles={profiles}
        profileId={profileId}
        running={running}
        fieldsReady={fields !== null}
        shownTheme={shownTheme}
        onProfile={(id) => {
          setProfileId(id);
          setResult(null);
          setError("");
        }}
        onFields={() => setEditingFields(true)}
        onManageProfiles={() => setManaging(true)}
        onTheme={setShownTheme}
      />

      <main className="pie-main">
        {profiles !== null && !hasProfile && <FirstRun appName="Project Issue Explorer" onCreate={() => setManaging(true)} />}
        {hasProfile && (
          <form
            className="pie-query"
            onSubmit={(e) => {
              e.preventDefault();
              void run();
            }}
          >
            <div className="pie-saved">
              <label className="field-label" htmlFor="pie-saved-query">
                Saved query
              </label>
              <select
                id="pie-saved-query"
                className="detail-input"
                value={queryId}
                disabled={running}
                onChange={(e) => void replaceJql.openSaved(Number(e.target.value))}
              >
                <option value={0}>Unsaved query</option>
                {queries.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={running || jql.trim() === ""}
                onClick={() => void saveQuery()}
              >
                Save as...
              </button>
              {queryId !== 0 && (
                <>
                  <button type="button" className="btn btn-ghost" disabled={running} onClick={() => void deleteQuery()}>
                    Delete query
                  </button>
                  <KeepOffline
                    profileId={profileId}
                    queryId={queryId}
                    on={!!queries.find((q) => q.id === queryId)?.keepOffline}
                    disabled={running}
                    onChanged={() => ListQueries(profileId).then(setQueries)}
                    onError={setError}
                  />
                </>
              )}
              <JiraFilterPicker
                profileId={profileId}
                disabled={running}
                onPick={(id) => void replaceJql.pickFilter(id)}
              />
            </div>
            <JqlField jql={jql} onChange={setJql} open={jqlOpen} onOpenChange={setJqlOpen} />
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={running || jql.trim() === ""}>
                Run
              </button>
            </div>
          </form>
        )}

        <RunNotes change={change} error={error} result={result} caseKeys={cases.keys} />

        {hasProfile && <ViewTabs views={VIEWS} current={view} onSelect={setView} />}
        {/* Cases are PIE's own records; every other view needs a run. */}
        {view === "cases" && <CasesPage profileId={profileId} cases={cases.list} result={result} onChanged={cases.reload} />}
        {view === "cycles" && <CyclesPage profileId={profileId} result={result} />}
        {!result && view !== "cases" && view !== "cycles" && hasProfile && <p className="muted">Run a query to see this view.</p>}

        {result && view === "trace" && <TracePage result={result} focus={focus} onFocus={setFocus} />}
        {result && view === "map" && <ProjectMap profileId={profileId} result={result} onOpen={openInTrace} />}
        {result && view === "links" && (
          <LinkMap
            result={result}
            onOpen={openInTrace}
            refresh={{ profileId, queryId, runAt, onResult: setResult }}
            jiraUrl={profiles?.find((p) => p.id === profileId)?.jiraUrl}
          />
        )}

        {result && view === "stats" && <Statistics result={result} productField={fields?.productBase ?? ""} />}
        {result && view === "results" && matched.length > 0 && (
          <ResultsTable issues={matched} caseKeys={cases.keys} onOpenCases={cases.open} />
        )}
        {result && view === "results" && matched.length === 0 && <p className="muted">No issues match this query.</p>}
      </main>

      {editingFields && fields && (
        <FieldsDialog
          profileId={profileId}
          fields={fields}
          onClose={() => setEditingFields(false)}
          onSaved={(f) => {
            setEditingFields(false);
            setFields(f);
          }}
        />
      )}
      {about && <AboutModal onClose={() => setAbout(false)} />}
      {managing && profiles && (
        <ProfilesModal
          profiles={profiles}
          activeId={profileId}
          defaultId={defaultId}
          onDefault={setDefaultId}
          reload={() => loadProfiles()}
          onClose={() => setManaging(false)}
        />
      )}
      <StatusBar
        profile={profiles?.find((p) => p.id === profileId)?.name}
        summary={running ? "Running..." : result ? countText(result, matched.length) : undefined}
        runAt={queryId !== 0 && runAt ? runAtText(runAt) : undefined}
        progress={progress}
        notice={notice}
        onDismiss={() => setNotice(null)}
        theme={shownTheme}
      />
    </div>
    </ViewScope.Provider>
    </NoticeContext.Provider>
  );
}
