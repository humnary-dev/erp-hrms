package workforce

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

// RetentionPeriod is §8's "terminated records retained 7 years then purged per statutory
// requirement" — the same clock governs disciplinary legal hold (§8 item 14: "retained per the
// same statutory schedule as PII, even after employee termination"). Leap years aren't load-bearing
// at a 7-year grain, so a flat day count is precise enough here.
const RetentionPeriod = 7 * 365 * 24 * time.Hour

// PurgeResult reports what RunRetentionPurge did for one tenant, for hack/retention-purge to log.
type PurgeResult struct {
	TenantID           string
	EmployeesPurged    int
	DisciplinaryPurged int
}

// RunRetentionPurge implements §8 items 9 and 14: for every active tenant, finds employees
// terminated more than RetentionPeriod ago whose PII hasn't already been purged
// (employees.pii_purged_at IS NULL — set by this function and by the ad-hoc DPDP
// `DELETE /employees/:id/pii` endpoint, whichever runs first), runs the exact same pseudonymization
// Erase() performs for a manual right-to-erasure request, then pseudonymizes that employee's
// disciplinary records on the identical trigger — never before it, keeping disciplinary legal hold
// on the same statutory schedule as the PII it was withheld from (item 14), and never indefinitely
// after it either (item 9's "then purged"). Active (non-terminated) employees are never touched,
// regardless of age — item 9's "active records kept indefinitely".
//
// Intended to run on a schedule (a k8s CronJob or equivalent) via hack/retention-purge, not inside
// the request-serving process — this is a maintenance sweep, not something any HTTP endpoint calls.
func RunRetentionPurge(ctx context.Context) ([]PurgeResult, error) {
	tenantRows, err := g.DB().Model("tenants").Ctx(ctx).Where("is_active", true).Fields("id").All()
	if err != nil {
		return nil, fmt.Errorf("retention purge: list tenants: %w", err)
	}

	results := make([]PurgeResult, 0, len(tenantRows))
	for _, row := range tenantRows {
		tenantID := row["id"].String()
		result := PurgeResult{TenantID: tenantID}

		err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
			cutoff := time.Now().Add(-RetentionPeriod).Format("2006-01-02")

			rows, err := dbkit.Model(ctx, "employees").
				Fields("employees.id").
				InnerJoin("tbl_termination", "tbl_termination.employee_id = employees.id").
				Where("employees.employee_status", "TERMINATED").
				Where("employees.pii_purged_at IS NULL").
				Where("tbl_termination.termination_date < ?", cutoff).
				All()
			if err != nil {
				return fmt.Errorf("find employees due for purge: %w", err)
			}

			for _, r := range rows {
				employeeID := r["id"].String()
				if err := Erase(ctx, employeeID, "statutory retention period expired (7 years post-termination)"); err != nil {
					return fmt.Errorf("erase employee %s: %w", employeeID, err)
				}
				if err := audit.LogRecordAction(ctx, employeeID, consts.AuditActionRetentionPurge,
					"automated statutory retention purge"); err != nil {
					return err
				}
				result.EmployeesPurged++

				n, err := purgeDisciplinaryRecords(ctx, employeeID)
				if err != nil {
					return fmt.Errorf("purge disciplinary records for %s: %w", employeeID, err)
				}
				result.DisciplinaryPurged += n
			}
			return nil
		})
		if err != nil {
			return results, err
		}
		results = append(results, result)
	}
	return results, nil
}

// purgeDisciplinaryRecords pseudonymizes the free-text fields of every not-yet-purged disciplinary
// record tied to an employee whose PII was just purged — §8 item 14's "same statutory schedule"
// applied literally: this only ever runs from inside RunRetentionPurge, immediately after Erase(),
// so disciplinary content for a given employee is never redacted before their PII is, and never
// stays un-redacted after it either. Scan documents' file_hash/file_url (and the underlying
// object-store blob) are deliberately left alone — deleting the stored file is a separate
// operational step outside this function's scope; only the label/summary text readable through
// this API is pseudonymized.
func purgeDisciplinaryRecords(ctx context.Context, employeeID string) (int, error) {
	rows, err := dbkit.Model(ctx, "employee_disciplinary_records").
		Fields("id").
		Where("employee_id", employeeID).
		Where("violation_summary != ?", pseudonymizedPlaceholder).
		All()
	if err != nil {
		return 0, fmt.Errorf("load disciplinary records: %w", err)
	}
	for _, row := range rows {
		recordID := row["id"].String()
		if _, err := dbkit.Model(ctx, "employee_disciplinary_records").Where("id", recordID).Data(g.Map{
			"violation_summary": pseudonymizedPlaceholder,
			"description":       pseudonymizedPlaceholder,
			"resolution_notes":  pseudonymizedPlaceholder,
		}).Update(); err != nil {
			return 0, fmt.Errorf("pseudonymize disciplinary record %s: %w", recordID, err)
		}
		if _, err := dbkit.Model(ctx, "employee_documents").
			Where("disciplinary_record_id", recordID).
			Data(g.Map{"doc_label": pseudonymizedPlaceholder}).
			Update(); err != nil {
			return 0, fmt.Errorf("pseudonymize disciplinary scan labels for %s: %w", recordID, err)
		}
	}
	return len(rows), nil
}
