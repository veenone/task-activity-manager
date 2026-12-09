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
