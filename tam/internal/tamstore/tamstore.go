// Package tamstore is Task Activity Manager's own database: everything that
// is not a profile, connection, or global setting, because those live in the
// shared profiles.db. Version 1 carries no app tables. Version 2 adds the
// issue tables, version 3 the shared journal tables, version 4 the
// cached Jira user list, version 5 the board tables and the issue's status
// id, version 6 re-keys the sprint table by board, version 7 adds the
// sprint's goal, version 8 adds the sprint_report table and the sprint's
// complete_date, and version 9 adds local ritual documents. Version 10 adds
// ritual_document's issues_json column and converts version 9's bare key
// arrays into it as {"key","remark"} objects, so a draft written before
// per-issue remarks existed keeps its issues and their order. Version 11
// repeats that same column add and conversion, guarded to be a no-op on a
// healthy version 10 database: some development builds recorded the version
// 10 stamp before the issues_json migration actually ran, and this repairs
// those files without re-running the conversion where it already happened.
// Version 12 adds ritual_document's base_body, conflict_body and
// conflict_version, the three facts the ritual sync compares and resolves
// with.
// Version 13 adds sprint's draft flag: a sprint drafted in TAM sits in
// sprint under a negative id with draft = 1 until Commit creates it in
// Jira.
// Version 14 adds the issue's assignee_name: the assignee column holds a
// display name, which is neither unique nor stable, so matching an issue to
// the connected user needs the username instead.
// Version 15 adds the same draft flag to board, for a board drafted the same
// way; unlike version 13 it backfills nothing, since a draft board is
// something the user makes and not something a sync discovers.
// Version 16 adds edit_screen, the fields Jira says an issue of one project
// and type may be edited with. A whole new table, so it needs no migration
// entry for the same reason sprint_report and ritual_document needed none:
// CREATE TABLE IF NOT EXISTS in Base picks it up on an older file's next
// open.
// Version 17 adds the issue's description, so the detail panel reads it off
// the row instead of fetching it the first time an issue is opened. It is
// the one nullable column on issue: NULL means no sync has ever carried a
// description for that row, which is a different fact from an issue that has
// none, and the panel says so rather than drawing a blank. It backfills from
// detail_json, where the description (and any uncommitted edit to it) lived
// before this version, so the first launch after upgrading shows what TAM
// already held rather than waiting on a sync.
// Version 18 adds the sprint's membership_synced: whether a boards pass has
// asked Jira what this sprint holds and got an answer. board_issue cannot
// carry that, because it is equally empty for a sprint nobody has read and
// for one that genuinely holds nothing of the project being synced, and the
// closed-sprint backfill has to tell those apart or it spends a unit of
// every pass on the same empty sprints and never reaches the tail of a
// board whose filter spans several projects. A column add in version 15's
// shape, and it backfills nothing: before this version no closed sprint's
// membership was ever fetched, so 0 is the truth for every cached row.
// Version 19 adds the issue's status_category, Jira's own bucket for the
// status: "new", "indeterminate" or "done" on every instance, where the
// status name is whatever that instance calls it. Version 14's shape, a
// column add and a watermark clear, because a row cached before this
// version has no category and only a sync can fetch one. Until it does,
// the empty string is what the frontend falls back from.
// Version 20 adds board_column's wip_min, wip_max and constraint_type: a
// column's WIP limits and what the board counts them in. The two limits are
// the one pair of nullable columns in the board tables, because a column
// with no limit is the ordinary case and zero is a limit a board can really
// set. Version 15's shape otherwise, a column add with nothing to backfill:
// a boards pass replaces a board's columns wholesale, so the next one fills
// them in, and until it does a board reads as having no limits rather than
// limits of zero.
// Version 21 adds board_column_limit, the maximum a user sets in TAM for a
// column Jira sets no limit on. A whole new table, so it arrives through
// baseDDL the way edit_screen did at version 16 and there is no migration
// entry to run. It is keyed on the column's name rather than on its position
// because a boards pass replaces a board's columns wholesale: a position is
// only where the column sat at the last sync, so a limit keyed on one would
// move to whichever column ended up there after a reorder in Jira.
// Version 22 adds done_agreement_tick, the items of the board's done
// agreement a reader has ticked for one issue. Version 21's shape, a whole
// new table through baseDDL with no migration entry to run. It is the one
// write in TAM that is neither journalled nor pushed: see the comment on the
// table itself.
package tamstore

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"

	"agile-suite/core/journal"
	"agile-suite/core/store"
)

