package main

import (
	"errors"
	"fmt"
	"log"
	"strconv"
	"strings"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	corejira "agile-suite/core/jira"
	"agile-suite/core/profile"
	"agile-suite/tam/internal/backend"
	demobackend "agile-suite/tam/internal/backend/demo"
	jirabackend "agile-suite/tam/internal/backend/jira"
	"agile-suite/tam/internal/issuerepo"
	"agile-suite/tam/internal/suiteprofiles"
	"agile-suite/tam/internal/syncer"
)

const (
	// settingRequirementType is the per-profile key for the Jira issue type
	// name TAM treats as a requirement.
	settingRequirementType = "requirement_issue_type"
	// settingAllProjectBoards keeps the boards of other projects that Jira
	// returns for this one. Off by default: the board list answers with
	// every board whose filter mentions the project, and reading another
	// team's board can cost more than the whole project's sync.
	settingAllProjectBoards = "boards_all_projects"
	// settingTransitionResolution is the per-profile key for the resolution
	// name a board transition sends when the workflow asks for one. Most
	// Data Center workflows put a resolution screen on the way into Done,
	// and the backend falls back to the transition's first allowed value
	// when this is unset or names something the transition does not offer.
	settingTransitionResolution = "transition_resolution"
	// settingDetailCacheMinutes is the per-profile key for how long a cached
	// detail is served without asking Jira again. Unset means
	// defaultDetailCacheMinutes; 0 means it never expires, which is what
	// makes a selected issue readable with no connection at all until the
	// shell's Refresh clears the cache.
	settingDetailCacheMinutes = "detail_cache_minutes"
	// settingJiraUsername and settingJiraDisplayName are the per-profile keys
	// for the connected Jira user, written at the start of every sync and by
	// TestProfileConnection.
	settingJiraUsername    = "jira_username"
	settingJiraDisplayName = "jira_display_name"
	// defaultDetailCacheMinutes is that setting's default.
	defaultDetailCacheMinutes = 10
	// syncProgressEvent carries syncer.Progress frames to the frontend.
	syncProgressEvent = "tam:sync-progress"
	// backendSlowLock is how long a backend lock wait or build has to take
	// before it is worth a log line. Both are meant to be instant.
	backendSlowLock = 2 * time.Second
)

// requireProfile is requireStore plus the profile row, so every issue
// method starts from a profile that exists.
func (a *App) requireProfile(profileID string) (profile.Profile, error) {
	if err := a.requireStore(); err != nil {
		return profile.Profile{}, err
	}
	if strings.TrimSpace(profileID) == "" {
		return profile.Profile{}, errors.New("no profile selected")
	}
	p, err := a.profiles.Get(profileID)
	if err != nil {
		return profile.Profile{}, fmt.Errorf("profile %s: %w", profileID, err)
	}
	return p, nil
}

// backendFor returns the profile's backend, building it on first use. A
// demo URL gets the offline dataset; anything else gets a Jira client with
// the profile's TLS settings and the PAT from the credential store. The
// token goes into the client and nowhere else.
func (a *App) backendFor(p profile.Profile) (backend.IssueBackend, error) {
	// The lock is held across a credential read and two store reads below, so
	// every bound call that needs a backend queues behind whichever one got
	// here first. Timing both halves is what tells a slow build apart from a
	// call that never came back.
	waited := time.Now()
	a.backendMu.Lock()
	defer a.backendMu.Unlock()
	if held := time.Since(waited); held > backendSlowLock {
		log.Printf("tam: waited %s for the backend lock (%s)", held.Round(time.Millisecond), p.Name)
	}
	if b, ok := a.backends[p.ID]; ok {
		return b, nil
	}
	built := time.Now()
	defer func() {
		if d := time.Since(built); d > backendSlowLock {
			log.Printf("tam: building the backend for %s took %s", p.Name, d.Round(time.Millisecond))
		}
	}()
	var b backend.IssueBackend
	if suiteprofiles.IsDemoURL(p.JiraURL) {
		extras, err := a.repo.ExtraProjects(a.ctx, p.ID)
		if err != nil {
			return nil, err
		}
		b = demobackend.New(p.ProjectKey, extras...)
	} else {
		token, err := a.creds.Load(p.ID)
		if err != nil {
			return nil, fmt.Errorf("read the token for %s: %w", p.Name, err)
		}
		reqType, err := a.repo.ProfileSetting(a.ctx, p.ID, settingRequirementType)
		if err != nil {
			return nil, err
		}
		resolution, err := a.repo.ProfileSetting(a.ctx, p.ID, settingTransitionResolution)
		if err != nil {
			return nil, err
		}
		client := corejira.NewClient(p.JiraURL, token, tlsOptions(p)...)
		jb := jirabackend.New(client, reqType)
		jb.SetTransitionResolution(resolution)
		b = jb
	}
	a.backends[p.ID] = b
	return b, nil
}

