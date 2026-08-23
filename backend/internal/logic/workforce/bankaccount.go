package workforce

import (
	"context"
	"fmt"
	"math"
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

// BankAccountHoldDuration is §5.5's hold window: a newly added or just-updated bank account can't
// be used for payout until this much time has passed.
const BankAccountHoldDuration = 48 * time.Hour

// splitPctTolerance absorbs rounding noise in the same way formulaValueTolerance does for formula
// results — split_pct values are NUMERIC(5,2), so anything past a hundredth of a percent is noise.
const splitPctTolerance = 0.01

type BankAccountInput struct {
	EmployeeID    string
	AccountHolder string
	BankName      string
	AccountNo     string
	IFSCCode      string
	SwiftCode     string
	AccountType   string
	SplitPct      float64
	IsPrimary     bool
}

// AddBankAccount inserts a new account with a fresh 48h hold and then validates the resulting
// active-account set (§5.5). Both happen inside the caller's transaction, so a split-percentage
// violation rolls the insert back too — there's never a committed state where the invariant doesn't
// hold.
func AddBankAccount(ctx context.Context, in BankAccountInput) (string, error) {
	if err := EnsureNotTerminated(ctx, in.EmployeeID); err != nil {
		return "", err
	}

	id := uuid.NewString()
	holdUntil := time.Now().Add(BankAccountHoldDuration)

	if _, err := dbkit.Model(ctx, "employee_bank_accounts").Data(g.Map{
		"id":             id,
		"employee_id":    in.EmployeeID,
		"account_holder": in.AccountHolder,
		"bank_name":      in.BankName,
		"account_no":     in.AccountNo,
		"ifsc_code":      nullableString(in.IFSCCode),
		"swift_code":     nullableString(in.SwiftCode),
		"account_type":   in.AccountType,
		"split_pct":      in.SplitPct,
		"is_primary":     in.IsPrimary,
		"hold_until":     holdUntil,
		"tenant_id":      reqctx.TenantID(ctx),
	}).Insert(); err != nil {
		return "", fmt.Errorf("bank account: insert: %w", err)
	}

	if err := finishBankAccountChange(ctx, in.EmployeeID, id, holdUntil, "ADD"); err != nil {
		return "", err
	}
	return id, nil
}

// UpdateBankAccount patches an existing account (e.g. deactivate, correct account_no, change
// split_pct) and — per §5.5, "any add/update starts a 48h hold" — resets its hold window too.
func UpdateBankAccount(ctx context.Context, accountID string, updates g.Map) error {
	employeeIDValue, err := dbkit.Model(ctx, "employee_bank_accounts").Where("id", accountID).Value("employee_id")
	if err != nil {
		return fmt.Errorf("bank account: load employee_id: %w", err)
	}
	employeeID := employeeIDValue.String()
	if err := EnsureNotTerminated(ctx, employeeID); err != nil {
		return err
	}

	holdUntil := time.Now().Add(BankAccountHoldDuration)
	patch := g.Map{"hold_until": holdUntil}
	for k, v := range updates {
		patch[k] = v
	}

	if _, err := dbkit.Model(ctx, "employee_bank_accounts").Where("id", accountID).Data(patch).Update(); err != nil {
		return fmt.Errorf("bank account: update: %w", err)
	}

	changeType := "UPDATE"
	if isActive, ok := updates["is_active"].(bool); ok && !isActive {
		changeType = "DEACTIVATE"
	}
	return finishBankAccountChange(ctx, employeeID, accountID, holdUntil, changeType)
}

// finishBankAccountChange is the shared tail of Add/UpdateBankAccount: validate the resulting
// split invariant, audit it, and publish BANK_ACCOUNT_CHANGED with the §7-documented change_type
// (ADD|UPDATE|DEACTIVATE).
func finishBankAccountChange(ctx context.Context, employeeID, accountID string, holdUntil time.Time, changeType string) error {
	if err := ValidateBankAccountSplit(ctx, employeeID); err != nil {
		return err
	}

	if err := audit.LogRecordAction(ctx, employeeID, consts.AuditActionUpdate, "bank account "+changeType); err != nil {
		return err
	}

	if err := outbox.Publish(ctx, consts.EventBankAccountChanged, employeeID, g.Map{
		"employee_id": employeeID,
		"account_id":  accountID,
		"change_type": changeType,
		"hold_until":  holdUntil,
	}); err != nil {
		return err
	}

	return notify.Dispatch(ctx, consts.EventBankAccountChanged, "Bank account changed",
		"bank account "+changeType, employeeID)
}

// ValidateBankAccountSplit enforces §5.5: every active account's split_pct must sum to exactly
// 100.00, and at least one active account must be is_primary.
func ValidateBankAccountSplit(ctx context.Context, employeeID string) error {
	rows, err := dbkit.Model(ctx, "employee_bank_accounts").
		Where("employee_id", employeeID).
		Where("is_active", true).
		All()
	if err != nil {
		return fmt.Errorf("bank account: load active accounts: %w", err)
	}

	var sum float64
	var primaryCount int
	for _, row := range rows {
		sum += row["split_pct"].Float64()
		if row["is_primary"].Bool() {
			primaryCount++
		}
	}

	if math.Abs(sum-100.0) > splitPctTolerance {
		return fmt.Errorf("bank account: active split_pct must sum to 100.00, got %.2f", sum)
	}
	if primaryCount < 1 {
		return fmt.Errorf("bank account: at least one active account must be is_primary")
	}
	return nil
}

// IsUsableForPayout reports whether accountID's 48h hold (if any) has elapsed. Exists per the todo
// note: "MOD-01 itself must enforce that new accounts aren't usable for anything within the hold
// window if MOD-01 ever exposes a 'current payout account' read" — any such read must call this
// rather than trusting is_active/is_primary alone.
func IsUsableForPayout(ctx context.Context, accountID string) (bool, error) {
	holdUntil, err := dbkit.Model(ctx, "employee_bank_accounts").Where("id", accountID).Value("hold_until")
	if err != nil {
		return false, fmt.Errorf("bank account: read hold_until: %w", err)
	}
	if holdUntil.IsEmpty() {
		return true, nil
	}
	return time.Now().After(holdUntil.Time()), nil
}
