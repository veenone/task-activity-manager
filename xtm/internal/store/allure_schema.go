package store

// allureImportSchema records the Tests that came from an allure-code file
// (#787): the pytest test each one is, the file layout it was read from, and a
// snapshot (JSON) of the Test as the file described it. The snapshot is what an
// export compares with, to tell an edit made in XTM from one in the script.
const allureImportSchema = `
CREATE TABLE IF NOT EXISTS allure_import (
	profile_id  TEXT NOT NULL,
	test_key    TEXT NOT NULL,
	node_id     TEXT NOT NULL DEFAULT '',
	layout      TEXT NOT NULL,
	snapshot    TEXT NOT NULL,
	imported_at TEXT NOT NULL,
	PRIMARY KEY (profile_id, test_key)
);
`
