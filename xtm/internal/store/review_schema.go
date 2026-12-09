package store

// reviewSchema holds review sessions (#697): a test leader scopes a set of
// tests, walks through them, records a decision per test, and closes the
// session, which journals the decisions. List-valued columns (statuses,
// labels, fix versions) hold JSON arrays of strings.
//
// review_item keeps a snapshot of the test's summary and status from when it
// was scoped, so close can refuse a test whose status has moved since and a
// closed session still reads as it was decided.
const reviewSchema = `
CREATE TABLE IF NOT EXISTS review_session (
	profile_id           TEXT NOT NULL,
	id                   TEXT NOT NULL,
	title                TEXT NOT NULL,
	state                TEXT NOT NULL DEFAULT 'draft',
	facilitator          TEXT NOT NULL DEFAULT '',
	participants         TEXT NOT NULL DEFAULT '',
	eligible_statuses    TEXT NOT NULL DEFAULT '[]',
	target_plan          TEXT NOT NULL DEFAULT '',
	approve_status       TEXT NOT NULL DEFAULT '',
	approve_labels       TEXT NOT NULL DEFAULT '[]',
	approve_fix_versions TEXT NOT NULL DEFAULT '[]',
	rework_status        TEXT NOT NULL DEFAULT '',
	rework_label         TEXT NOT NULL DEFAULT '',
	notes                TEXT NOT NULL DEFAULT '',
	created_at           TEXT NOT NULL,
	updated_at           TEXT NOT NULL DEFAULT '',
	closed_at            TEXT NOT NULL DEFAULT '',
	PRIMARY KEY (profile_id, id)
);

CREATE TABLE IF NOT EXISTS review_item (
	profile_id    TEXT NOT NULL,
	session_id    TEXT NOT NULL,
	test_key      TEXT NOT NULL,
	rank          INTEGER NOT NULL DEFAULT 0,
	summary       TEXT NOT NULL DEFAULT '',
	status        TEXT NOT NULL DEFAULT '',
	decision      TEXT NOT NULL DEFAULT '',
	target_status TEXT NOT NULL DEFAULT '',
	labels        TEXT NOT NULL DEFAULT '[]',
	fix_versions  TEXT NOT NULL DEFAULT '[]',
	remarks       TEXT NOT NULL DEFAULT '',
	decided_at    TEXT NOT NULL DEFAULT '',
	applied_at    TEXT NOT NULL DEFAULT '',
	apply_error   TEXT NOT NULL DEFAULT '',
	PRIMARY KEY (profile_id, session_id, test_key)
);
`

// reviewPageColumns record the Confluence page a closed session was published
// to and the version XTM wrote, so the next publish updates that page and
// notices an edit made in Confluence (#697 Phase 2).
var reviewPageColumns = []string{
	`ALTER TABLE review_session ADD COLUMN confluence_page_id TEXT NOT NULL DEFAULT ''`,
	`ALTER TABLE review_session ADD COLUMN confluence_version INTEGER NOT NULL DEFAULT 0`,
}

// reviewIndexSchema records each index page a collection of sessions was
// published to, by its title, for the same reason.
const reviewIndexSchema = `
CREATE TABLE IF NOT EXISTS review_index_page (
	profile_id   TEXT NOT NULL,
	title        TEXT NOT NULL,
	page_id      TEXT NOT NULL,
	version      INTEGER NOT NULL,
	published_at TEXT NOT NULL,
	PRIMARY KEY (profile_id, title)
);
`

// reviewSeriesColumn ties a session to the series it was started from. A
// session outlives its series, so this is a plain id, not a constraint.
const reviewSeriesColumn = `ALTER TABLE review_session ADD COLUMN series_id TEXT NOT NULL DEFAULT ''`

// reviewSeriesSchema is a template that review sessions are started from, for
// reviews that recur (#697 Phase 3). filter is a JSON testrepo.Query: the
// tests a session starts with. The other columns are the session defaults.
const reviewSeriesSchema = `
CREATE TABLE IF NOT EXISTS review_series (
	profile_id           TEXT NOT NULL,
	id                   TEXT NOT NULL,
	title                TEXT NOT NULL,
	cadence              TEXT NOT NULL DEFAULT '',
	filter               TEXT NOT NULL DEFAULT '',
	facilitator          TEXT NOT NULL DEFAULT '',
	participants         TEXT NOT NULL DEFAULT '',
	eligible_statuses    TEXT NOT NULL DEFAULT '[]',
	target_plan          TEXT NOT NULL DEFAULT '',
	approve_status       TEXT NOT NULL DEFAULT '',
	approve_labels       TEXT NOT NULL DEFAULT '[]',
	approve_fix_versions TEXT NOT NULL DEFAULT '[]',
	rework_status        TEXT NOT NULL DEFAULT '',
	rework_label         TEXT NOT NULL DEFAULT '',
	created_at           TEXT NOT NULL,
	updated_at           TEXT NOT NULL DEFAULT '',
	PRIMARY KEY (profile_id, id)
);
`
