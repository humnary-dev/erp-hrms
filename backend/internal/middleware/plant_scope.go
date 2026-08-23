package middleware

import (
	"context"
	"fmt"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

// resolvePlantManagerScope looks up the plant a PLANT_MANAGER-role login is scoped to, via their
// linked employee row's plant_id (§4.2 "PLANT_MGR" rows: org endpoints scoped to the manager's own
// plant). Runs its own short read-only transaction since Auth executes before any handler has
// opened one, but still needs RLS's tenant boundary applied to this lookup like any other query.
func resolvePlantManagerScope(ctx context.Context, employeeID string) (plantID string, err error) {
	if employeeID == "" {
		return "", fmt.Errorf("middleware: PLANT_MANAGER token has no employee_id claim")
	}
	err = dbkit.Transaction(ctx, func(ctx context.Context) error {
		value, valErr := dbkit.Model(ctx, "employees").Where("id", employeeID).Value("plant_id")
		if valErr != nil {
			return valErr
		}
		plantID = value.String()
		return nil
	})
	return plantID, err
}