// Schema is TAM's local schema. Version 3 adds the shared journal tables
// and version 4 the cached Jira user list behind the assignee picker;
// both are plain CREATE TABLE IF NOT EXISTS, so an older database picks
// them up on its next open. Version 5 adds the board tables and the
// issue's status id, and that one needs the migration below, because
// CREATE TABLE IF NOT EXISTS cannot add a column to a table that is
// already there. Version 6 re-keys sprint by board, which needs a
// migration for the same reason: CREATE TABLE IF NOT EXISTS leaves a table
// that already exists exactly as it is, primary key included. Version 7
// adds the sprint's goal, the same shape as version 5's column add.
// Version 8 adds two things: sprint_report, a plain CREATE TABLE IF NOT
// EXISTS that needs no migration entry at all, and the sprint's
// complete_date, a column add in version 7's own shape.
// Version 9 adds ritual_document through the same idempotent base DDL path
// as sprint_report.
// The recorded version was left at 14 when migration 15 was added, so
// migration 15 re-ran on every open of a version 14 file instead of once.
// It is idempotent, so nothing broke, but the stamp has to move with the
// migrations it gates.
var Schema = store.Schema{
	Version: 30,
	Base:    baseDDL + sprintDDL + sprintReportDDL + ritualDocumentDDL + editScreenDDL + columnLimitDDL + doneTickDDL + catalogDDL + journal.DDL,
	Migrations: []store.Migration{{
		Version: 5,
		// SQLite has no ADD COLUMN IF NOT EXISTS, and a database created
		// fresh at version 5 already has the column from baseDDL, so a
		// duplicate-column error here is the expected no-op.
		Apply: func(db *sql.DB) error {
			// store.AddColumnIfMissing already treats "duplicate column" as
			// success, which is what a fresh version 5 file needs, since
			// baseDDL gave it the column a moment ago.
			if err := store.AddColumnIfMissing(db, "issue", "status_id TEXT NOT NULL DEFAULT ''"); err != nil {
				return err
			}
			// The board matches cards to columns by status id, and an
			// incremental sync only re-reads issues Jira says changed, so
			// rows cached before version 5 would never get one. Clearing
			// the watermark drops the `updated >=` filter from the next
			// sync, which refetches every issue and fills the column. It
			// is not the same as a full sync: nothing is purged first,
			// and nothing here should be made to purge.
			//
			// issuerepo.ResetSyncCursor does this for one profile and
			// stays the way application code does it; a migration has no
			// profile in hand, so it clears them all in one statement.
			_, err := db.Exec(`UPDATE sync_state SET last_synced = ''`)
			return err
		},
	}, {
		Version: 6,
		// sprint was keyed (profile_id, id) through version 5, but the
		// boards sync clears and writes sprints one board at a time and
		// Jira Data Center hands the same sprint to every board whose
		// filter reaches it. Two scrum boards over one project therefore
		// collided on the second board's insert and took the whole pass
		// down. SQLite cannot change a primary key in place, and the table
		// is a cache the next sync refills with nothing joining to its
		// rows, so dropping it costs one sync and nothing else. A database
		// created fresh at version 6 gets the new key from baseDDL and
		// drops an empty table here.
		Apply: func(db *sql.DB) error {
			if _, err := db.Exec(`DROP TABLE IF EXISTS sprint`); err != nil {
				return err
			}
			_, err := db.Exec(sprintDDL)
			return err
		},
	}, {
		Version: 7,
		// Jira has sent a sprint's goal on every read since the boards work
		// landed in Phase 3a; nothing between here and the wire kept it.
		// This follows version 5's shape rather than version 6's: a plain
		// column add costs nothing a drop and recreate would also cost,
		// and dropping sprint here would empty every board's sprint picker
		// until the user next presses Refresh in the Boards view. On a
		// database still at version 5, migration 6 runs first and rebuilds
		// sprint from sprintDDL, which by then already carries this
		// column, so this add lands as the duplicate-column no-op
		// AddColumnIfMissing treats as success.
		//
		// Unlike version 5's status id, nothing here clears a watermark to
		// backfill the column: a sprint is not read by an issue sync, and
		// its only refresh is a board's own Refresh button. Every sprint
		// cached before this version keeps an empty goal until the next
		// Boards Refresh rewrites it.
		Apply: func(db *sql.DB) error {
			return store.AddColumnIfMissing(db, "sprint", "goal TEXT NOT NULL DEFAULT ''")
		},
	}, {
		Version: 8,
		// sprint_report is a brand new table, so it needs nothing here:
		// sprintReportDDL is already part of Base, and CREATE TABLE IF NOT
		// EXISTS picks it up on an older database's next open the same way
		// the journal tables and the user cache did at versions 3 and 4.
		// complete_date is the one piece of this version that does need a
		// migration entry, for the same reason goal did at version 7: a
		// table that already exists is not touched by CREATE TABLE IF NOT
		// EXISTS, primary key or columns alike. On a database still behind
		// version 6, migration 6 runs first and rebuilds sprint from
		// sprintDDL, which by then already carries this column, so this add
		// lands as the duplicate-column no-op AddColumnIfMissing treats as
		// success.
		//
		// Nothing here backfills a sprint cached before this version, the
		// same as goal before it: a sprint is not read by an issue sync, so
		// complete_date stays empty until the Boards view's own Refresh
		// rewrites it.
		Apply: func(db *sql.DB) error {
			return store.AddColumnIfMissing(db, "sprint", "complete_date TEXT NOT NULL DEFAULT ''")
		},
	}, {
		Version: 10,
		// ritual_document arrived whole at version 9, so Base created it and
		// no migration was needed. issues_json is a column on a table that now
		// exists, which CREATE TABLE IF NOT EXISTS will not touch, so it needs
		// the same treatment goal and complete_date got at versions 7 and 8.
		//
		// The old issue_keys_json is left in place and unread rather than
		// dropped: SQLite makes column removal a table rebuild, and a rebuild
		// here would risk a user's unpublished drafts to reclaim nothing.
		Apply: func(db *sql.DB) error {
			if err := store.AddColumnIfMissing(db, "ritual_document", "issues_json TEXT NOT NULL DEFAULT '[]'"); err != nil {
				return err
			}
			return convertRitualIssueKeys(db)
		},
	}, {
		Version: 11,
		// Some development builds recorded v10 before adding issues_json.
		// Repair those files without restoring deliberately cleared selections
		// in healthy v10 databases, where the legacy keys may still be present.
		Apply: func(db *sql.DB) error {
			var exists int
			if err := db.QueryRow(`SELECT COUNT(*) FROM pragma_table_info('ritual_document') WHERE name = 'issues_json'`).Scan(&exists); err != nil {
				return fmt.Errorf("check ritual issue column: %w", err)
			}
			if exists != 0 {
				return nil
			}
			if err := store.AddColumnIfMissing(db, "ritual_document", "issues_json TEXT NOT NULL DEFAULT '[]'"); err != nil {
				return err
			}
			return convertRitualIssueKeys(db)
		},
	}, {
		Version: 12,
		// The ritual sync keeps three more facts per page: the body as of the
		// last synced version, and a newer remote body a Sync found while local
		// edits were pending, with its version. Column adds in version 7's
		// shape; a fresh database has them from ritualDocumentDDL already, which
		// AddColumnIfMissing treats as success. No row is rewritten: this
		// migration knows no sprint names to render a template from, so rows
		// written before it are upgraded by ritualsync.Ensure instead.
		Apply: func(db *sql.DB) error {
			for _, column := range []string{
				"base_body TEXT NOT NULL DEFAULT ''",
				"conflict_body TEXT NOT NULL DEFAULT ''",
				"conflict_version INTEGER NOT NULL DEFAULT 0",
			} {
				if err := store.AddColumnIfMissing(db, "ritual_document", column); err != nil {
					return err
				}
			}
			return nil
		},
	}, {
		Version: 13,
		// A sprint drafted in TAM is a row here under a negative id, flagged
		// draft, beside a sprint_create journal row, until Commit creates it
		// in Jira and rewrites the id. A column add in version 7's shape: a
		// fresh database has it from sprintDDL already, which
		// AddColumnIfMissing treats as success, and every cached sprint Jira
		// sent is not a draft, which is what the default says.
		Apply: func(db *sql.DB) error {
			return store.AddColumnIfMissing(db, "sprint", "draft INTEGER NOT NULL DEFAULT 0")
		},
	}, {
		Version: 14,
		// The issue's assignee column holds a display name, which is not
		// unique and changes, so "Assigned to me" needs the username
		// instead. Same shape as version 5's status id: a column add, and a
		// watermark clear so the next sync backfills every row already
		// cached, since an incremental sync only re-reads what Jira reports
		// changed.
		Apply: func(db *sql.DB) error {
			if err := store.AddColumnIfMissing(db, "issue", "assignee_name TEXT NOT NULL DEFAULT ''"); err != nil {
				return err
			}
			_, err := db.Exec(`UPDATE sync_state SET last_synced = ''`)
			return err
		},
	}, {
		Version: 15,
		// A board drafted in TAM is a row here under a negative id, flagged
		// draft, beside a board_create journal row, until Commit creates it
		// in Jira and rewrites the id. The same column-add shape as version
		// 13: a fresh database has it from baseDDL already, which
		// AddColumnIfMissing treats as success, and every cached board Jira
		// sent is not a draft, which is what the default says.
		Apply: func(db *sql.DB) error {
			return store.AddColumnIfMissing(db, "board", "draft INTEGER NOT NULL DEFAULT 0")
		},
	}, {
		Version: 17,
		// The description moves onto the row so the detail panel reads it
		// from disk. The shape of version 5's status id and version 14's
		// assignee name: a column add, then a watermark clear so the next
		// sync fills in every row already cached, since an incremental sync
		// only re-reads what Jira reports changed and an issue nobody
		// touches again would otherwise never gain one.
		//
		// The one difference from those two is the absent NOT NULL DEFAULT.
		// A row nothing knows a description for must read as "not read yet"
		// rather than as an issue with none, and only NULL says that.
		//
		// Which is why the backfill comes first. Before this version the
		// description lived in detail_json: every issue whose panel had been
		// opened holds one there, and so does every uncommitted description
		// edit, because the old writeField had nowhere else to put one. Left
		// behind, the first launch after upgrading would draw "not synced
		// yet" over the user's own pending text, and offline it would stay
		// that way, which is the one thing local-first has to not do.
		// json_extract answers NULL for a missing key and for a JSON null,
		// so a row whose detail says the issue has no description backfills
		// as the empty string (a fact) and a row with no detail at all stays
		// NULL (not a fact).
		Apply: func(db *sql.DB) error {
			if err := store.AddColumnIfMissing(db, "issue", "description TEXT"); err != nil {
				return err
			}
			if _, err := db.Exec(`UPDATE issue SET description = json_extract(detail_json, '$.description')
				WHERE description IS NULL AND detail_json IS NOT NULL AND detail_json <> ''
				AND json_valid(detail_json) AND json_extract(detail_json, '$.description') IS NOT NULL`); err != nil {
				return fmt.Errorf("backfill descriptions from the detail cache: %w", err)
			}
			_, err := db.Exec(`UPDATE sync_state SET last_synced = ''`)
			return err
		},
	}, {
		Version: 18,
		// Whether a boards pass has asked Jira what this sprint holds. The
		// same column-add shape as version 15, and nothing to backfill: no
		// closed sprint's membership was ever fetched before this version,
		// so every cached row starts unread, which is what the default
		// says. An active or future sprint is fetched on every pass, so the
		// flag is only ever read for a closed one.
		Apply: func(db *sql.DB) error {
			return store.AddColumnIfMissing(db, "sprint", "membership_synced INTEGER NOT NULL DEFAULT 0")
		},
	}, {
		Version: 19,
		// Jira's own bucket for the status, which is what the chip's colour
		// has to come from: the status name is per-instance and often not
		// English, so guessing from it paints every custom status the same
		// grey. Version 14's shape, a column add and a watermark clear:
		// nothing local can work out a category, only a sync carries one, and
		// an incremental sync re-reads only what Jira reports changed, so a
		// row nobody touches again would never gain one. Until the sync runs
		// the column is empty, which is what the chip falls back from.
		Apply: func(db *sql.DB) error {
			if err := store.AddColumnIfMissing(db, "issue", "status_category TEXT NOT NULL DEFAULT ''"); err != nil {
				return err
			}
			_, err := db.Exec(`UPDATE sync_state SET last_synced = ''`)
			return err
		},
	}, {
		Version: 20,
		// A board column's WIP limits and what the board counts them in.
		// Version 15's shape, a column add with nothing to backfill, and
		// nothing to clear either: a boards pass replaces a board's columns
		// wholesale, so the next one fills these in without being asked.
		// The two limits are nullable on purpose. Until that pass runs they
		// are NULL, which says this board has no limit stored rather than
		// that every column is limited to nothing.
		Apply: func(db *sql.DB) error {
			for _, col := range []string{
				"wip_min INTEGER",
				"wip_max INTEGER",
				"constraint_type TEXT NOT NULL DEFAULT ''",
			} {
				if err := store.AddColumnIfMissing(db, "board_column", col); err != nil {
					return err
				}
			}
			return nil
		},
	}, {
		Version: 23,
		// Jira's time tracking on the issue. Version 19's shape, a column
		// add and a watermark clear: only a sync carries these, and an
		// incremental sync re-reads only what Jira reports changed, so a
		// row nobody touches again would never gain one. Until the sync
		// runs they are NULL, which says this issue carries no estimate
		// rather than that it is estimated at nothing.
		Apply: func(db *sql.DB) error {
			for _, col := range []string{
				"original_estimate_s INTEGER",
				"remaining_estimate_s INTEGER",
				"time_spent_s INTEGER",
				"aggregate_time_spent_s INTEGER",
			} {
				if err := store.AddColumnIfMissing(db, "issue", col); err != nil {
					return err
				}
			}
			_, err := db.Exec(`UPDATE sync_state SET last_synced = ''`)
			return err
		},
	}, {
		Version: 25,
		// The other two aggregates. Version 23 took the issue's own three
		// and the family's spent, which left an issue estimated through
		// its sub-tasks showing nothing at all (#142). Same shape as 23:
		// a column add and a watermark clear, since only a sync carries
		// these and an incremental one re-reads only what Jira reports
		// changed.
		Apply: func(db *sql.DB) error {
			for _, col := range []string{
				"aggregate_estimate_s INTEGER",
				"aggregate_remaining_s INTEGER",
			} {
				if err := store.AddColumnIfMissing(db, "issue", col); err != nil {
					return err
				}
			}
			_, err := db.Exec(`UPDATE sync_state SET last_synced = ''`)
			return err
		},
	}, {
		Version: 26,
		// The assignee's email, for the reports' people sections (#287).
		// Version 14's shape: a column add, and a watermark clear so the
		// next sync backfills every cached row, since an incremental sync
		// only re-reads what Jira reports changed.
		Apply: func(db *sql.DB) error {
			if err := store.AddColumnIfMissing(db, "issue", "assignee_email TEXT NOT NULL DEFAULT ''"); err != nil {
				return err
			}
			_, err := db.Exec(`UPDATE sync_state SET last_synced = ''`)
			return err
		},
	}, {
		Version: 27,
		// Jira's link id on issue_link, which removing a link deletes by
		// (#612). Version 26's shape: the sync now stores every issue's
		// links, so clearing the watermark refills them all with ids.
		Apply: func(db *sql.DB) error {
			if err := store.AddColumnIfMissing(db, "issue_link", "link_id TEXT NOT NULL DEFAULT ''"); err != nil {
				return err
			}
			_, err := db.Exec(`UPDATE sync_state SET last_synced = ''`)
			return err
		},
	}, {
		Version: 28,
		// The issue's components and fix versions, as catalog ids (#605).
		// catalogDDL is in Base, so the two tables need nothing here.
		// Version 26's shape otherwise: column adds and a watermark clear.
		Apply: func(db *sql.DB) error {
			for _, col := range []string{
				"components TEXT NOT NULL DEFAULT '[]'",
				"fix_versions TEXT NOT NULL DEFAULT '[]'",
			} {
				if err := store.AddColumnIfMissing(db, "issue", col); err != nil {
					return err
				}
			}
			_, err := db.Exec(`UPDATE sync_state SET last_synced = ''`)
			return err
		},
	}, {
		Version: 29,
		// The linked issue's status on issue_link (#700), so a far end in
		// another project shows one. Version 27's shape: column adds and a
		// watermark clear, so the next sync refills every issue's links.
		Apply: func(db *sql.DB) error {
			for _, col := range []string{
				"to_status TEXT NOT NULL DEFAULT ''",
				"to_status_category TEXT NOT NULL DEFAULT ''",
			} {
				if err := store.AddColumnIfMissing(db, "issue_link", col); err != nil {
					return err
				}
			}
			_, err := db.Exec(`UPDATE sync_state SET last_synced = ''`)
			return err
		},
	}, {
		Version: 30,
		// The project a board was synced for (#699), so removing an extra
		// project from a profile can drop its boards. A column add with
		// nothing to backfill: a board cached before this version has no
		// project, which reads as the profile's own and is never purged
		// with an extra one.
		Apply: func(db *sql.DB) error {
			return store.AddColumnIfMissing(db, "board", "project TEXT NOT NULL DEFAULT ''")
		},
	}},
	Indexes: indexDDL,
}

