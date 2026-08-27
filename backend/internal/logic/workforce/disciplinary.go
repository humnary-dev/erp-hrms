package workforce

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/notify"
	"github.com/factoryhrms/hrms-backend/internal/outbox"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// recordTypeCode is the <TYPE_CODE> segment of reference_no (§5.7, e.g. "SP/2026/ASM3/0044").
var recordTypeCode = map[string]string{
	"VERBAL_WARNING":     "VW",
	"WRITTEN_WARNING":    "WW",
	"SHOW_CAUSE_NOTICE":  "SCN",
	"SUSPENSION":         "SUS",
	"TERMINATION_NOTICE": "TN",
}

// recordTypeSeverity orders record_type per its own CHECK constraint's declared order (000008),
// so "WRITTEN_WARNING-or-higher" (§5.7's escalation rule and close-requires-scan rule) is just
// severity >= writtenWarningOrHigherSeverity.
var recordTypeSeverity = map[string]int{
	"VERBAL_WARNING":     0,
	"WRITTEN_WARNING":    1,
	"SHOW_CAUSE_NOTICE":  2,
	"SUSPENSION":         3,
	"TERMINATION_NOTICE": 4,
}

const writtenWarningOrHigherSeverity = 1

// EscalationThresholdCount and EscalationLookbackMonths implement §5.7: 3+ OPEN/UNDER_INVESTIGATION
// WRITTEN_WARNING-or-higher records within a rolling window auto-flags for HR_ADMIN review.
// Implemented as an on-write check (evaluated every CreateDisciplinaryRecord call) rather than a
// background job — simpler, and it can't miss a transition the way a periodic job could between
// runs.
const (
	EscalationThresholdCount = 3
	EscalationLookbackMonths = 12
)

func generateReferenceNo(ctx context.Context, recordType, departmentID string, incidentDate time.Time) (string, error) {
	typeCode, ok := recordTypeCode[recordType]
	if !ok {
		return "", fmt.Errorf("disciplinary: unknown record_type %s", recordType)
	}

	deptCode, err := dbkit.Model(ctx, "departments").Where("id", departmentID).Value("code")
	if err != nil {
		return "", fmt.Errorf("disciplinary: look up department code: %w", err)
	}
	if deptCode.IsEmpty() {
		return "", fmt.Errorf("disciplinary: no departments row for id %s", departmentID)
	}

	year := incidentDate.Year()
	tenantID := reqctx.TenantID(ctx)

	record, err := dbkit.Model(ctx, "disciplinary_reference_counters").
		Where("tenant_id", tenantID).
		Where("department_id", departmentID).
		Where("year", year).
		LockUpdate().
		One()
	if err != nil {
		return "", fmt.Errorf("disciplinary: lock reference counter: %w", err)
	}

	var seq int
	if record.IsEmpty() {
		seq = 1
		if _, err := dbkit.Model(ctx, "disciplinary_reference_counters").Data(g.Map{
			"tenant_id": tenantID, "department_id": departmentID, "year": year, "last_seq_no": seq,
		}).Insert(); err != nil {
			return "", fmt.Errorf("disciplinary: init reference counter: %w", err)
		}
	} else {
		seq = record["last_seq_no"].Int() + 1
		if _, err := dbkit.Model(ctx, "disciplinary_reference_counters").
			Where("id", record["id"].String()).
			Data(g.Map{"last_seq_no": seq}).
			Update(); err != nil {
			return "", fmt.Errorf("disciplinary: update reference counter: %w", err)
		}
	}

	return fmt.Sprintf("%s/%d/%s/%04d", typeCode, year, deptCode.String(), seq), nil
}

func writtenWarningOrHigherTypes() []string {
	var out []string
	for t, sev := range recordTypeSeverity {
		if sev >= writtenWarningOrHigherSeverity {
			out = append(out, t)
		}
	}
	return out
}

