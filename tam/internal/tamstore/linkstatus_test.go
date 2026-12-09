package tamstore_test

import (
	"path/filepath"
	"testing"

	"agile-suite/core/store"
	"agile-suite/tam/internal/tamstore"
)

// Version 29 gives issue_link the far end's status and status category, so
// the Dependencies view shows one for an issue TAM does not cache (#700), and
// clears the watermark so the next sync fills them in.
func TestVersionTwentyNineAddsTheLinkedStatusAndClearsEveryWatermark(t *testing.T) {
	path := filepath.Join(t.TempDir(), "tam.db")
	db, err := tamstore.Open(path)
	if err != nil {
		t.Fatalf("open: %v", err)
	}
	for _, stmt := range []string{
		`ALTER TABLE issue_link DROP COLUMN to_status`,
		`ALTER TABLE issue_link DROP COLUMN to_status_category`,
		`INSERT INTO issue_link (profile_id, from_key, to_key, link_type, direction) VALUES ('p1', 'PLAT-1', 'OPS-9', 'Blocks', 'inward')`,
		`INSERT INTO sync_state (profile_id, last_synced, last_full, last_error) VALUES ('p1', '2026-11-05T10:42:00Z', '2026-11-01T09:00:00Z', '')`,
		`UPDATE meta SET value = '28' WHERE key = 'schema_version'`,
	} {
		if _, err := db.DB().Exec(stmt); err != nil {
			t.Fatalf("%s: %v", stmt, err)
		}
	}
	_ = db.Close()

	db, err = tamstore.Open(path)
	if err != nil {
		t.Fatalf("reopen: %v", err)
	}
	defer db.Close()
	var status, category string
	if err := db.DB().QueryRow(`SELECT to_status, to_status_category FROM issue_link WHERE profile_id = 'p1' AND from_key = 'PLAT-1'`).Scan(&status, &category); err != nil {
		t.Fatalf("read the kept link: %v", err)
	}
	if status != "" || category != "" {
		t.Errorf("status = %q, %q; want empty until a sync carries one", status, category)
	}
	var lastSynced string
	if err := db.DB().QueryRow(`SELECT last_synced FROM sync_state WHERE profile_id = 'p1'`).Scan(&lastSynced); err != nil {
		t.Fatalf("read sync_state: %v", err)
	}
	if lastSynced != "" {
		t.Errorf("last_synced = %q, want it cleared", lastSynced)
	}
	if v, _ := store.ReadSchemaVersion(db.DB()); v != tamstore.Schema.Version {
		t.Errorf("schema version = %d, want %d", v, tamstore.Schema.Version)
	}
}
