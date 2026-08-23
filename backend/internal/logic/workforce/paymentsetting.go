package workforce

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// ValidateApprover enforces §5.3's approval rule: the approver must differ from whoever created or
// last updated the row being approved. Checked here at the service layer, deliberately not left to
// a DB constraint, because Postgres has no way to compare a column against "whichever user's
// session made this request" — approved_by/created_by are just two columns to a CHECK constraint.
func ValidateApprover(actorID, approverID string) error {
	if approverID == "" {
		return fmt.Errorf("approver is required")
	}
	if actorID == approverID {
		return fmt.Errorf("approver must differ from the user who created/updated this record")
	}
	return nil
}

// PaymentSettingAssignment is one effective-dated tbl_employee_payment_setting row (§3.4): the
// value an employee gets for a given pay component (BASIC_WAGE, allowances, bonuses, deductions,
// ...) starting ValidFrom.
type PaymentSettingAssignment struct {
	EmployeeID       string
	PaymentSettingID string
	Value            float64
	ValidFrom        time.Time
	ChangeReason     string
	ApprovedBy       string
}

// AssignPaymentSetting closes whatever tbl_employee_payment_setting row is currently open for this
// employee+payment_setting pair and opens a new one — the same close-then-open effective-dating
// shape as ApplyPositionChange, just against a different table (§3.4's own valid_from/valid_to
// pair, independent of position_history's).
func AssignPaymentSetting(ctx context.Context, in PaymentSettingAssignment) error {
	createdBy := reqctx.UserID(ctx)
	if err := ValidateApprover(createdBy, in.ApprovedBy); err != nil {
		return fmt.Errorf("payment setting: %w", err)
	}

	if _, err := dbkit.Model(ctx, "tbl_employee_payment_setting").
		Where("employee_id", in.EmployeeID).
		Where("payment_setting_id", in.PaymentSettingID).
		WhereNull("valid_to").
		Data(g.Map{"valid_to": in.ValidFrom.AddDate(0, 0, -1)}).
		Update(); err != nil {
		return fmt.Errorf("payment setting: close current row: %w", err)
	}

	if _, err := dbkit.Model(ctx, "tbl_employee_payment_setting").Data(g.Map{
		"employee_id":        in.EmployeeID,
		"payment_setting_id": in.PaymentSettingID,
		"value":              in.Value,
		"valid_from":         in.ValidFrom,
		"change_reason":      in.ChangeReason,
		"created_by":         createdBy,
		"approved_by":        in.ApprovedBy,
		"tenant_id":          reqctx.TenantID(ctx),
	}).Insert(); err != nil {
		return fmt.Errorf("payment setting: insert new row: %w", err)
	}

	return audit.LogFieldChange(ctx, in.EmployeeID, consts.AuditActionUpdate, "payment_setting",
		nil, in.Value, in.ChangeReason)
}
