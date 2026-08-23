package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/utility/crypto"
)

// BackfillResult reports what BackfillMobileHashes did for one tenant, for
// hack/backfill-mobile-hash to log.
type BackfillResult struct {
	TenantID   string
	Backfilled int
}

// BackfillMobileHashes populates mobile_primary_hash/mobile_secondary_hash (added by migration
// 000072, see todos/MOD-01/GlobalSearch_Employee_Extra_Search_Fields_backend_frontend.md) for
// every employee row created before that migration existed — Create/Patch populate the hash going
// forward (employee_registry_service.go), but there was no way to compute it retroactively in pure
// SQL: mobile_primary is envelope-encrypted, so only the app process can decrypt it (via dbkit's
// select hook) to hash the plaintext. Safe to run repeatedly — only rows with a NULL hash are
// touched, so it's a no-op once every employee has been backfilled or created after the migration.
//
// Intended as a one-time-per-environment step, same shape as hack/kms-bootstrap: run once after
// deploying migration 000072, not on a schedule.
func BackfillMobileHashes(ctx context.Context) ([]BackfillResult, error) {
	tenantRows, err := g.DB().Model("tenants").Ctx(ctx).Where("is_active", true).Fields("id").All()
	if err != nil {
		return nil, fmt.Errorf("backfill mobile hashes: list tenants: %w", err)
	}

	results := make([]BackfillResult, 0, len(tenantRows))
	for _, row := range tenantRows {
		tenantID := row["id"].String()
		result := BackfillResult{TenantID: tenantID}

		err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
			rows, err := dbkit.Model(ctx, "employees").
				Fields("id", "mobile_primary", "mobile_secondary").
				Where("mobile_primary_hash IS NULL").
				All()
			if err != nil {
				return fmt.Errorf("find employees missing mobile hash: %w", err)
			}

			for _, r := range rows {
				employeeID := r["id"].String()
				patch := g.Map{
					"mobile_primary_hash":   crypto.HashForLookup(r["mobile_primary"].String()),
					"mobile_secondary_hash": mobileHashOrNil(r["mobile_secondary"].String()),
				}
				if _, err := dbkit.Model(ctx, "employees").Where("id", employeeID).Data(patch).Update(); err != nil {
					return fmt.Errorf("backfill mobile hash for %s: %w", employeeID, err)
				}
				result.Backfilled++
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