// convertRitualIssueKeys rewrites version 9's bare key array into version 10's
// objects, so a draft written before per-issue remarks existed keeps its issues
// and their order. Only rows that have not already been converted are touched.
func convertRitualIssueKeys(db *sql.DB) error {
	rows, err := db.Query(`SELECT profile_id, board_id, sprint_id, ritual_type, issue_keys_json
		FROM ritual_document WHERE issues_json = '[]' AND issue_keys_json <> '[]'`)
	if err != nil {
		return fmt.Errorf("read ritual issue keys: %w", err)
	}
	type target struct {
		profileID  string
		boardID    int
		sprintID   int
		ritualType string
		issuesJSON string
	}
	var targets []target
	for rows.Next() {
		var t target
		var keysJSON string
		if err := rows.Scan(&t.profileID, &t.boardID, &t.sprintID, &t.ritualType, &keysJSON); err != nil {
			rows.Close()
			return fmt.Errorf("scan ritual issue keys: %w", err)
		}
		var keys []string
		if err := json.Unmarshal([]byte(keysJSON), &keys); err != nil {
			// A row nobody can parse is left exactly as it is rather than
			// emptied: the draft is the user's unpublished work.
			continue
		}
		converted := make([]struct {
			Key    string `json:"key"`
			Remark string `json:"remark"`
		}, 0, len(keys))
		for _, k := range keys {
			converted = append(converted, struct {
				Key    string `json:"key"`
				Remark string `json:"remark"`
			}{Key: k})
		}
		encoded, err := json.Marshal(converted)
		if err != nil {
			rows.Close()
			return fmt.Errorf("encode ritual issues: %w", err)
		}
		t.issuesJSON = string(encoded)
		targets = append(targets, t)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return fmt.Errorf("iterate ritual issue keys: %w", err)
	}
	rows.Close()

	for _, t := range targets {
		if _, err := db.Exec(`UPDATE ritual_document SET issues_json = ?
			WHERE profile_id = ? AND board_id = ? AND sprint_id = ? AND ritual_type = ?`,
			t.issuesJSON, t.profileID, t.boardID, t.sprintID, t.ritualType); err != nil {
			return fmt.Errorf("write ritual issues for %s: %w", t.ritualType, err)
		}
	}
	return nil
}