// backendForProfile resolves the profile and its backend in one step, the
// pair every bound write method starts with.
func (a *App) backendForProfile(profileID string) (profile.Profile, backend.IssueBackend, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return profile.Profile{}, nil, err
	}
	b, err := a.backendFor(p)
	if err != nil {
		return profile.Profile{}, nil, err
	}
	return p, b, nil
}

// allProjectBoards reads the profile's board-scope setting. A read failure
// is the default, not an error: it decides how much a sync pulls, never
// whether it may run.
func (a *App) allProjectBoards(profileID string) bool {
	v, err := a.repo.ProfileSetting(a.ctx, profileID, settingAllProjectBoards)
	if err != nil {
		log.Printf("tam: read the board scope for %s: %v", profileID, err)
		return false
	}
	return strings.EqualFold(strings.TrimSpace(v), "true")
}

// forgetBackend drops a cached backend so the next call rebuilds it, which
// is what changing the requirement type needs.
func (a *App) forgetBackend(profileID string) {
	a.backendMu.Lock()
	delete(a.backends, profileID)
	a.backendMu.Unlock()
}

// tlsOptions derives the client options from a profile's TLS settings.
func tlsOptions(p profile.Profile) []corejira.Option {
	return tlsOptionsFor(p.CACert, p.AllowUntrustedTLS)
}

// tlsOptionsFor is tlsOptions over the two values alone, so the connection
// test can apply the settings a form is still holding, before they are saved.
func tlsOptionsFor(caCert string, allowUntrustedTLS bool) []corejira.Option {
	var opts []corejira.Option
	if strings.TrimSpace(caCert) != "" {
		opts = append(opts, corejira.WithCACert(caCert))
	}
	if allowUntrustedTLS {
		opts = append(opts, corejira.WithInsecureTLS(true))
	}
	return opts
}

// emitProgress forwards one frame to the frontend. A context with no Wails
// runtime behind it, which is what a unit test holds, has nothing to
// forward to, and Wails answers that case with log.Fatal rather than an
// error, so the frame is dropped instead. "events" is the key Wails' own
// runtime reads the emitter from.
func (a *App) emitProgress(p syncer.Progress) {
	if a.ctx == nil || a.ctx.Value("events") == nil {
		return
	}
	runtime.EventsEmit(a.ctx, syncProgressEvent, p)
}

