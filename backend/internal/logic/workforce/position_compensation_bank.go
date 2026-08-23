package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// maskAccountNo renders account_no as the §5.5-mandated "XXXX XXXX 1234" shape.
func maskAccountNo(accountNo string) string {
	if len(accountNo) <= 4 {
		return "XXXX"
	}
	last4 := accountNo[len(accountNo)-4:]
	return "XXXX XXXX " + last4
}

func (s *positionCompensationService) BankAccountList(ctx context.Context, req *v1.BankAccountListReq) (*v1.BankAccountListRes, error) {
	unmask := req.Unmask && reqctx.Role(ctx) == consts.RolePayrollManager

	var items []v1.BankAccountItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		rows, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "employee_bank_accounts"), "employee_id").
			Where("employee_id", req.ID).
			All()
		if err != nil {
			return fmt.Errorf("bank accounts: %w", err)
		}
		for _, row := range rows {
			accountNo := row["account_no"].String()
			display := maskAccountNo(accountNo)
			if unmask {
				display = accountNo
			}
			items = append(items, v1.BankAccountItem{
				ID:              row["id"].String(),
				AccountHolder:   row["account_holder"].String(),
				BankName:        row["bank_name"].String(),
				AccountNoMasked: display,
				IFSCCode:        row["ifsc_code"].String(),
				SwiftCode:       row["swift_code"].String(),
				AccountType:     row["account_type"].String(),
				SplitPct:        row["split_pct"].Float64(),
				IsPrimary:       row["is_primary"].Bool(),
				IsActive:        row["is_active"].Bool(),
				HoldUntil:       row["hold_until"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	if req.Unmask && !unmask {
		// Requested but not permitted: §8 says unmask is PAYROLL_MANAGER-only. Fail loudly rather
		// than silently degrading to masked, so a caller relying on unmask notices immediately.
		return nil, apierr.Forbidden("unmask is restricted to PAYROLL_MANAGER")
	}
	if unmask {
		if err := dbkit.Transaction(ctx, func(ctx context.Context) error {
			return audit.LogRecordAction(ctx, req.ID, consts.AuditActionBankAccountUnmask, "account_no unmasked by "+reqctx.UserID(ctx))
		}); err != nil {
			return nil, err
		}
	}

	return &v1.BankAccountListRes{Data: items}, nil
}

func (s *positionCompensationService) BankAccountCreate(ctx context.Context, req *v1.BankAccountCreateReq) (*v1.BankAccountCreateRes, error) {
	var newID string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureNotTerminated(ctx, req.ID); err != nil {
			return apierr.Conflict(err.Error())
		}
		id, err := AddBankAccount(ctx, BankAccountInput{
			EmployeeID:    req.ID,
			AccountHolder: req.AccountHolder,
			BankName:      req.BankName,
			AccountNo:     req.AccountNo,
			IFSCCode:      req.IFSCCode,
			SwiftCode:     req.SwiftCode,
			AccountType:   defaultString(req.AccountType, "SAVINGS"),
			SplitPct:      req.SplitPct,
			IsPrimary:     req.IsPrimary,
		})
		if err != nil {
			return apierr.Validation(err.Error())
		}
		newID = id
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.BankAccountCreateRes{ID: newID}, nil
}

func (s *positionCompensationService) BankAccountPatch(ctx context.Context, req *v1.BankAccountPatchReq) (*v1.BankAccountPatchRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		updates := g.Map{}
		if req.SplitPct != nil {
			updates["split_pct"] = *req.SplitPct
		}
		if req.IsPrimary != nil {
			updates["is_primary"] = *req.IsPrimary
		}
		if req.IsActive != nil {
			updates["is_active"] = *req.IsActive
		}
		if len(updates) == 0 {
			return apierr.Validation("no fields to update")
		}
		if err := UpdateBankAccount(ctx, req.AccID, updates); err != nil {
			return apierr.Validation(err.Error())
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.BankAccountPatchRes{ID: req.AccID}, nil
}
