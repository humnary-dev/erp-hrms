package workforce

import (
	"context"
	"fmt"
	"strings"

	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

type DependencyCheckSpec struct {
	Table          string
	FKColumn       string
	Label          string
	FilterArchived bool
}

// CheckMasterDependencies verifies that no active child records reference masterID in tenant space.
// If any dependent records exist, returns HTTP 409 Conflict with human readable count breakdown.
func CheckMasterDependencies(ctx context.Context, masterID string, specs []DependencyCheckSpec) error {
	tenantID := reqctx.TenantID(ctx)
	var conflicts []string

	for _, spec := range specs {
		model := dbkit.Model(ctx, spec.Table).Where("tenant_id", tenantID).Where(spec.FKColumn, masterID)
		if spec.FilterArchived {
			model = model.Where("is_archived", false)
		}
		cnt, err := model.Count()
		if err != nil {
			return fmt.Errorf("check dependency on %s: %w", spec.Table, err)
		}
		if cnt > 0 {
			label := spec.Label
			if cnt > 1 {
				label += "s"
			}
			conflicts = append(conflicts, fmt.Sprintf("%d %s", cnt, label))
		}
	}

	if len(conflicts) > 0 {
		return apierr.Conflict(fmt.Sprintf("cannot delete master record because it is referenced by %s", strings.Join(conflicts, " and ")))
	}
	return nil
}
