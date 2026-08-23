package license

import (
	"context"
	"fmt"
	"os"
	"time"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

type CheckinResult struct {
	Result            string `json:"result"`
	Plan              string `json:"plan"`
	PlanEmployeeLimit int    `json:"plan_employee_limit"`
	GracePeriodHours  int    `json:"grace_period_hours"`
}

// EvaluateLocalLicense checks local employee count and updates license_state
func EvaluateLocalLicense(ctx context.Context, tenantID string) error {
	hostingMode := os.Getenv("APP_HOSTING_MODE")
	if hostingMode == "" {
		hostingMode = "PLATFORM_MANAGED"
	}

	count, err := dbkit.Model(ctx, "employees").Where("is_archived", false).Count()
	if err != nil {
		return fmt.Errorf("count active employees: %w", err)
	}

	existing, err := dbkit.Model(ctx, "license_state").Where("tenant_id", tenantID).One()
	if err != nil {
		return fmt.Errorf("load license state: %w", err)
	}

	limit := 1000
	status := "ACTIVE"
	if !existing.IsEmpty() {
		limit = existing["employee_limit"].Int()
	}

	if count > limit {
		status = "DEGRADED"
	}

	data := g.Map{
		"tenant_id":      tenantID,
		"hosting_mode":   hostingMode,
		"license_status": status,
		"employee_limit": limit,
		"updated_at":     time.Now(),
	}

	if existing.IsEmpty() {
		_, err = dbkit.Model(ctx, "license_state").Data(data).Insert()
	} else {
		_, err = dbkit.Model(ctx, "license_state").Where("tenant_id", tenantID).Data(data).Update()
	}

	return err
}
