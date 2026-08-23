package settings

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/settings"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type settingsPolicyService struct{}

func init() {
	service.RegisterSettingsPolicy(&settingsPolicyService{})
}

func nowSQL() string {
	return time.Now().UTC().Format(time.RFC3339)
}

// ----------------------------------------------------------------------------
// 1. Annual Leave Payment Setting (One-row per tenant)
// ----------------------------------------------------------------------------

func (s *settingsPolicyService) AnnualLeavePaymentGet(ctx context.Context, req *v1.AnnualLeavePaymentGetReq) (*v1.AnnualLeavePaymentGetRes, error) {
	res := &v1.AnnualLeavePaymentGetRes{
		PolicyType:                     "NONE",
		PayoutRateBasis:                "BASIC_WAGE",
		UsedLeaveRateBasis:             "BASIC_WAGE",
		TerminationRateBasis:           "BASIC_WAGE",
		Avg12mIncludeMealAllowance:     false,
		Avg12mIncludeContractSeverance: false,
		Avg12mIncludeMaternityPayment:  false,
	}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		row, err := dbkit.Model(ctx, "annual_leave_payment_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("load annual leave payment setting: %w", err)
		}
		if row.IsEmpty() {
			return nil
		}
		res.PolicyType = row["policy_type"].String()
		res.PayoutRateBasis = row["payout_rate_basis"].String()
		res.UsedLeaveRateBasis = row["used_leave_rate_basis"].String()
		res.TerminationRateBasis = row["termination_rate_basis"].String()
		res.Avg12mIncludeMealAllowance = row["avg12m_include_meal_allowance"].Bool()
		res.Avg12mIncludeContractSeverance = row["avg12m_include_contract_severance"].Bool()
		res.Avg12mIncludeMaternityPayment = row["avg12m_include_maternity_payment"].Bool()
		res.UpdatedAt = row["updated_at"].String()
		if !row["fixed_month"].IsEmpty() {
			val := row["fixed_month"].Int()
			res.FixedMonth = &val
		}
		if !row["anniversary_interval_months"].IsEmpty() {
			val := row["anniversary_interval_months"].Int()
			res.AnniversaryIntervalMonths = &val
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *settingsPolicyService) AnnualLeavePaymentPut(ctx context.Context, req *v1.AnnualLeavePaymentPutReq) (*v1.AnnualLeavePaymentPutRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"tenant_id":                         tenantID,
			"policy_type":                       req.PolicyType,
			"fixed_month":                       req.FixedMonth,
			"anniversary_interval_months":       req.AnniversaryIntervalMonths,
			"payout_rate_basis":                 req.PayoutRateBasis,
			"used_leave_rate_basis":             req.UsedLeaveRateBasis,
			"termination_rate_basis":            req.TerminationRateBasis,
			"avg12m_include_meal_allowance":     req.Avg12mIncludeMealAllowance,
			"avg12m_include_contract_severance": req.Avg12mIncludeContractSeverance,
			"avg12m_include_maternity_payment":  req.Avg12mIncludeMaternityPayment,
			"updated_by":                        reqctx.UserID(ctx),
			"updated_at":                        nowSQL(),
		}
		existing, err := dbkit.Model(ctx, "annual_leave_payment_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("check annual leave payment setting: %w", err)
		}
		if existing.IsEmpty() {
			data["created_by"] = reqctx.UserID(ctx)
			_, err = dbkit.Model(ctx, "annual_leave_payment_setting").Data(data).Insert()
		} else {
			_, err = dbkit.Model(ctx, "annual_leave_payment_setting").Where("tenant_id", tenantID).Data(data).Update()
		}
		if err != nil {
			return fmt.Errorf("save annual leave payment setting: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.AnnualLeavePaymentPutRes{}, nil
}

// ----------------------------------------------------------------------------
// 2. Annual Leave Entitlement Tiers (Multi-row schedule)
// ----------------------------------------------------------------------------

func (s *settingsPolicyService) AnnualLeaveEntitleTiersGet(ctx context.Context, req *v1.AnnualLeaveEntitleTiersGetReq) (*v1.AnnualLeaveEntitleTiersGetRes, error) {
	items := make([]v1.AnnualLeaveEntitleTierItem, 0)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		rows, err := dbkit.Model(ctx, "annual_leave_entitle_setting").Where("tenant_id", tenantID).OrderAsc("start_year").All()
		if err != nil {
			return fmt.Errorf("list annual leave entitlement tiers: %w", err)
		}
		for _, r := range rows {
			items = append(items, v1.AnnualLeaveEntitleTierItem{
				ID:                       r["id"].String(),
				StartYear:                r["start_year"].Int(),
				AnnualLeaveAmountPerYear: r["annual_leave_amount_per_year"].Float64(),
				CreatedAt:                r["created_at"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.AnnualLeaveEntitleTiersGetRes{Data: items}, nil
}

func (s *settingsPolicyService) AnnualLeaveEntitleTierCreate(ctx context.Context, req *v1.AnnualLeaveEntitleTierCreateReq) (*v1.AnnualLeaveEntitleTierCreateRes, error) {
	id := uuid.NewString()
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		userID := reqctx.UserID(ctx)
		data := g.Map{
			"id":                           id,
			"tenant_id":                    tenantID,
			"start_year":                   req.StartYear,
			"annual_leave_amount_per_year": req.AnnualLeaveAmountPerYear,
			"created_by":                   userID,
			"updated_by":                   userID,
			"created_at":                   nowSQL(),
			"updated_at":                   nowSQL(),
		}
		_, err := dbkit.Model(ctx, "annual_leave_entitle_setting").Data(data).Insert()
		if err != nil {
			return fmt.Errorf("create annual leave entitlement tier: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.AnnualLeaveEntitleTierCreateRes{ID: id}, nil
}

func (s *settingsPolicyService) AnnualLeaveEntitleTierUpdate(ctx context.Context, req *v1.AnnualLeaveEntitleTierUpdateReq) (*v1.AnnualLeaveEntitleTierUpdateRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"start_year":                   req.StartYear,
			"annual_leave_amount_per_year": req.AnnualLeaveAmountPerYear,
			"updated_by":                   reqctx.UserID(ctx),
			"updated_at":                   nowSQL(),
		}
		res, err := dbkit.Model(ctx, "annual_leave_entitle_setting").Where("id", req.ID).Where("tenant_id", tenantID).Data(data).Update()
		if err != nil {
			return fmt.Errorf("update annual leave entitlement tier: %w", err)
		}
		affected, _ := res.RowsAffected()
		if affected == 0 {
			return apierr.NotFound("annual leave entitlement tier not found")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.AnnualLeaveEntitleTierUpdateRes{}, nil
}

func (s *settingsPolicyService) AnnualLeaveEntitleTierDelete(ctx context.Context, req *v1.AnnualLeaveEntitleTierDeleteReq) (*v1.AnnualLeaveEntitleTierDeleteRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		res, err := dbkit.Model(ctx, "annual_leave_entitle_setting").Where("id", req.ID).Where("tenant_id", tenantID).Delete()
		if err != nil {
			return fmt.Errorf("delete annual leave entitlement tier: %w", err)
		}
		affected, _ := res.RowsAffected()
		if affected == 0 {
			return apierr.NotFound("annual leave entitlement tier not found")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.AnnualLeaveEntitleTierDeleteRes{}, nil
}

// ----------------------------------------------------------------------------
// 3. Seniority Bonus Tiers (Multi-row schedule)
// ----------------------------------------------------------------------------

func (s *settingsPolicyService) SeniorityBonusTiersGet(ctx context.Context, req *v1.SeniorityBonusTiersGetReq) (*v1.SeniorityBonusTiersGetRes, error) {
	items := make([]v1.SeniorityBonusTierItem, 0)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		rows, err := dbkit.Model(ctx, "seniority_bonus_setting").Where("tenant_id", tenantID).OrderAsc("seniority_start_year").All()
		if err != nil {
			return fmt.Errorf("list seniority bonus tiers: %w", err)
		}
		for _, r := range rows {
			items = append(items, v1.SeniorityBonusTierItem{
				ID:                     r["id"].String(),
				SeniorityStartYear:     r["seniority_start_year"].Int(),
				SeniorityBonusPerMonth: r["seniority_bonus_per_month"].Float64(),
				CreatedAt:              r["created_at"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.SeniorityBonusTiersGetRes{Data: items}, nil
}

func (s *settingsPolicyService) SeniorityBonusTierCreate(ctx context.Context, req *v1.SeniorityBonusTierCreateReq) (*v1.SeniorityBonusTierCreateRes, error) {
	id := uuid.NewString()
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		userID := reqctx.UserID(ctx)
		data := g.Map{
			"id":                        id,
			"tenant_id":                 tenantID,
			"seniority_start_year":      req.SeniorityStartYear,
			"seniority_bonus_per_month": req.SeniorityBonusPerMonth,
			"created_by":                userID,
			"updated_by":                userID,
			"created_at":                nowSQL(),
			"updated_at":                nowSQL(),
		}
		_, err := dbkit.Model(ctx, "seniority_bonus_setting").Data(data).Insert()
		if err != nil {
			return fmt.Errorf("create seniority bonus tier: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.SeniorityBonusTierCreateRes{ID: id}, nil
}

func (s *settingsPolicyService) SeniorityBonusTierUpdate(ctx context.Context, req *v1.SeniorityBonusTierUpdateReq) (*v1.SeniorityBonusTierUpdateRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"seniority_start_year":      req.SeniorityStartYear,
			"seniority_bonus_per_month": req.SeniorityBonusPerMonth,
			"updated_by":                reqctx.UserID(ctx),
			"updated_at":                nowSQL(),
		}
		res, err := dbkit.Model(ctx, "seniority_bonus_setting").Where("id", req.ID).Where("tenant_id", tenantID).Data(data).Update()
		if err != nil {
			return fmt.Errorf("update seniority bonus tier: %w", err)
		}
		affected, _ := res.RowsAffected()
		if affected == 0 {
			return apierr.NotFound("seniority bonus tier not found")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.SeniorityBonusTierUpdateRes{}, nil
}

func (s *settingsPolicyService) SeniorityBonusTierDelete(ctx context.Context, req *v1.SeniorityBonusTierDeleteReq) (*v1.SeniorityBonusTierDeleteRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		res, err := dbkit.Model(ctx, "seniority_bonus_setting").Where("id", req.ID).Where("tenant_id", tenantID).Delete()
		if err != nil {
			return fmt.Errorf("delete seniority bonus tier: %w", err)
		}
		affected, _ := res.RowsAffected()
		if affected == 0 {
			return apierr.NotFound("seniority bonus tier not found")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.SeniorityBonusTierDeleteRes{}, nil
}

// ----------------------------------------------------------------------------
// 4. Salary Tax Brackets (Multi-row schedule)
// ----------------------------------------------------------------------------

func (s *settingsPolicyService) SalaryTaxBracketsGet(ctx context.Context, req *v1.SalaryTaxBracketsGetReq) (*v1.SalaryTaxBracketsGetRes, error) {
	items := make([]v1.SalaryTaxBracketItem, 0)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		rows, err := dbkit.Model(ctx, "salary_tax_setting").Where("tenant_id", tenantID).OrderAsc("start_amount").All()
		if err != nil {
			return fmt.Errorf("list salary tax brackets: %w", err)
		}
		for _, r := range rows {
			items = append(items, v1.SalaryTaxBracketItem{
				ID:                 r["id"].String(),
				StartAmount:        r["start_amount"].Float64(),
				RateByPercentage:   r["rate_by_percentage"].Float64(),
				DeductionAllowance: r["deduction_allowance"].Float64(),
				CreatedAt:          r["created_at"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.SalaryTaxBracketsGetRes{Data: items}, nil
}

func (s *settingsPolicyService) SalaryTaxBracketCreate(ctx context.Context, req *v1.SalaryTaxBracketCreateReq) (*v1.SalaryTaxBracketCreateRes, error) {
	id := uuid.NewString()
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		userID := reqctx.UserID(ctx)
		data := g.Map{
			"id":                  id,
			"tenant_id":           tenantID,
			"start_amount":        req.StartAmount,
			"rate_by_percentage":  req.RateByPercentage,
			"deduction_allowance": req.DeductionAllowance,
			"created_by":          userID,
			"updated_by":          userID,
			"created_at":          nowSQL(),
			"updated_at":          nowSQL(),
		}
		_, err := dbkit.Model(ctx, "salary_tax_setting").Data(data).Insert()
		if err != nil {
			return fmt.Errorf("create salary tax bracket: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.SalaryTaxBracketCreateRes{ID: id}, nil
}

func (s *settingsPolicyService) SalaryTaxBracketUpdate(ctx context.Context, req *v1.SalaryTaxBracketUpdateReq) (*v1.SalaryTaxBracketUpdateRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"start_amount":        req.StartAmount,
			"rate_by_percentage":  req.RateByPercentage,
			"deduction_allowance": req.DeductionAllowance,
			"updated_by":          reqctx.UserID(ctx),
			"updated_at":          nowSQL(),
		}
		res, err := dbkit.Model(ctx, "salary_tax_setting").Where("id", req.ID).Where("tenant_id", tenantID).Data(data).Update()
		if err != nil {
			return fmt.Errorf("update salary tax bracket: %w", err)
		}
		affected, _ := res.RowsAffected()
		if affected == 0 {
			return apierr.NotFound("salary tax bracket not found")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.SalaryTaxBracketUpdateRes{}, nil
}

func (s *settingsPolicyService) SalaryTaxBracketDelete(ctx context.Context, req *v1.SalaryTaxBracketDeleteReq) (*v1.SalaryTaxBracketDeleteRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		res, err := dbkit.Model(ctx, "salary_tax_setting").Where("id", req.ID).Where("tenant_id", tenantID).Delete()
		if err != nil {
			return fmt.Errorf("delete salary tax bracket: %w", err)
		}
		affected, _ := res.RowsAffected()
		if affected == 0 {
			return apierr.NotFound("salary tax bracket not found")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.SalaryTaxBracketDeleteRes{}, nil
}

// ----------------------------------------------------------------------------
// 5. Maternity Leave Payment Setting (One-row per tenant)
// ----------------------------------------------------------------------------

func (s *settingsPolicyService) MaternityLeavePaymentGet(ctx context.Context, req *v1.MaternityLeavePaymentGetReq) (*v1.MaternityLeavePaymentGetRes, error) {
	res := &v1.MaternityLeavePaymentGetRes{
		IsSeparated:                     false,
		MinSeniorityYears:               1.0,
		PaymentMultiplier:               1.5,
		Avg12mIncludeMealAllowance:      false,
		Avg12mIncludeLunchAllowance:     false,
		Avg12mIncludeAnnualLeavePayment: false,
		Avg12mIncludeContractSeverance:  false,
		Avg12mIncludeSeniorityPayment:   false,
	}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		row, err := dbkit.Model(ctx, "maternity_leave_payment_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("load maternity leave payment setting: %w", err)
		}
		if row.IsEmpty() {
			return nil
		}
		res.IsSeparated = row["is_separated"].Bool()
		res.MinSeniorityYears = row["min_seniority_years"].Float64()
		res.PaymentMultiplier = row["payment_multiplier"].Float64()
		res.Avg12mIncludeMealAllowance = row["avg12m_include_meal_allowance"].Bool()
		res.Avg12mIncludeLunchAllowance = row["avg12m_include_lunch_allowance"].Bool()
		res.Avg12mIncludeAnnualLeavePayment = row["avg12m_include_annual_leave_payment"].Bool()
		res.Avg12mIncludeContractSeverance = row["avg12m_include_contract_severance"].Bool()
		res.Avg12mIncludeSeniorityPayment = row["avg12m_include_seniority_payment"].Bool()
		res.UpdatedAt = row["updated_at"].String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *settingsPolicyService) MaternityLeavePaymentPut(ctx context.Context, req *v1.MaternityLeavePaymentPutReq) (*v1.MaternityLeavePaymentPutRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"tenant_id":                           tenantID,
			"is_separated":                        req.IsSeparated,
			"min_seniority_years":                 req.MinSeniorityYears,
			"payment_multiplier":                  req.PaymentMultiplier,
			"avg12m_include_meal_allowance":       req.Avg12mIncludeMealAllowance,
			"avg12m_include_lunch_allowance":      req.Avg12mIncludeLunchAllowance,
			"avg12m_include_annual_leave_payment": req.Avg12mIncludeAnnualLeavePayment,
			"avg12m_include_contract_severance":   req.Avg12mIncludeContractSeverance,
			"avg12m_include_seniority_payment":    req.Avg12mIncludeSeniorityPayment,
			"updated_by":                          reqctx.UserID(ctx),
			"updated_at":                          nowSQL(),
		}
		existing, err := dbkit.Model(ctx, "maternity_leave_payment_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("check maternity leave payment setting: %w", err)
		}
		if existing.IsEmpty() {
			data["created_by"] = reqctx.UserID(ctx)
			_, err = dbkit.Model(ctx, "maternity_leave_payment_setting").Data(data).Insert()
		} else {
			_, err = dbkit.Model(ctx, "maternity_leave_payment_setting").Where("tenant_id", tenantID).Data(data).Update()
		}
		if err != nil {
			return fmt.Errorf("save maternity leave payment setting: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.MaternityLeavePaymentPutRes{}, nil
}

// ----------------------------------------------------------------------------
// 6. Contract Severance Setting (One-row per tenant)
// ----------------------------------------------------------------------------

func (s *settingsPolicyService) ContractSeveranceGet(ctx context.Context, req *v1.ContractSeveranceGetReq) (*v1.ContractSeveranceGetRes, error) {
	res := &v1.ContractSeveranceGetRes{
		IsSeparate:                      true,
		LastSalaryIncluded:              true,
		ProbationSeveranceEnabled:       false,
		ContractSeveranceEnabled:        true,
		IncludeTerminationPayment:       true,
		SeparatedMealAllowanceIncluded:  false,
		SeparatedLunchAllowanceIncluded: false,
		SeparatedAnnualLeaveIncluded:    false,
		SeparatedMaternityLeaveIncluded: false,
	}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		row, err := dbkit.Model(ctx, "contract_severance_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("load contract severance setting: %w", err)
		}
		if row.IsEmpty() {
			return nil
		}
		res.IsSeparate = row["is_separate"].Bool()
		res.LastSalaryIncluded = row["last_salary_included"].Bool()
		res.ProbationSeveranceEnabled = row["probation_severance_enabled"].Bool()
		res.ContractSeveranceEnabled = row["contract_severance_enabled"].Bool()
		res.IncludeTerminationPayment = row["include_termination_payment"].Bool()
		res.SeparatedMealAllowanceIncluded = row["separated_meal_allowance_included"].Bool()
		res.SeparatedLunchAllowanceIncluded = row["separated_lunch_allowance_included"].Bool()
		res.SeparatedAnnualLeaveIncluded = row["separated_annual_leave_included"].Bool()
		res.SeparatedMaternityLeaveIncluded = row["separated_maternity_leave_included"].Bool()
		res.UpdatedAt = row["updated_at"].String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *settingsPolicyService) ContractSeverancePut(ctx context.Context, req *v1.ContractSeverancePutReq) (*v1.ContractSeverancePutRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"tenant_id":                          tenantID,
			"is_separate":                        req.IsSeparate,
			"last_salary_included":               req.LastSalaryIncluded,
			"probation_severance_enabled":        req.ProbationSeveranceEnabled,
			"contract_severance_enabled":         req.ContractSeveranceEnabled,
			"include_termination_payment":        req.IncludeTerminationPayment,
			"separated_meal_allowance_included":  req.SeparatedMealAllowanceIncluded,
			"separated_lunch_allowance_included": req.SeparatedLunchAllowanceIncluded,
			"separated_annual_leave_included":    req.SeparatedAnnualLeaveIncluded,
			"separated_maternity_leave_included": req.SeparatedMaternityLeaveIncluded,
			"updated_by":                         reqctx.UserID(ctx),
			"updated_at":                         nowSQL(),
		}
		existing, err := dbkit.Model(ctx, "contract_severance_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("check contract severance setting: %w", err)
		}
		if existing.IsEmpty() {
			data["created_by"] = reqctx.UserID(ctx)
			_, err = dbkit.Model(ctx, "contract_severance_setting").Data(data).Insert()
		} else {
			_, err = dbkit.Model(ctx, "contract_severance_setting").Where("tenant_id", tenantID).Data(data).Update()
		}
		if err != nil {
			return fmt.Errorf("save contract severance setting: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.ContractSeverancePutRes{}, nil
}

// ----------------------------------------------------------------------------
// 7. Seniority Payment Setting (One-row per tenant)
// ----------------------------------------------------------------------------

func (s *settingsPolicyService) SeniorityPaymentGet(ctx context.Context, req *v1.SeniorityPaymentGetReq) (*v1.SeniorityPaymentGetRes, error) {
	res := &v1.SeniorityPaymentGetRes{
		SeniorityPaymentDayPerSemester: 7.50,
		MinimumWorkingDaysThreshold:    21,
		IsSeparated:                    true,
		SeparatedSeniorityIncluded:     true,
		SeparatedWageIncluded:          true,
		SeparatedBonusIncluded:         true,
		SeparatedAllowanceIncluded:     true,
	}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		row, err := dbkit.Model(ctx, "seniority_payment_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("load seniority payment setting: %w", err)
		}
		if row.IsEmpty() {
			return nil
		}
		res.SeniorityPaymentDayPerSemester = row["seniority_payment_day_per_semester"].Float64()
		res.MinimumWorkingDaysThreshold = row["minimum_working_days_threshold"].Int()
		res.IsSeparated = row["is_separated"].Bool()
		res.SeparatedSeniorityIncluded = row["separated_seniority_included"].Bool()
		res.SeparatedWageIncluded = row["separated_wage_included"].Bool()
		res.SeparatedBonusIncluded = row["separated_bonus_included"].Bool()
		res.SeparatedAllowanceIncluded = row["separated_allowance_included"].Bool()
		res.UpdatedAt = row["updated_at"].String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *settingsPolicyService) SeniorityPaymentPut(ctx context.Context, req *v1.SeniorityPaymentPutReq) (*v1.SeniorityPaymentPutRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"tenant_id":                          tenantID,
			"seniority_payment_day_per_semester": req.SeniorityPaymentDayPerSemester,
			"minimum_working_days_threshold":     req.MinimumWorkingDaysThreshold,
			"is_separated":                       req.IsSeparated,
			"separated_seniority_included":       req.SeparatedSeniorityIncluded,
			"separated_wage_included":            req.SeparatedWageIncluded,
			"separated_bonus_included":           req.SeparatedBonusIncluded,
			"separated_allowance_included":       req.SeparatedAllowanceIncluded,
			"updated_by":                         reqctx.UserID(ctx),
			"updated_at":                         nowSQL(),
		}
		existing, err := dbkit.Model(ctx, "seniority_payment_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("check seniority payment setting: %w", err)
		}
		if existing.IsEmpty() {
			data["created_by"] = reqctx.UserID(ctx)
			_, err = dbkit.Model(ctx, "seniority_payment_setting").Data(data).Insert()
		} else {
			_, err = dbkit.Model(ctx, "seniority_payment_setting").Where("tenant_id", tenantID).Data(data).Update()
		}
		if err != nil {
			return fmt.Errorf("save seniority payment setting: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.SeniorityPaymentPutRes{}, nil
}

// ----------------------------------------------------------------------------
// 8. Attendance Setting (One-row per tenant)
// ----------------------------------------------------------------------------

func (s *settingsPolicyService) AttendanceSettingGet(ctx context.Context, req *v1.AttendanceSettingGetReq) (*v1.AttendanceSettingGetRes, error) {
	res := &v1.AttendanceSettingGetRes{
		FlexibleShift:           false,
		ComplianceFlagNormalDay: true,
		ComplianceFlagSunday:    true,
		ComplianceFlagHoliday:   true,
	}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		row, err := dbkit.Model(ctx, "attendance_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("load attendance setting: %w", err)
		}
		if row.IsEmpty() {
			return nil
		}
		res.FlexibleShift = row["flexible_shift"].Bool()
		res.ComplianceFlagNormalDay = row["compliance_flag_normal_day"].Bool()
		res.ComplianceFlagSunday = row["compliance_flag_sunday"].Bool()
		res.ComplianceFlagHoliday = row["compliance_flag_holiday"].Bool()
		res.EmployeeAccommodationsCanCalculateOvertime = row["employee_accommodations_can_calculate_overtime"].Bool()
		res.SecondDayBecomesFirstIfMonthStartsOnDayOffOrHoliday = row["second_day_becomes_first_if_month_starts_on_day_off_or_holiday"].Bool()
		res.AutoClearAttendanceLogAfterDownload = row["auto_clear_attendance_log_after_download"].Bool()
		res.AllowanceEmployeeUsedAnnualLeaveOverAnnualLeaveBalance = row["allowance_employee_used_annual_leave_over_annual_leave_balance"].Bool()
		res.UpdatedAt = row["updated_at"].String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *settingsPolicyService) AttendanceSettingPut(ctx context.Context, req *v1.AttendanceSettingPutReq) (*v1.AttendanceSettingPutRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"tenant_id":                                      tenantID,
			"flexible_shift":                                 req.FlexibleShift,
			"compliance_flag_normal_day":                     req.ComplianceFlagNormalDay,
			"compliance_flag_sunday":                         req.ComplianceFlagSunday,
			"compliance_flag_holiday":                        req.ComplianceFlagHoliday,
			"employee_accommodations_can_calculate_overtime": req.EmployeeAccommodationsCanCalculateOvertime,
			"second_day_becomes_first_if_month_starts_on_day_off_or_holiday": req.SecondDayBecomesFirstIfMonthStartsOnDayOffOrHoliday,
			"auto_clear_attendance_log_after_download":                       req.AutoClearAttendanceLogAfterDownload,
			"allowance_employee_used_annual_leave_over_annual_leave_balance": req.AllowanceEmployeeUsedAnnualLeaveOverAnnualLeaveBalance,
			"updated_by": reqctx.UserID(ctx),
			"updated_at": nowSQL(),
		}
		existing, err := dbkit.Model(ctx, "attendance_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("check attendance setting: %w", err)
		}
		if existing.IsEmpty() {
			_, err = dbkit.Model(ctx, "attendance_setting").Data(data).Insert()
		} else {
			_, err = dbkit.Model(ctx, "attendance_setting").Where("tenant_id", tenantID).Data(data).Update()
		}
		if err != nil {
			return fmt.Errorf("save attendance setting: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.AttendanceSettingPutRes{}, nil
}

// ----------------------------------------------------------------------------
// 9. Meal Allowance Payment Setting
// ----------------------------------------------------------------------------

func (s *settingsPolicyService) MealAllowancePaymentGet(ctx context.Context, req *v1.MealAllowancePaymentGetReq) (*v1.MealAllowancePaymentGetRes, error) {
	res := &v1.MealAllowancePaymentGetRes{
		IsSeparated:    false,
		OtMealIncluded: true,
	}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		row, err := dbkit.Model(ctx, "meal_allowance_payment_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("load meal allowance payment setting: %w", err)
		}
		if row.IsEmpty() {
			return nil
		}
		res.IsSeparated = row["is_separated"].Bool()
		res.OtMealIncluded = row["ot_meal_included"].Bool()
		res.UpdatedAt = row["updated_at"].String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *settingsPolicyService) MealAllowancePaymentPut(ctx context.Context, req *v1.MealAllowancePaymentPutReq) (*v1.MealAllowancePaymentPutRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"tenant_id":        tenantID,
			"is_separated":     req.IsSeparated,
			"ot_meal_included": req.OtMealIncluded,
			"updated_by":       reqctx.UserID(ctx),
			"updated_at":       nowSQL(),
		}
		existing, err := dbkit.Model(ctx, "meal_allowance_payment_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("check meal allowance payment setting: %w", err)
		}
		if existing.IsEmpty() {
			_, err = dbkit.Model(ctx, "meal_allowance_payment_setting").Data(data).Insert()
		} else {
			_, err = dbkit.Model(ctx, "meal_allowance_payment_setting").Where("tenant_id", tenantID).Data(data).Update()
		}
		if err != nil {
			return fmt.Errorf("save meal allowance payment setting: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.MealAllowancePaymentPutRes{}, nil
}

// ----------------------------------------------------------------------------
// 10. Lunch Allowance Payment Setting
// ----------------------------------------------------------------------------

func (s *settingsPolicyService) LunchAllowancePaymentGet(ctx context.Context, req *v1.LunchAllowancePaymentGetReq) (*v1.LunchAllowancePaymentGetRes, error) {
	res := &v1.LunchAllowancePaymentGetRes{
		IsSeparated:      false,
		EligibilityBasis: "ALWAYS",
	}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		row, err := dbkit.Model(ctx, "lunch_allowance_payment_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("load lunch allowance payment setting: %w", err)
		}
		if row.IsEmpty() {
			return nil
		}
		res.IsSeparated = row["is_separated"].Bool()
		res.EligibilityBasis = row["eligibility_basis"].String()
		res.UpdatedAt = row["updated_at"].String()
		if !row["minimum_normal_hours"].IsEmpty() {
			val := row["minimum_normal_hours"].Float64()
			res.MinimumNormalHours = &val
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *settingsPolicyService) LunchAllowancePaymentPut(ctx context.Context, req *v1.LunchAllowancePaymentPutReq) (*v1.LunchAllowancePaymentPutRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"tenant_id":            tenantID,
			"is_separated":         req.IsSeparated,
			"eligibility_basis":    req.EligibilityBasis,
			"minimum_normal_hours": req.MinimumNormalHours,
			"updated_by":           reqctx.UserID(ctx),
			"updated_at":           nowSQL(),
		}
		existing, err := dbkit.Model(ctx, "lunch_allowance_payment_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("check lunch allowance payment setting: %w", err)
		}
		if existing.IsEmpty() {
			_, err = dbkit.Model(ctx, "lunch_allowance_payment_setting").Data(data).Insert()
		} else {
			_, err = dbkit.Model(ctx, "lunch_allowance_payment_setting").Where("tenant_id", tenantID).Data(data).Update()
		}
		if err != nil {
			return fmt.Errorf("save lunch allowance payment setting: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.LunchAllowancePaymentPutRes{}, nil
}

// ----------------------------------------------------------------------------
// 11. Exceed Overtime Payment Setting
// ----------------------------------------------------------------------------

func (s *settingsPolicyService) ExceedOvertimePaymentGet(ctx context.Context, req *v1.ExceedOvertimePaymentGetReq) (*v1.ExceedOvertimePaymentGetRes, error) {
	res := &v1.ExceedOvertimePaymentGetRes{
		IsSeparated:                false,
		OtMealAllowancePerHourRiel: 0.00,
	}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		row, err := dbkit.Model(ctx, "exceed_overtime_payment_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("load exceed overtime payment setting: %w", err)
		}
		if row.IsEmpty() {
			return nil
		}
		res.IsSeparated = row["is_separated"].Bool()
		res.OtMealAllowancePerHourRiel = row["ot_meal_allowance_per_hour_riel"].Float64()
		res.UpdatedAt = row["updated_at"].String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *settingsPolicyService) ExceedOvertimePaymentPut(ctx context.Context, req *v1.ExceedOvertimePaymentPutReq) (*v1.ExceedOvertimePaymentPutRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"tenant_id":                       tenantID,
			"is_separated":                    req.IsSeparated,
			"ot_meal_allowance_per_hour_riel": req.OtMealAllowancePerHourRiel,
			"updated_by":                      reqctx.UserID(ctx),
			"updated_at":                      nowSQL(),
		}
		existing, err := dbkit.Model(ctx, "exceed_overtime_payment_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("check exceed overtime payment setting: %w", err)
		}
		if existing.IsEmpty() {
			_, err = dbkit.Model(ctx, "exceed_overtime_payment_setting").Data(data).Insert()
		} else {
			_, err = dbkit.Model(ctx, "exceed_overtime_payment_setting").Where("tenant_id", tenantID).Data(data).Update()
		}
		if err != nil {
			return fmt.Errorf("save exceed overtime payment setting: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.ExceedOvertimePaymentPutRes{}, nil
}

// ----------------------------------------------------------------------------
// 12. Employment Contract Stage Setting (One-row per tenant)
// ----------------------------------------------------------------------------

func (s *settingsPolicyService) EmploymentContractStageSettingGet(ctx context.Context, req *v1.EmploymentContractStageSettingGetReq) (*v1.EmploymentContractStageSettingGetRes, error) {
	res := &v1.EmploymentContractStageSettingGetRes{
		ProbationDurationMonths:     2,
		FdcRenewalDurationMonths:    6,
		FdcCumulativeCapMonths:      24,
		FdcBridgeDurationMonths:     2,
		AutoConvertToPermanentAtCap: true,
	}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		row, err := dbkit.Model(ctx, "employment_contract_stage_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("load contract stage setting: %w", err)
		}
		if row.IsEmpty() {
			return nil
		}
		res.ProbationDurationMonths = row["probation_duration_months"].Int()
		res.FdcRenewalDurationMonths = row["fdc_renewal_duration_months"].Int()
		res.FdcCumulativeCapMonths = row["fdc_cumulative_cap_months"].Int()
		res.FdcBridgeDurationMonths = row["fdc_bridge_duration_months"].Int()
		res.AutoConvertToPermanentAtCap = row["auto_convert_to_permanent_at_cap"].Bool()
		res.ProbationContractTypeID = row["probation_contract_type_id"].String()
		res.FdcContractTypeID = row["fdc_contract_type_id"].String()
		res.PermanentContractTypeID = row["permanent_contract_type_id"].String()
		res.UpdatedAt = row["updated_at"].String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *settingsPolicyService) EmploymentContractStageSettingPut(ctx context.Context, req *v1.EmploymentContractStageSettingPutReq) (*v1.EmploymentContractStageSettingPutRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"tenant_id":                        tenantID,
			"probation_duration_months":        req.ProbationDurationMonths,
			"fdc_renewal_duration_months":      req.FdcRenewalDurationMonths,
			"fdc_cumulative_cap_months":        req.FdcCumulativeCapMonths,
			"fdc_bridge_duration_months":       req.FdcBridgeDurationMonths,
			"auto_convert_to_permanent_at_cap": req.AutoConvertToPermanentAtCap,
			"updated_by":                       reqctx.UserID(ctx),
			"updated_at":                       nowSQL(),
		}
		if req.ProbationContractTypeID != "" {
			data["probation_contract_type_id"] = req.ProbationContractTypeID
		} else {
			data["probation_contract_type_id"] = nil
		}
		if req.FdcContractTypeID != "" {
			data["fdc_contract_type_id"] = req.FdcContractTypeID
		} else {
			data["fdc_contract_type_id"] = nil
		}
		if req.PermanentContractTypeID != "" {
			data["permanent_contract_type_id"] = req.PermanentContractTypeID
		} else {
			data["permanent_contract_type_id"] = nil
		}

		existing, err := dbkit.Model(ctx, "employment_contract_stage_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("check contract stage setting: %w", err)
		}
		if existing.IsEmpty() {
			_, err = dbkit.Model(ctx, "employment_contract_stage_setting").Data(data).Insert()
		} else {
			_, err = dbkit.Model(ctx, "employment_contract_stage_setting").Where("tenant_id", tenantID).Data(data).Update()
		}
		if err != nil {
			return fmt.Errorf("save contract stage setting: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmploymentContractStageSettingPutRes{}, nil
}

// ----------------------------------------------------------------------------
// 13. Profile Setting (One-row per tenant)
// ----------------------------------------------------------------------------

// autoPromoteWageColumn is the DB column name for the auto-promote-wage-on-contract-change
// toggle — kept as a named constant since gofmt/editors wrap the 87-char identifier awkwardly
// inline, and it's referenced twice (Get + Put).
const autoPromoteWageColumn = "auto_promote_basic_wage_monthly_follow_employment_contract_default_basic_wage_monthly"

func (s *settingsPolicyService) ProfileSettingGet(ctx context.Context, req *v1.ProfileSettingGetReq) (*v1.ProfileSettingGetRes, error) {
	res := &v1.ProfileSettingGetRes{
		AgeRestriction:              18,
		NationalIDLengthRestriction: 8,
		NssfIDLengthRestriction:     14,
		MaxBasicWageMonthly:         3000,
		ContractEndPattern:          "NORMAL",
		ContractEndDayThreshold:     15,
		ContractExpiryAlertDays:     15,
		AutoPromoteBasicWageMonthly: false,
	}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		row, err := dbkit.Model(ctx, "profile_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("load profile setting: %w", err)
		}
		if row.IsEmpty() {
			return nil
		}
		res.AgeRestriction = row["age_restriction"].Int()
		res.NationalIDLengthRestriction = row["national_id_length_restriction"].Int()
		res.NssfIDLengthRestriction = row["nssf_id_length_restriction"].Int()
		res.MaxBasicWageMonthly = row["max_basic_wage_monthly"].Float64()
		res.ContractEndPattern = row["contract_end_pattern"].String()
		res.ContractEndDayThreshold = row["contract_end_day_threshold"].Int()
		res.ContractExpiryAlertDays = row["contract_expiry_alert_days"].Int()
		res.AutoPromoteBasicWageMonthly = row[autoPromoteWageColumn].Bool()
		res.UpdatedAt = row["updated_at"].String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *settingsPolicyService) ProfileSettingPut(ctx context.Context, req *v1.ProfileSettingPutReq) (*v1.ProfileSettingPutRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"tenant_id":                      tenantID,
			"age_restriction":                req.AgeRestriction,
			"national_id_length_restriction": req.NationalIDLengthRestriction,
			"nssf_id_length_restriction":     req.NssfIDLengthRestriction,
			"max_basic_wage_monthly":         req.MaxBasicWageMonthly,
			"contract_end_pattern":           req.ContractEndPattern,
			"contract_end_day_threshold":     req.ContractEndDayThreshold,
			"contract_expiry_alert_days":     req.ContractExpiryAlertDays,
			autoPromoteWageColumn:            req.AutoPromoteBasicWageMonthly,
			"updated_by":                     reqctx.UserID(ctx),
			"updated_at":                     nowSQL(),
		}
		existing, err := dbkit.Model(ctx, "profile_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("check profile setting: %w", err)
		}
		if existing.IsEmpty() {
			_, err = dbkit.Model(ctx, "profile_setting").Data(data).Insert()
		} else {
			_, err = dbkit.Model(ctx, "profile_setting").Where("tenant_id", tenantID).Data(data).Update()
		}
		if err != nil {
			return fmt.Errorf("save profile setting: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.ProfileSettingPutRes{}, nil
}