const baseDDL = `
CREATE TABLE IF NOT EXISTS issue (
	profile_id        TEXT NOT NULL,
	key               TEXT NOT NULL,
	id                TEXT NOT NULL DEFAULT '',
	project           TEXT NOT NULL DEFAULT '',
	type              TEXT NOT NULL DEFAULT '',
	summary           TEXT NOT NULL DEFAULT '',
	-- Nullable on purpose, alone among these columns: NULL is "no sync has
	-- carried a description for this row", which the detail panel has to
	-- tell apart from an issue that genuinely has none.
	description       TEXT,
	status            TEXT NOT NULL DEFAULT '',
	status_id         TEXT NOT NULL DEFAULT '',
	-- Jira's bucket for the status: new, indeterminate or done. Empty when
	-- no sync has carried one, which is what the chip falls back from.
	status_category   TEXT NOT NULL DEFAULT '',
	assignee          TEXT NOT NULL DEFAULT '',
	assignee_name     TEXT NOT NULL DEFAULT '',
	assignee_email    TEXT NOT NULL DEFAULT '',
	reporter          TEXT NOT NULL DEFAULT '',
	priority          TEXT NOT NULL DEFAULT '',
	labels            TEXT NOT NULL DEFAULT '[]',
	-- Catalog ids, JSON arrays like labels: project_component's and
	-- project_version's.
	components        TEXT NOT NULL DEFAULT '[]',
	fix_versions      TEXT NOT NULL DEFAULT '[]',
	sprint_id        TEXT NOT NULL DEFAULT '',
	sprint_name       TEXT NOT NULL DEFAULT '',
	parent_key        TEXT NOT NULL DEFAULT '',
	story_points      REAL,
	-- Jira's time tracking, in seconds. Nullable for the reason the story
	-- points are: an issue nobody has estimated is not one estimated at no
	-- time. The aggregate is the family's total, which Jira counts apart
	-- from the issue's own, so it gets its own column rather than being
	-- folded into time_spent_s.
	original_estimate_s    INTEGER,
	remaining_estimate_s   INTEGER,
	time_spent_s           INTEGER,
	-- The family's three: the issue and its sub-tasks together, which is
	-- where every figure sits for an issue estimated through its
	-- children. Nullable for the reason the three above are.
	aggregate_estimate_s   INTEGER,
	aggregate_remaining_s  INTEGER,
	aggregate_time_spent_s INTEGER,
	rank              TEXT NOT NULL DEFAULT '',
	created           TEXT NOT NULL DEFAULT '',
	updated           TEXT NOT NULL DEFAULT '',
	synced_at         TEXT NOT NULL DEFAULT '',
	detail_json       TEXT,
	detail_fetched_at TEXT,
	PRIMARY KEY (profile_id, key)
);
CREATE TABLE IF NOT EXISTS dashboard (
	profile_id    TEXT NOT NULL,
	id            TEXT NOT NULL,
	name          TEXT NOT NULL,
	-- The saved Jira filter this dashboard is pinned to, empty for one
	-- built from typed JQL. The JQL is kept beside it rather than resolved
	-- on every read: a dashboard has to say what it counts while Jira is
	-- unreachable, and the filter's own words are the only honest answer.
	filter_id     TEXT NOT NULL DEFAULT '',
	jql           TEXT NOT NULL,
	-- When the figures were taken, empty for a dashboard nobody has
	-- refreshed. A number with no date on it reads as today's.
	refreshed_at  TEXT NOT NULL DEFAULT '',
	snapshot_json TEXT NOT NULL DEFAULT '{}',
	PRIMARY KEY (profile_id, id)
);

CREATE TABLE IF NOT EXISTS issue_link (
	profile_id TEXT NOT NULL,
	from_key   TEXT NOT NULL,
	to_key     TEXT NOT NULL,
	link_type  TEXT NOT NULL,
	direction  TEXT NOT NULL,
	to_summary TEXT NOT NULL DEFAULT '',
	to_type    TEXT NOT NULL DEFAULT '',
	-- Jira's id for the link, which a removal deletes by (#612).
	link_id    TEXT NOT NULL DEFAULT '',
	-- The far end's status as the link carries it, for an issue TAM does not
	-- cache (#700).
	to_status          TEXT NOT NULL DEFAULT '',
	to_status_category TEXT NOT NULL DEFAULT '',
	PRIMARY KEY (profile_id, from_key, to_key, link_type, direction)
);
CREATE TABLE IF NOT EXISTS sync_state (
	profile_id  TEXT PRIMARY KEY,
	last_synced TEXT NOT NULL DEFAULT '',
	last_full   TEXT NOT NULL DEFAULT '',
	last_error  TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS profile_setting (
	profile_id TEXT NOT NULL,
	key        TEXT NOT NULL,
	value      TEXT NOT NULL DEFAULT '',
	PRIMARY KEY (profile_id, key)
);
-- The people who can be assigned an issue on this profile's instance, so the
-- assignee picker answers a keystroke from disk instead of a round trip, and
-- still answers at all when Jira cannot be reached. name is the username the
-- write path sends; display_name is what the user reads.
CREATE TABLE IF NOT EXISTS jira_user (
	profile_id   TEXT NOT NULL,
	name         TEXT NOT NULL,
	display_name TEXT NOT NULL DEFAULT '',
	cached_at    TEXT NOT NULL DEFAULT '',
	PRIMARY KEY (profile_id, name)
);
CREATE TABLE IF NOT EXISTS board (
	profile_id TEXT NOT NULL,
	id         INTEGER NOT NULL,
	name       TEXT NOT NULL DEFAULT '',
	type       TEXT NOT NULL DEFAULT '',
	synced_at  TEXT NOT NULL DEFAULT '',
	draft      INTEGER NOT NULL DEFAULT 0,
	project    TEXT NOT NULL DEFAULT '',
	PRIMARY KEY (profile_id, id)
);
CREATE TABLE IF NOT EXISTS board_column (
	profile_id TEXT NOT NULL,
	board_id   INTEGER NOT NULL,
	position   INTEGER NOT NULL,
	name       TEXT NOT NULL DEFAULT '',
	status_ids TEXT NOT NULL DEFAULT '[]',
	-- The column's WIP limits, nullable because a column with no limit is
	-- the ordinary case and zero is a limit a board can really set. A NOT
	-- NULL DEFAULT 0 here would report every column of every board as over
	-- a limit of nothing.
	wip_min    INTEGER,
	wip_max    INTEGER,
	-- What the board counts a limit in, Jira's columnConfig.constraintType.
	-- Empty for a board synced before TAM read it.
	constraint_type TEXT NOT NULL DEFAULT '',
	PRIMARY KEY (profile_id, board_id, position)
);
CREATE TABLE IF NOT EXISTS board_issue (
	profile_id TEXT NOT NULL,
	board_id   INTEGER NOT NULL,
	sprint_id  TEXT NOT NULL DEFAULT '',
	key        TEXT NOT NULL,
	position   INTEGER NOT NULL,
	PRIMARY KEY (profile_id, board_id, sprint_id, key)
);`

