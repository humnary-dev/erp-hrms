package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type PlantRegistrationController struct{}

func NewPlantRegistrationController() *PlantRegistrationController {
	return &PlantRegistrationController{}
}

func (c *PlantRegistrationController) UpdatePlant(ctx context.Context, req *v1.PlantUpdateReq) (*v1.PlantUpdateRes, error) {
	return service.PlantRegistration().UpdatePlant(ctx, req)
}

func (c *PlantRegistrationController) Get(ctx context.Context, req *v1.PlantRegistrationGetReq) (*v1.PlantRegistrationGetRes, error) {
	return service.PlantRegistration().Get(ctx, req)
}

func (c *PlantRegistrationController) Put(ctx context.Context, req *v1.PlantRegistrationPutReq) (*v1.PlantRegistrationPutRes, error) {
	return service.PlantRegistration().Put(ctx, req)
}

func (c *PlantRegistrationController) UploadLogo(ctx context.Context, req *v1.PlantLogoUploadReq) (*v1.PlantLogoUploadRes, error) {
	return service.PlantRegistration().UploadLogo(ctx, req)
}

func (c *PlantRegistrationController) GetLogo(ctx context.Context, req *v1.PlantLogoGetReq) (*v1.PlantLogoGetRes, error) {
	return service.PlantRegistration().GetLogo(ctx, req)
}
