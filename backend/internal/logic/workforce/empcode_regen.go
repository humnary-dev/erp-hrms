package workforce

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/notify"
	"github.com/factoryhrms/hrms-backend/internal/outbox"
)

// RegenerateOnLineTransfer is called by the position-change service (ApplyPositionChange, in
// effectivedating.go) whenever line_id changes and the tenant is on PREFIX_LINE_SCOPED_NUMBER with
// transfer_line_change_emp_code enabled — a no-op (empty result, nil error) otherwise, since under
// every other scheme a line transfer has no bearing on emp_code. All in one transaction with the
// caller's position-history write, per §8: "no window where an employee has zero or duplicate
// active codes" — this closes the old history row, writes the new one, updates the denormalized
// employees.emp_code, audits it, and publishes EMPLOYEE_CODE_CHANGED before returning.
func RegenerateOnLineTransfer(ctx context.Context, employeeID, newLineID string) (GeneratedCode, error) {
	cfg, err := loadEmployeeCodeConfig(ctx)
	if err != nil {
		return GeneratedCode{}, err
	}
	if cfg.Scheme != SchemePrefixLineScopedNumber || !cfg.TransferLineChangeEmpCode {
		return GeneratedCode{}, nil
	}

	oldCodeValue, err := dbkit.Model(ctx, "employees").Where("id", employeeID).Value("emp_code")
	if err != nil {
		return GeneratedCode{}, fmt.Errorf("empcode: read current emp_code: %w", err)
	}
	oldCode := oldCodeValue.String()

	if err := closeCurrentHistory(ctx, employeeID); err != nil {
		return GeneratedCode{}, err
	}

	gen, err := Generate(ctx, newLineID)
	if err != nil {
		return GeneratedCode{}, err
	}

	if err := writeCodeHistory(ctx, employeeID, gen.EmpCode, newLineID, CodeChangeReasonLineTransferRegen); err != nil {
		return GeneratedCode{}, err
	}

	if _, err := dbkit.Model(ctx, "employees").Where("id", employeeID).
		Data(g.Map{"emp_code": gen.EmpCode, "emp_code_seq_no": gen.SeqNo}).
		Update(); err != nil {
		return GeneratedCode{}, fmt.Errorf("empcode: update employees.emp_code: %w", err)
	}

	if err := audit.LogFieldChange(ctx, employeeID, consts.AuditActionEmpCodeRegenerate, "emp_code",
		oldCode, gen.EmpCode, CodeChangeReasonLineTransferRegen); err != nil {
		return GeneratedCode{}, err
	}

	if err := outbox.Publish(ctx, consts.EventEmployeeCodeChanged, employeeID, g.Map{
		"employee_id":  employeeID,
		"old_emp_code": oldCode,
		"new_emp_code": gen.EmpCode,
		"reason":       CodeChangeReasonLineTransferRegen,
		"effective_at": time.Now().Format(time.RFC3339),
		"line_id":      newLineID,
	}); err != nil {
		return GeneratedCode{}, err
	}

	if err := notify.Dispatch(ctx, consts.EventEmployeeCodeChanged, "Employee code regenerated",
		fmt.Sprintf("%s -> %s (line transfer)", oldCode, gen.EmpCode), employeeID); err != nil {
		return GeneratedCode{}, err
	}

	return gen, nil
}
