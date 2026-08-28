package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type DocumentsController struct{}

func NewDocumentsController() *DocumentsController {
	return &DocumentsController{}
}

func (c *DocumentsController) List(ctx context.Context, req *v1.DocumentListReq) (*v1.DocumentListRes, error) {
	return service.Documents().List(ctx, req)
}

func (c *DocumentsController) Upload(ctx context.Context, req *v1.DocumentUploadReq) (*v1.DocumentUploadRes, error) {
	return service.Documents().Upload(ctx, req)
}

func (c *DocumentsController) Detect(ctx context.Context, req *v1.DocumentDetectReq) (*v1.DocumentDetectRes, error) {
	return service.Documents().Detect(ctx, req)
}

func (c *DocumentsController) Verify(ctx context.Context, req *v1.DocumentVerifyReq) (*v1.DocumentVerifyRes, error) {
	return service.Documents().Verify(ctx, req)
}

func (c *DocumentsController) Download(ctx context.Context, req *v1.DocumentDownloadReq) (*v1.DocumentDownloadRes, error) {
	return service.Documents().Download(ctx, req)
}

func (c *DocumentsController) BoardList(ctx context.Context, req *v1.EmployeeDocumentBoardListReq) (*v1.EmployeeDocumentBoardListRes, error) {
	return service.Documents().BoardList(ctx, req)
}

func (c *DocumentsController) BoardExport(ctx context.Context, req *v1.EmployeeDocumentBoardExportReq) (*v1.EmployeeDocumentBoardExportRes, error) {
	return service.Documents().BoardExport(ctx, req)
}

func (c *DocumentsController) BoardReport(ctx context.Context, req *v1.EmployeeDocumentBoardReportReq) (*v1.EmployeeDocumentBoardReportRes, error) {
	return service.Documents().BoardReport(ctx, req)
}
