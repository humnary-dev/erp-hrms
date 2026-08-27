package workforce

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/notify"
	"github.com/factoryhrms/hrms-backend/internal/outbox"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// MinTerminationReasonLength is §5.4's floor on termination_reason.
const MinTerminationReasonLength = 10

const (
	TerminationTypeResigned    = "RESIGNED"
	TerminationTypeTerminated  = "TERMINATED"
	TerminationTypeAbandonment = "ABANDONMENT"
	TerminationTypeRedundant   = "REDUNDANT"
)

type TerminationInput struct {
	EmployeeID        string
	NoticeDate        *time.Time
	TerminationDate   time.Time
	TerminationType   string
	TerminationReason string
}

// Terminate is §5.4's single transaction: flip employee_status, insert tbl_termination, audit it,
// and publish EMPLOYEE_TERMINATED — one event whose payload payroll (final settlement) and roster
// (removal) consumers both key off differently, per §7's note that this is one event with two
// distinct downstream semantics, not two events.
func Terminate(ctx context.Context, in TerminationInput) error {
	if len(in.TerminationReason) < MinTerminationReasonLength {
		return fmt.Errorf("termination: reason must be at least %d characters", MinTerminationReasonLength)
	}

	if _, err := dbkit.Model(ctx, "employees").
		Where("id", in.EmployeeID).
		Data(g.Map{"employee_status": "TERMINATED", "updated_by": reqctx.UserID(ctx)}).
		Update(); err != nil {
		return fmt.Errorf("termination: update employees.employee_status: %w", err)
	}

	data := g.Map{
		"employee_id":        in.EmployeeID,
		"termination_date":   in.TerminationDate,
		"termination_type":   in.TerminationType,
		"termination_reason": in.TerminationReason,
		"created_by":         reqctx.UserID(ctx),
		"tenant_id":          reqctx.TenantID(ctx),
	}
	if in.NoticeDate != nil {
		data["notice_date"] = *in.NoticeDate
	}
	if _, err := dbkit.Model(ctx, "tbl_termination").Data(data).Insert(); err != nil {
		return fmt.Errorf("termination: insert tbl_termination: %w", err)
	}

	if err := audit.LogRecordAction(ctx, in.EmployeeID, consts.AuditActionTerminate, in.TerminationReason); err != nil {
		return err
	}

	empCode, err := dbkit.Model(ctx, "employees").Where("id", in.EmployeeID).Value("emp_code")
	if err != nil {
		return fmt.Errorf("termination: read emp_code for event payload: %w", err)
	}

	if err := outbox.Publish(ctx, consts.EventEmployeeTerminated, in.EmployeeID, g.Map{
		"employee_id":               in.EmployeeID,
		"emp_code":                  empCode.String(),
		"termination_date":          in.TerminationDate,
		"termination_type":          in.TerminationType,
		"termination_reason":        in.TerminationReason,
		"final_settlement_required": true, // every termination type triggers payroll final settlement (§7)
	}); err != nil {
		return err
	}

	return notify.Dispatch(ctx, consts.EventEmployeeTerminated, "Employee terminated",
		in.TerminationType+" — "+in.TerminationDate.Format("2006-01-02"), in.EmployeeID)
}

// Reinstate requires HR_ADMIN and a documented reason (§5.4). It leaves the tbl_termination row in
// place — reinstatement isn't "undo the termination," it's a new fact layered on top of the old
// one, so the historical record of why/when the employee was originally terminated survives.
func Reinstate(ctx context.Context, employeeID, reason string) error {
	if reqctx.Role(ctx) != consts.RoleHRAdmin {
		return fmt.Errorf("reinstate: requires HR_ADMIN")
	}
	if reason == "" {
		return fmt.Errorf("reinstate: a documented reason is required")
	}

	if _, err := dbkit.Model(ctx, "employees").
		Where("id", employeeID).
		Data(g.Map{"employee_status": "ACTIVE", "updated_by": reqctx.UserID(ctx)}).
		Update(); err != nil {
		return fmt.Errorf("reinstate: update employees.employee_status: %w", err)
	}

	if err := audit.LogRecordAction(ctx, employeeID, consts.AuditActionReinstate, reason); err != nil {
		return err
	}

	if err := outbox.Publish(ctx, consts.EventEmployeeReinstated, employeeID, g.Map{
		"employee_id":    employeeID,
		"reinstate_date": time.Now().Format("2006-01-02"),
		"reinstated_by":  reqctx.UserID(ctx),
		"reason":         reason,
	}); err != nil {
		return err
	}

	return notify.Dispatch(ctx, consts.EventEmployeeReinstated, "Employee reinstated", reason, employeeID)
}

// EnsureEmployeeVisible 404s if employeeID doesn't exist or isn't visible under the caller's
// scoped-read restriction (dbkit.ScopeEmployees) — the shared existence+scope check every
// employee-owned sub-resource endpoint (positions, contracts, bank accounts, ...) runs before
// touching its own table, so a SUPERVISOR probing another team's employee ID gets a uniform
// "not found" rather than an error that leaks whether the ID exists at all.
func EnsureEmployeeVisible(ctx context.Context, employeeID string) error {
	if _, err := uuid.Parse(employeeID); err != nil {
		return apierr.NotFound("employee not found")
	}
	value, err := dbkit.ScopeEmployees(ctx, dbkit.Model(ctx, "employees").Where("id", employeeID)).Value("id")
	if err != nil {
		return fmt.Errorf("check employee visibility: %w", err)
	}
	if value.IsEmpty() {
		return apierr.NotFound(fmt.Sprintf("employee %s not found", employeeID))
	}
	return nil
}

// EnsureNotTerminated is the "flag record read-only" half of §5.4: every other mutating service in
// this package that touches a specific employee (position change, bank accounts, documents,
// disciplinary records, ...) should call this first and abort on error. Reinstate is the one
// legitimate exception and does not call it.
func EnsureNotTerminated(ctx context.Context, employeeID string) error {
	if _, err := uuid.Parse(employeeID); err != nil {
		return apierr.NotFound("employee not found")
	}
	status, err := dbkit.Model(ctx, "employees").Where("id", employeeID).Value("employee_status")
	if err != nil {
		return fmt.Errorf("termination: read employee_status: %w", err)
	}
	if status.String() == "TERMINATED" {
		return fmt.Errorf("employee %s is terminated and read-only; use Reinstate first", employeeID)
	}
	return nil
}