// SyncIssues pulls the profile's issues, incrementally or in full, and
// emits tam:sync-progress frames while it runs. It returns when the sync
// has finished or failed. One sync per profile at a time: a second call
// while the first is still running is refused rather than queued.
func (a *App) SyncIssues(profileID string, full bool) (syncer.Summary, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return syncer.Summary{}, err
	}
	// Logged on the way in as well as the way out: a sync that never returns
	// used to leave no trace at all, so the log could not say whether the call
	// had even reached Go. The frontend stays locked until this returns, which
	// makes a silent hang here indistinguishable from a frozen UI.
	kind := "sync"
	if full {
		kind = "full sync"
	}
	log.Printf("tam: %s started for %s (%s)", kind, p.Name, p.ProjectKey)
	if err := a.acquire(p.ID, "sync"); err != nil {
		log.Printf("tam: %s refused for %s: %v", kind, p.Name, err)
		return syncer.Summary{}, err
	}
	defer a.release(p.ID)

	b, err := a.backendFor(p)
	if err != nil {
		log.Printf("tam: %s could not build the backend for %s: %v", kind, p.Name, err)
		return syncer.Summary{}, err
	}
	eng := syncer.New(b, a.repo)
	eng.Boards = a.boards
	eng.AllProjectBoards = a.allProjectBoards(p.ID)
	if eng.ExtraProjects, err = a.repo.ExtraProjects(a.ctx, p.ID); err != nil {
		return syncer.Summary{}, err
	}
	sum, err := eng.Sync(a.ctx, p.ID, p.ProjectKey, p.ScopeJQL, full, a.emitProgress)
	if sum.Boards != nil {
		sum.Boards.EnsureDropped()
	}
	if err != nil {
		log.Printf("tam: sync %s (%s) failed: %v", p.Name, p.ProjectKey, err)
		return sum, syncFailure(err)
	}
	log.Printf("tam: synced %s (%s): %d fetched of %d in the project, %d upserted in %s",
		p.Name, p.ProjectKey, sum.Fetched, sum.ProjectTotal, sum.Upserted, sum.Elapsed)
	return sum, nil
}

// GetSyncState reports when the profile last synced and how many issues
// are cached.
func (a *App) GetSyncState(profileID string) (issuerepo.SyncState, error) {
	if err := a.requireStore(); err != nil {
		return issuerepo.SyncState{}, err
	}
	return a.repo.SyncState(a.ctx, profileID)
}

// ListIssues is the Backlog grid's page.
func (a *App) ListIssues(profileID string, q issuerepo.IssueQuery) (issuerepo.IssuePage, error) {
	if err := a.requireStore(); err != nil {
		return issuerepo.IssuePage{}, err
	}
	return a.repo.ListIssues(a.ctx, profileID, q)
}

// cachedDetailFresh reports whether a detail cached at fetchedAt is still
// served without asking Jira. The window is the profile's
// detail_cache_minutes, and 0 is not "always stale" but "never expires": a
// profile set that way reads its details entirely out of the cache. An
// unreadable setting is the default rather than an error, since this decides
// when a refetch happens and never whether the panel may open.
func (a *App) cachedDetailFresh(profileID string, fetchedAt time.Time) bool {
	minutes := defaultDetailCacheMinutes
	switch v, err := a.repo.ProfileSetting(a.ctx, profileID, settingDetailCacheMinutes); {
	case err != nil:
		log.Printf("tam: read the detail cache window for %s: %v", profileID, err)
	case strings.TrimSpace(v) == "":
	default:
		m, err := strconv.Atoi(strings.TrimSpace(v))
		if err != nil || m < 0 {
			log.Printf("tam: %s is %q for %s, using %d minutes", settingDetailCacheMinutes, v, profileID, defaultDetailCacheMinutes)
			break
		}
		minutes = m
	}
	return minutes == 0 || time.Since(fetchedAt) < time.Duration(minutes)*time.Minute
}