// sprintDDL is its own statement because the version 6 migration recreates
// the table with it, and a second copy of the columns is how the two would
// drift apart. The key carries board_id: one Jira sprint belongs to every
// board whose filter reaches it, and each board caches its own copy.
const sprintDDL = `
CREATE TABLE IF NOT EXISTS sprint (
	profile_id    TEXT NOT NULL,
	id            INTEGER NOT NULL,
	board_id      INTEGER NOT NULL,
	name          TEXT NOT NULL DEFAULT '',
	state         TEXT NOT NULL DEFAULT '',
	start_date    TEXT NOT NULL DEFAULT '',
	end_date      TEXT NOT NULL DEFAULT '',
	goal          TEXT NOT NULL DEFAULT '',
	complete_date TEXT NOT NULL DEFAULT '',
	draft         INTEGER NOT NULL DEFAULT 0,
	membership_synced INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (profile_id, board_id, id)
);`

// sprintReportDDL is a sprint's reconstructed report, one row per board's
// copy of a sprint for the same reason sprintDDL's key carries board_id:
// Jira hands one sprint to every board whose filter reaches it, and a
// report's own done rule comes from its board's last column, so a key
// without the board would let one board's report answer for another's.
// algo_version is compared against internal/reports.AlgoVersion on read,
// so a row a lower version wrote is rebuilt rather than served.
const sprintReportDDL = `
CREATE TABLE IF NOT EXISTS sprint_report (
	profile_id   TEXT NOT NULL,
	board_id     INTEGER NOT NULL,
	sprint_id    INTEGER NOT NULL,
	unit         TEXT NOT NULL DEFAULT '',
	algo_version INTEGER NOT NULL DEFAULT 0,
	built_at     TEXT NOT NULL DEFAULT '',
	series_json  TEXT NOT NULL DEFAULT '',
	PRIMARY KEY (profile_id, board_id, sprint_id)
);`

