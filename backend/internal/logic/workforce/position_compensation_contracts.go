package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

func (s *positionCompensationService) ContractList(ctx context.Context, req *v1.ContractHistoryListReq) (*v1.ContractHistoryListRes, error) {
	var items []v1.ContractHistoryItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		rows, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "tbl_employee_contract"), "employee_id").
			Where("employee_id", req.ID).
			OrderDesc("contract_from").
			All()
		if err != nil {
			return fmt.Errorf("contract history: %w", err)
		}

		contractIDs := make([]string, 0, len(rows))
		for _, row := range rows {
			contractIDs = append(contractIDs, row["employment_contract_id"].String())
		}
		refs, err := LookupRefs(ctx, "tbl_employment_contract", "name", "code", contractIDs)
		if err != nil {
			return err
		}

		for _, row := range rows {
			otherName := row["other_name"].String()
			ref := refOptional(refs, row["employment_contract_id"].String())
			if otherName == "" && ref != nil {
				otherName = ref.OtherName
			}
			items = append(items, v1.ContractHistoryItem{
				ID:                 row["id"].String(),
				EmploymentContract: ref,
				ContractFrom:       row["contract_from"].String(),
				ContractTo:         row["contract_to"].String(),
				Duration:           row["duration"].Int(),
				Status:             row["status"].String(),
				BasicSalary:        row["basic_salary"].Float64(),
				OtherName:          otherName,
				CreatedAt:          row["created_at"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.ContractHistoryListRes{Data: items}, nil
}

func (s *positionCompensationService) ContractCreate(ctx context.Context, req *v1.ContractHistoryCreateReq) (*v1.ContractHistoryCreateRes, error) {
	var res v1.ContractHistoryCreateRes
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureNotTerminated(ctx, req.ID); err != nil {
			return apierr.Conflict(err.Error())
		}

		contractFrom := parseDateOrNow(req.ContractFrom)
		var contractTo string
		if req.DurationMonths > 0 {
			derived, err := DeriveContractEndDate(ctx, contractFrom, req.DurationMonths)
			if err != nil {
				return apierr.Validation(err.Error())
			}
			contractTo = derived.Format("2006-01-02")
		}

		id := uuid.NewString()
		data := g.Map{
			"id":                     id,
			"employee_id":            req.ID,
			"employment_contract_id": req.EmploymentContractID,
			"contract_from":          req.ContractFrom,
			"duration":               nullableIntZero(req.DurationMonths),
			"status":                 "ACTIVE",
			"basic_salary":           req.BasicSalary,
			"other_name":             req.OtherName,
			"created_by":             reqctx.UserID(ctx),
			"updated_by":             reqctx.UserID(ctx),
			"tenant_id":              reqctx.TenantID(ctx),
		}
		if contractTo != "" {
			data["contract_to"] = contractTo
		}
		if _, err := dbkit.Model(ctx, "tbl_employee_contract").Data(data).Insert(); err != nil {
			return fmt.Errorf("create contract: %w", err)
		}

		// End-dates any previously ACTIVE contract row for this employee — a new contract
		// supersedes the old one rather than the two coexisting as both ACTIVE.
		if _, err := dbkit.Model(ctx, "tbl_employee_contract").
			Where("employee_id", req.ID).
			Where("status", "ACTIVE").
			Where("id != ?", id).
			Data(g.Map{"status": "RENEWED", "updated_by": reqctx.UserID(ctx)}).
			Update(); err != nil {
			return fmt.Errorf("supersede previous contract: %w", err)
		}

		if err := MaybeAutoPromoteWage(ctx, req.ID, req.EmploymentContractID, contractFrom); err != nil {
			return apierr.Validation(err.Error())
		}

		res = v1.ContractHistoryCreateRes{ID: id, ContractTo: contractTo}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &res, nil
}

func nullableIntZero(v int) any {
	if v == 0 {
		return nil
	}
	return v
}

func (s *positionCompensationService) EmploymentContractList(ctx context.Context, req *v1.EmploymentContractListReq) (*v1.EmploymentContractListRes, error) {
	out := []v1.EmploymentContractItem{}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "tbl_employment_contract").
			Fields("id", "code", "name", "other_name", "default_duration_months", "default_basic_wage_monthly", "is_active", "display_order").
			OrderAsc("display_order").OrderAsc("code").All()
		if err != nil {
			return fmt.Errorf("employment contract list: %w", err)
		}
		for _, row := range rows {
			out = append(out, v1.EmploymentContractItem{
				ID:                      row["id"].String(),
				Code:                    row["code"].String(),
				Name:                    row["name"].String(),
				OtherName:               row["other_name"].String(),
				DefaultDurationMonths:   row["default_duration_months"].Int(),
				DefaultBasicWageMonthly: row["default_basic_wage_monthly"].Float64(),
				IsActive:                row["is_active"].Bool(),
				DisplayOrder:            row["display_order"].Int(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmploymentContractListRes{Data: out}, nil
}