// GetIssueDetail returns the cached detail when it is fresh, otherwise
// fetches it from the backend and caches it.
func (a *App) GetIssueDetail(profileID, key string) (backend.IssueDetail, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return backend.IssueDetail{}, err
	}
	cached, fetchedAt, ok, err := a.repo.ReadDetail(a.ctx, p.ID, key)
	if err != nil {
		return backend.IssueDetail{}, err
	}
	if ok && (strings.HasPrefix(key, issuerepo.DraftPrefix) || a.cachedDetailFresh(p.ID, fetchedAt)) {
		return cached, nil
	}
	b, err := a.backendFor(p)
	if err != nil {
		return backend.IssueDetail{}, err
	}
	d, err := b.GetIssueDetail(a.ctx, key)
	if err != nil {
		if ok {
			// Offline, or Jira refused: the stale detail is the description,
			// the links and the comments the panel was showing a moment ago,
			// and it beats an error page in every case where this read fails.
			// Its fetch time travels with it, so the panel can say how old it
			// is rather than pass it off as current.
			log.Printf("tam: serving the cached detail for %s: %v", key, err)
			return cached, nil
		}
		return backend.IssueDetail{}, err
	}
	if err := a.repo.WriteDetail(a.ctx, p.ID, key, d, time.Now()); err != nil {
		return backend.IssueDetail{}, err
	}
	fresh, _, _, err := a.repo.ReadDetail(a.ctx, p.ID, key)
	if err != nil {
		return backend.IssueDetail{}, err
	}
	return fresh, nil
}

// RefreshDetails drops the profile's cached issue details, which is what the
// shell's Refresh is: the next read of whatever is on screen goes back to
// Jira. It is also the only way past a detail_cache_minutes of 0, where a
// detail otherwise never expires.
//
// It takes the same per-profile lock under the same name a sync does. It is
// the same class of operation, clearing the cache a sync, a commit and a
// report all read, and the frontend reaches it through SyncContext for the
// same reason, so neither end offers what the other would refuse.
func (a *App) RefreshDetails(profileID string) error {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return err
	}
	if err := a.acquire(p.ID, "sync"); err != nil {
		return err
	}
	defer a.release(p.ID)
	return a.repo.ClearDetails(a.ctx, p.ID)
}

// ListLinkedTests returns the tests linked to key through the suite's
// requirement link type.
func (a *App) ListLinkedTests(profileID, key string) ([]issuerepo.LinkedTest, error) {
	if err := a.requireStore(); err != nil {
		return nil, err
	}
	s, err := a.settings.Get()
	if err != nil {
		return nil, err
	}
	return a.repo.ListLinkedTests(a.ctx, profileID, key, s.RequirementLinkType)
}

// ListSprints returns the sprints seen in the cached issues.
func (a *App) ListSprints(profileID string) ([]issuerepo.SprintRef, error) {
	if err := a.requireStore(); err != nil {
		return nil, err
	}
	sprints, err := a.repo.ListSprints(a.ctx, profileID)
	if err != nil {
		return nil, err
	}
	if sprints == nil {
		sprints = []issuerepo.SprintRef{}
	}
	return sprints, nil
}

// GetProfileSetting reads a per-profile TAM setting; "" when unset.
func (a *App) GetProfileSetting(profileID, key string) (string, error) {
	if err := a.requireStore(); err != nil {
		return "", err
	}
	if strings.TrimSpace(key) == "" {
		return "", errors.New("setting key is empty")
	}
	return a.repo.ProfileSetting(a.ctx, profileID, key)
}

// SetProfileSetting writes a per-profile TAM setting and drops the
// profile's cached backend, since the requirement type and the transition
// resolution both feed into it.
// Changing the requirement type also resets the sync cursor, so the next
// sync pulls the whole scope again under the new type.
func (a *App) SetProfileSetting(profileID, key, value string) error {
	if err := a.requireStore(); err != nil {
		return err
	}
	if strings.TrimSpace(key) == "" {
		return errors.New("setting key is empty")
	}
	if err := a.repo.SetProfileSetting(a.ctx, profileID, key, strings.TrimSpace(value)); err != nil {
		return err
	}
	if key == settingRequirementType {
		if err := a.repo.ResetSyncCursor(a.ctx, profileID); err != nil {
			return err
		}
	}
	a.forgetBackend(profileID)
	return nil
}
