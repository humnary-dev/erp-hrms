package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type PlantTransportationAllowanceController struct{}

func NewPlantTransportationAllowanceController() *PlantTransportationAllowanceController {
	return &PlantTransportationAllowanceController{}
}

func (c *PlantTransportationAllowanceController) Get(ctx context.Context, req *v1.PlantTransportationAllowanceGetReq) (*v1.PlantTransportationAllowanceGetRes, error) {
	return service.PlantTransportationAllowance().Get(ctx, req)
}

func (c *PlantTransportationAllowanceController) History(ctx context.Context, req *v1.PlantTransportationAllowanceHistoryGetReq) (*v1.PlantTransportationAllowanceHistoryGetRes, error) {
	return service.PlantTransportationAllowance().History(ctx, req)
}

func (c *PlantTransportationAllowanceController) Put(ctx context.Context, req *v1.PlantTransportationAllowancePutReq) (*v1.PlantTransportationAllowancePutRes, error) {
	return service.PlantTransportationAllowance().Put(ctx, req)
}
