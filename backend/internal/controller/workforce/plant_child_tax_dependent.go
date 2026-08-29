package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type PlantChildTaxDependentController struct{}

func NewPlantChildTaxDependentController() *PlantChildTaxDependentController {
	return &PlantChildTaxDependentController{}
}

func (c *PlantChildTaxDependentController) Get(ctx context.Context, req *v1.PlantChildTaxDependentGetReq) (*v1.PlantChildTaxDependentGetRes, error) {
	return service.PlantChildTaxDependent().Get(ctx, req)
}

func (c *PlantChildTaxDependentController) Put(ctx context.Context, req *v1.PlantChildTaxDependentPutReq) (*v1.PlantChildTaxDependentPutRes, error) {
	return service.PlantChildTaxDependent().Put(ctx, req)
}
