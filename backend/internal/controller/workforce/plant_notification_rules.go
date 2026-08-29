package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type PlantNotificationRulesController struct{}

func NewPlantNotificationRulesController() *PlantNotificationRulesController {
	return &PlantNotificationRulesController{}
}

func (c *PlantNotificationRulesController) Get(ctx context.Context, req *v1.PlantNotificationRulesGetReq) (*v1.PlantNotificationRulesGetRes, error) {
	return service.PlantNotificationRules().Get(ctx, req)
}

func (c *PlantNotificationRulesController) Put(ctx context.Context, req *v1.PlantNotificationRulesPutReq) (*v1.PlantNotificationRulesPutRes, error) {
	return service.PlantNotificationRules().Put(ctx, req)
}
