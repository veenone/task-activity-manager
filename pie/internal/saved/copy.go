package saved

// CopyProfile gives a profile started as a copy (#698) what the analyst set
// up on the source: the custom field names and the saved queries with their
// Keep offline choice. A query's stored run is not copied; it came from the
// source's Jira and the copy may point at another.
func (s *Store) CopyProfile(fromID, toID string) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	for _, q := range []string{
		`INSERT INTO profile_field (profile_id, role, name) SELECT ?, role, name FROM profile_field WHERE profile_id = ?`,
		`INSERT INTO profile_setting (profile_id, product_field) SELECT ?, product_field FROM profile_setting WHERE profile_id = ?`,
	} {
		if _, err := tx.Exec(q, toID, fromID); err != nil {
			return err
		}
	}
	queries, err := s.List(fromID)
	if err != nil {
		return err
	}
	for _, q := range queries {
		r, err := tx.Exec(`INSERT INTO saved_query (profile_id, name, jql) VALUES (?, ?, ?)`, toID, q.Name, q.JQL)
		if err != nil {
			return err
		}
		if !q.KeepOffline {
			continue
		}
		id, err := r.LastInsertId()
		if err != nil {
			return err
		}
		if _, err := tx.Exec(`INSERT INTO saved_query_offline (profile_id, query_id) VALUES (?, ?)`, toID, id); err != nil {
			return err
		}
	}
	return tx.Commit()
}