func checkEscalation(ctx context.Context, employeeID string) (bool, error) {
	since := time.Now().AddDate(0, -EscalationLookbackMonths, 0)
	count, err := dbkit.Model(ctx, "employee_disciplinary_records").
		Where("employee_id", employeeID).
		WhereIn("status", []string{"OPEN", "UNDER_INVESTIGATION"}).
		WhereIn("record_type", writtenWarningOrHigherTypes()).
		Where("incident_date >= ?", since).
		Count()
	if err != nil {
		return false, fmt.Errorf("disciplinary: count escalation candidates: %w", err)
	}
	return count >= EscalationThresholdCount, nil
}

type DisciplinaryRecordInput struct {
	EmployeeID       string
	DepartmentID     string
	RecordType       string
	Severity         string
	IncidentDate     time.Time
	ViolationSummary string
	Description      string
	IssuedBy         string
}

type DisciplinaryRecordResult struct {
	RecordID          string
	ReferenceNo       string
	EscalationFlagged bool
}

// CreateDisciplinaryRecord implements §5.7's create-time rules: a race-safe generated reference_no,
// SUSPENSION forcing employee_status=SUSPENDED in the same transaction, and the escalation check.
// TERMINATION_NOTICE deliberately does *not* change employee_status here — per §5.7 it "does not
// itself terminate," it's just a record; an actual termination is a separate Terminate call.
func CreateDisciplinaryRecord(ctx context.Context, in DisciplinaryRecordInput) (DisciplinaryRecordResult, error) {
	if err := EnsureNotTerminated(ctx, in.EmployeeID); err != nil {
		return DisciplinaryRecordResult{}, err
	}

	refNo, err := generateReferenceNo(ctx, in.RecordType, in.DepartmentID, in.IncidentDate)
	if err != nil {
		return DisciplinaryRecordResult{}, err
	}

	id := uuid.NewString()
	if _, err := dbkit.Model(ctx, "employee_disciplinary_records").Data(g.Map{
		"id":                id,
		"employee_id":       in.EmployeeID,
		"record_type":       in.RecordType,
		"severity":          in.Severity,
		"reference_no":      refNo,
		"incident_date":     in.IncidentDate,
		"violation_summary": in.ViolationSummary,
		"description":       nullableString(in.Description),
		"issued_by":         in.IssuedBy,
		"tenant_id":         reqctx.TenantID(ctx),
	}).Insert(); err != nil {
		return DisciplinaryRecordResult{}, fmt.Errorf("disciplinary: insert record: %w", err)
	}

	if in.RecordType == "SUSPENSION" {
		if _, err := dbkit.Model(ctx, "employees").
			Where("id", in.EmployeeID).
			Data(g.Map{"employee_status": "SUSPENDED", "updated_by": reqctx.UserID(ctx)}).
			Update(); err != nil {
			return DisciplinaryRecordResult{}, fmt.Errorf("disciplinary: set employee SUSPENDED: %w", err)
		}
	}

	escalated, err := checkEscalation(ctx, in.EmployeeID)
	if err != nil {
		return DisciplinaryRecordResult{}, err
	}

	reason := "reference_no=" + refNo
	if escalated {
		reason += "; ESCALATION_FLAGGED_FOR_HR_ADMIN_REVIEW"
	}
	if err := audit.LogRecordAction(ctx, in.EmployeeID, consts.AuditActionDisciplinaryRecordCreate, reason); err != nil {
		return DisciplinaryRecordResult{}, err
	}

	if err := outbox.Publish(ctx, consts.EventDisciplinaryRecordCreated, in.EmployeeID, g.Map{
		"employee_id":   in.EmployeeID,
		"record_id":     id,
		"reference_no":  refNo,
		"record_type":   in.RecordType,
		"severity":      in.Severity,
		"incident_date": in.IncidentDate.Format("2006-01-02"),
	}); err != nil {
		return DisciplinaryRecordResult{}, err
	}

	if err := notify.Dispatch(ctx, consts.EventDisciplinaryRecordCreated, "New disciplinary record",
		fmt.Sprintf("%s (%s) — ref %s", in.RecordType, in.Severity, refNo), in.EmployeeID); err != nil {
		return DisciplinaryRecordResult{}, err
	}

	return DisciplinaryRecordResult{RecordID: id, ReferenceNo: refNo, EscalationFlagged: escalated}, nil
}

