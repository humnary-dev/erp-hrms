package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type TemplatesController struct{}

func NewTemplatesController() *TemplatesController {
	return &TemplatesController{}
}

func (c *TemplatesController) List(ctx context.Context, req *v1.TemplateListReq) (*v1.TemplateListRes, error) {
	return service.Templates().List(ctx, req)
}

func (c *TemplatesController) Upload(ctx context.Context, req *v1.TemplateUploadReq) (*v1.TemplateUploadRes, error) {
	return service.Templates().Upload(ctx, req)
}

func (c *TemplatesController) Patch(ctx context.Context, req *v1.TemplatePatchReq) (*v1.TemplatePatchRes, error) {
	return service.Templates().Patch(ctx, req)
}

func (c *TemplatesController) ReplaceFile(ctx context.Context, req *v1.TemplateReplaceFileReq) (*v1.TemplateReplaceFileRes, error) {
	return service.Templates().ReplaceFile(ctx, req)
}

func (c *TemplatesController) Delete(ctx context.Context, req *v1.TemplateDeleteReq) (*v1.TemplateDeleteRes, error) {
	return service.Templates().Delete(ctx, req)
}

func (c *TemplatesController) Download(ctx context.Context, req *v1.TemplateDownloadReq) (*v1.TemplateDownloadRes, error) {
	return service.Templates().Download(ctx, req)
}

func (c *TemplatesController) Pdf(ctx context.Context, req *v1.TemplatePdfReq) (*v1.TemplatePdfRes, error) {
	return service.Templates().Pdf(ctx, req)
}

func (c *TemplatesController) AdminList(ctx context.Context, req *v1.AdminTemplateListReq) (*v1.AdminTemplateListRes, error) {
	return service.Templates().AdminList(ctx, req)
}

func (c *TemplatesController) AdminOverride(ctx context.Context, req *v1.AdminTemplateOverrideReq) (*v1.AdminTemplateOverrideRes, error) {
	return service.Templates().AdminOverride(ctx, req)
}