// ritualDocumentDDL holds one locally editable document for each ritual in
// one board's copy of a sprint. The four-part key keeps profiles, boards,
// sprints, and ritual types from overwriting one another. Publish metadata
// stays with the draft so an explicit publish can update its existing page.
const ritualDocumentDDL = `
CREATE TABLE IF NOT EXISTS ritual_document (
	profile_id        TEXT NOT NULL,
	board_id          INTEGER NOT NULL,
	sprint_id         INTEGER NOT NULL,
	ritual_type       TEXT NOT NULL,
	title             TEXT NOT NULL DEFAULT '',
	remark            TEXT NOT NULL DEFAULT '',
	body              TEXT NOT NULL DEFAULT '',
	issue_keys_json   TEXT NOT NULL DEFAULT '[]',
	issues_json       TEXT NOT NULL DEFAULT '[]',
	confluence_page_id TEXT NOT NULL DEFAULT '',
	confluence_version INTEGER NOT NULL DEFAULT 0,
	base_body         TEXT NOT NULL DEFAULT '',
	conflict_body     TEXT NOT NULL DEFAULT '',
	conflict_version  INTEGER NOT NULL DEFAULT 0,
	status            TEXT NOT NULL DEFAULT '',
	updated_at        TEXT NOT NULL DEFAULT '',
	published_at      TEXT NOT NULL DEFAULT '',
	PRIMARY KEY (profile_id, board_id, sprint_id, ritual_type)
);`

