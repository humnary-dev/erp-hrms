package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type UserSettingsController struct{}

func NewUserSettingsController() *UserSettingsController {
	return &UserSettingsController{}
}

func (c *UserSettingsController) TableColumnsGet(ctx context.Context, req *v1.UserTableSettingGetReq) (*v1.UserTableSettingGetRes, error) {
	return service.UserTableSettings().Get(ctx, req)
}

func (c *UserSettingsController) TableColumnsPut(ctx context.Context, req *v1.UserTableSettingPutReq) (*v1.UserTableSettingPutRes, error) {
	return service.UserTableSettings().Put(ctx, req)
}

func (c *UserSettingsController) TableColumnsDelete(ctx context.Context, req *v1.UserTableSettingDeleteReq) (*v1.UserTableSettingDeleteRes, error) {
	return service.UserTableSettings().Delete(ctx, req)
}
