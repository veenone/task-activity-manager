package testrepo

// Status roll-ups for a parameterized run (#301), by backend.RollUpStatus.

import (
	"database/sql"
	"fmt"

	"agile-suite/xtm/internal/backend"
)

// rollUpIteration sets an iteration's result from its steps after one of them
// changed, and journals it like a pick. Xray takes an iteration result and not a
// step one, so this is how a step result reaches Xray at all.
func rollUpIteration(tx *sql.Tx, profileID, execKey, testKey, iterationID string) error {
	rows, err := tx.Query(
		`SELECT status FROM test_run_iteration_step
		 WHERE profile_id = ? AND exec_key = ? AND test_key = ? AND iteration_id = ?`,
		profileID, execKey, testKey, iterationID,
	)
	if err != nil {
		return fmt.Errorf("read the steps of iteration %s: %w", iterationID, err)
	}
	var statuses []string
	for rows.Next() {
		var s string
		if err := rows.Scan(&s); err != nil {
			rows.Close()
			return fmt.Errorf("scan a step of iteration %s: %w", iterationID, err)
		}
		statuses = append(statuses, s)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return err
	}

	var current string
	if err := tx.QueryRow(
		`SELECT status FROM test_run_iteration
		 WHERE profile_id = ? AND exec_key = ? AND test_key = ? AND iteration_id = ?`,
		profileID, execKey, testKey, iterationID,
	).Scan(&current); err != nil {
		return fmt.Errorf("read iteration %s status: %w", iterationID, err)
	}
	next := backend.RollUpStatus(statuses)
	if next == current {
		return nil
	}
	if _, err := tx.Exec(
		`UPDATE test_run_iteration SET status = ?
		 WHERE profile_id = ? AND exec_key = ? AND test_key = ? AND iteration_id = ?`,
		next, profileID, execKey, testKey, iterationID,
	); err != nil {
		return fmt.Errorf("update iteration %s status: %w", iterationID, err)
	}
	key := iterationEntityKey(execKey, testKey, iterationID)
	if err := upsertPendingChange(tx, profileID, entityTestRunIteration, key, "status", current, next, ""); err != nil {
		return err
	}
	return writeAudit(tx, profileID, entityTestRunIteration, key, "rollup-status-local", "status", current, next, "")
}

// pendingRunStatus is what the uncommitted iteration results roll up to, or ""
// when nothing is uncommitted or the roll-up matches what Xray last reported.
func pendingRunStatus(run backend.ParameterizedRun) string {
	statuses := make([]string, len(run.Iterations))
	uncommitted := false
	for i, it := range run.Iterations {
		statuses[i] = it.Status
		uncommitted = uncommitted || it.Uncommitted
	}
	if !uncommitted {
		return ""
	}
	if next := backend.RollUpStatus(statuses); next != run.Status {
		return next
	}
	return ""
}
