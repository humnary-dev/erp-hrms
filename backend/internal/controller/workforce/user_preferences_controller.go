package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type UserPreferencesController struct{}

func NewUserPreferencesController() *UserPreferencesController {
	return &UserPreferencesController{}
}

func (c *UserPreferencesController) UserLanguagePrefGet(ctx context.Context, req *v1.UserLanguagePrefGetReq) (*v1.UserLanguagePrefGetRes, error) {
	return service.UserPreferences().LanguagePrefGet(ctx, req)
}

func (c *UserPreferencesController) UserLanguagePrefPut(ctx context.Context, req *v1.UserLanguagePrefPutReq) (*v1.UserLanguagePrefPutRes, error) {
	return service.UserPreferences().LanguagePrefPut(ctx, req)
}

func (c *UserPreferencesController) UserMeGet(ctx context.Context, req *v1.UserMeGetReq) (*v1.UserMeGetRes, error) {
	return service.UserPreferences().MeGet(ctx, req)
}

func (c *UserPreferencesController) UserMePatch(ctx context.Context, req *v1.UserMePatchReq) (*v1.UserMePatchRes, error) {
	return service.UserPreferences().MePatch(ctx, req)
}

func (c *UserPreferencesController) UserAvatarUpload(ctx context.Context, req *v1.UserAvatarUploadReq) (*v1.UserAvatarUploadRes, error) {
	return service.UserPreferences().AvatarUpload(ctx, req)
}

func (c *UserPreferencesController) UserAvatarGet(ctx context.Context, req *v1.UserAvatarGetReq) (*v1.UserAvatarGetRes, error) {
	return service.UserPreferences().AvatarGet(ctx, req)
}