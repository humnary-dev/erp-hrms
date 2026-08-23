// Package tenantsettings loads the one-row-per-tenant profile_setting (§3.16) — every tenant-wide
// policy restriction (min hiring age, national ID length, wage ceiling, contract end-date pattern)
// that both request validation (utility/validate) and Phase 3's profile_setting-driven validation
// service need. Centralized here so both read the same struct instead of two independent queries
// drifting in which columns they bother to select.
package tenantsettings

import (
	"context"
	"fmt"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

type ProfileSetting struct {
	TenantID                       string  `json:"tenant_id"`
	AgeRestriction                 int     `json:"age_restriction"`
	NationalIDLengthRestriction    int     `json:"national_id_length_restriction"`
	NssfIDLengthRestriction        int     `json:"nssf_id_length_restriction"`
	MaxBasicWageMonthly            float64 `json:"max_basic_wage_monthly"`
	ContractEndPattern             string  `json:"contract_end_pattern"` // NORMAL | ROUND_DOWN_MONTH_END | DAY_THRESHOLD_SPLIT
	ContractEndDayThreshold        int     `json:"contract_end_day_threshold"`
	AutoPromoteBasicWageOnContract bool    `json:"auto_promote_basic_wage_monthly_follow_employment_contract_default_basic_wage_monthly"`
}

// Load fetches the current tenant's profile_setting row, via dbkit.Transaction since
// profile_setting is RLS-scoped like every other tenant table. Safe to call either standalone or
// from inside a caller's already-open transaction — GoFrame's default nested-transaction
// propagation makes the latter a savepoint rather than a separate commit.
func Load(ctx context.Context) (ProfileSetting, error) {
	var ps ProfileSetting
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return ps, dbkit.ErrNoTenant
	}

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		record, err := dbkit.Model(ctx, "profile_setting").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("tenantsettings: query profile_setting: %w", err)
		}
		if record.IsEmpty() {
			return fmt.Errorf("tenantsettings: no profile_setting row for tenant %s", tenantID)
		}
		return record.Struct(&ps)
	})
	return ps, err
}
