package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type EmployeeCodeSettingsController struct{}

func NewEmployeeCodeSettingsController() *EmployeeCodeSettingsController {
	return &EmployeeCodeSettingsController{}
}

func (c *EmployeeCodeSettingsController) Get(ctx context.Context, req *v1.EmployeeCodeConfigGetReq) (*v1.EmployeeCodeConfigGetRes, error) {
	return service.EmployeeCodeSettings().Get(ctx, req)
}

func (c *EmployeeCodeSettingsController) Put(ctx context.Context, req *v1.EmployeeCodeConfigPutReq) (*v1.EmployeeCodeConfigPutRes, error) {
	return service.EmployeeCodeSettings().Put(ctx, req)
}

func (c *EmployeeCodeSettingsController) History(ctx context.Context, req *v1.EmployeeCodeHistoryReq) (*v1.EmployeeCodeHistoryRes, error) {
	return service.EmployeeCodeSettings().History(ctx, req)
}