// editScreenDDL holds what Jira says an issue of one project and issue type
// may be edited with, by TAM's own field names, so the panel draws the right
// controls with no network and a Commit is not the first thing to find out.
// The key is the project and the issue type because that is what Jira
// decides an edit screen by: every issue sharing the two shares the screen.
// fields_json is TAM's names, not Jira's ids, since a re-read resolves the
// ids again anyway and the surfaces reading this all speak TAM's names.
const editScreenDDL = `
CREATE TABLE IF NOT EXISTS edit_screen (
	profile_id  TEXT NOT NULL,
	project     TEXT NOT NULL,
	issue_type  TEXT NOT NULL,
	fields_json TEXT NOT NULL DEFAULT '[]',
	cached_at   TEXT NOT NULL DEFAULT '',
	PRIMARY KEY (profile_id, project, issue_type)
);`

// columnLimitDDL is a maximum the user set in TAM for a board column, and it
// is its own table rather than a column on board_column for two reasons. A
// boards pass deletes and reinserts a board's columns, so a limit living
// there would be thrown away by the next sync; and board_column is keyed on
// the column's position, which is only where the column sat at that sync, so
// a limit keyed the same way would move to whichever column the next reorder
// in Jira put there. The column's name is the one handle that survives both.
// The cost is that renaming a column in Jira loses its limit, which reads as
// a column with none rather than as somebody else's number.
//
// wip_max is NOT NULL because the row is the limit: clearing one deletes the
// row, and a stored zero is a real limit on a column that may hold nothing.
// There is no minimum here. Jira's pair is Jira's, and a floor a team sets
// for itself is a different feature from the ceiling this one is.
const columnLimitDDL = `
CREATE TABLE IF NOT EXISTS board_column_limit (
	profile_id  TEXT NOT NULL,
	board_id    INTEGER NOT NULL,
	column_name TEXT NOT NULL,
	wip_max     INTEGER NOT NULL,
	PRIMARY KEY (profile_id, board_id, column_name)
);`