// UpdateDisciplinaryStatus implements §5.7's close-requires-scan rule: closing a
// WRITTEN_WARNING-or-higher record requires a linked DISCIPLINARY_SCAN document to already exist.
// Publishes DISCIPLINARY_RECORD_RESOLVED only on a transition to CLOSED.
func UpdateDisciplinaryStatus(ctx context.Context, recordID, newStatus, resolutionNotes, resolvedBy string) error {
	record, err := dbkit.Model(ctx, "employee_disciplinary_records").Where("id", recordID).One()
	if err != nil {
		return fmt.Errorf("disciplinary: load record: %w", err)
	}
	if record.IsEmpty() {
		return fmt.Errorf("disciplinary: record %s not found", recordID)
	}
	recordType := record["record_type"].String()
	employeeID := record["employee_id"].String()

	if newStatus == "CLOSED" && recordTypeSeverity[recordType] >= writtenWarningOrHigherSeverity {
		scanCount, err := dbkit.Model(ctx, "employee_documents").
			Where("disciplinary_record_id", recordID).
			Where("doc_type", "DISCIPLINARY_SCAN").
			Count()
		if err != nil {
			return fmt.Errorf("disciplinary: check for linked scan: %w", err)
		}
		if scanCount == 0 {
			return fmt.Errorf("disciplinary: closing a %s record requires a linked DISCIPLINARY_SCAN document first", recordType)
		}
	}

	resolvedAt := time.Now()
	update := g.Map{"status": newStatus}
	if resolutionNotes != "" {
		update["resolution_notes"] = resolutionNotes
	}
	// Fix: ignore client-supplied resolvedBy and use acting user
	update["resolved_by"] = reqctx.UserID(ctx)
	update["resolved_at"] = resolvedAt
	if _, err := dbkit.Model(ctx, "employee_disciplinary_records").Where("id", recordID).Data(update).Update(); err != nil {
		return fmt.Errorf("disciplinary: update status: %w", err)
	}

	if err := audit.LogRecordAction(ctx, employeeID, consts.AuditActionDisciplinaryRecordUpdate, "status -> "+newStatus); err != nil {
		return err
	}

	if newStatus == "CLOSED" {
		if err := outbox.Publish(ctx, consts.EventDisciplinaryRecordResolved, employeeID, g.Map{
			"employee_id": employeeID,
			"record_id":   recordID,
			"status":      newStatus,
			"resolved_at": resolvedAt.Format(time.RFC3339),
		}); err != nil {
			return err
		}
		return notify.Dispatch(ctx, consts.EventDisciplinaryRecordResolved, "Disciplinary record closed",
			recordType+" record closed", employeeID)
	}
	return nil
}

func ApproveDisciplinaryRecord(ctx context.Context, recordID string) error {
	record, err := dbkit.Model(ctx, "employee_disciplinary_records").Where("id", recordID).One()
	if err != nil {
		return fmt.Errorf("disciplinary: load record: %w", err)
	}
	if record.IsEmpty() {
		return fmt.Errorf("disciplinary: record %s not found", recordID)
	}
	employeeID := record["employee_id"].String()

	if _, err := dbkit.Model(ctx, "employee_disciplinary_records").Where("id", recordID).Data(g.Map{
		"approved_by": reqctx.UserID(ctx),
		"approved_at": time.Now(),
	}).Update(); err != nil {
		return fmt.Errorf("disciplinary: approve record: %w", err)
	}

	if err := audit.LogRecordAction(ctx, employeeID, consts.AuditActionDisciplinaryRecordUpdate, "record approved"); err != nil {
		return err
	}
	return nil
}

// LogDisciplinaryScanUpload audits a scan upload against a disciplinary record. The upload itself
// (streaming to object storage via utility/storage and inserting the employee_documents row with
// disciplinary_record_id set) is Phase 4's concern; this is the audit-trail half §5.7 requires
// ("every create/status-change/scan-upload writes the corresponding employee_audit_log.action").
func LogDisciplinaryScanUpload(ctx context.Context, employeeID, recordID string) error {
	return audit.LogRecordAction(ctx, employeeID, consts.AuditActionDisciplinaryScanUpload, "record_id="+recordID)
}