// doneTickDDL is which items of the done agreement a reader has ticked for
// one issue. The row is the tick: unticking deletes it, and there is no
// column to hold a false, because an item nobody has ticked and an item
// nobody has looked at are the same fact about the work.
//
// These ticks are local. They are not journalled and they are not pushed on
// Commit, which makes them the one write in TAM that works this way. Jira has
// nowhere to put them: they are not a field, a worklog or a comment, but
// TAM's own bookkeeping about a piece of work, and inventing a place for them
// in Jira would mean writing something a team's other tools would read as
// data Jira owns. Nothing here reaches the journal, so nothing here can reach
// Jira, and a purge of the profile is what ends them.
//
// item_text is the wording the tick was made against, and it is the key
// because a Confluence task list gives nothing else that survives an edit:
// its ac:task-id is Confluence's own, absent until the page is published.
// Storing the wording is also what makes a tick a record rather than a
// checklist entry. These ticks are shown at a sprint review through the report
// #117 publishes, and a tick that followed the document's current wording
// would be evidence that changed underneath the review. So rewording an item
// leaves the old tick here saying exactly what was ticked, the panel shows it
// as made against different words, and nothing rewrites or drops a row because
// the agreement moved on.
const doneTickDDL = `
CREATE TABLE IF NOT EXISTS done_agreement_tick (
	profile_id TEXT NOT NULL,
	board_id   INTEGER NOT NULL,
	issue_key  TEXT NOT NULL,
	item_text  TEXT NOT NULL,
	PRIMARY KEY (profile_id, board_id, issue_key, item_text)
);`

const indexDDL = `
CREATE INDEX IF NOT EXISTS issue_profile_type   ON issue (profile_id, type);
CREATE INDEX IF NOT EXISTS issue_profile_sprint ON issue (profile_id, sprint_id);
CREATE INDEX IF NOT EXISTS jira_user_profile_display ON jira_user (profile_id, display_name);
CREATE INDEX IF NOT EXISTS board_issue_lookup    ON board_issue (profile_id, board_id, sprint_id);
CREATE INDEX IF NOT EXISTS ritual_document_profile ON ritual_document (profile_id);`

// Open opens (or creates) TAM's database at path.
func Open(path string) (*store.DB, error) { return store.Open(path, Schema) }

// DefaultDir is <user config dir>/task-activity-manager, created if missing.
// The log file lives there too.
func DefaultDir() (string, error) {
	dir, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	appDir := filepath.Join(dir, "task-activity-manager")
	if err := os.MkdirAll(appDir, 0o755); err != nil {
		return "", err
	}
	return appDir, nil
}

// DefaultPath is DefaultDir joined with tam.db.
func DefaultPath() (string, error) {
	dir, err := DefaultDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "tam.db"), nil
}
