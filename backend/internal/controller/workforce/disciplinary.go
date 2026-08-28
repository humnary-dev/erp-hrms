package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type DisciplinaryController struct{}

func NewDisciplinaryController() *DisciplinaryController {
	return &DisciplinaryController{}
}

func (c *DisciplinaryController) List(ctx context.Context, req *v1.DisciplinaryListReq) (*v1.DisciplinaryListRes, error) {
	return service.Disciplinary().List(ctx, req)
}

func (c *DisciplinaryController) Create(ctx context.Context, req *v1.DisciplinaryCreateReq) (*v1.DisciplinaryCreateRes, error) {
	return service.Disciplinary().Create(ctx, req)
}

func (c *DisciplinaryController) Get(ctx context.Context, req *v1.DisciplinaryGetReq) (*v1.DisciplinaryGetRes, error) {
	return service.Disciplinary().Get(ctx, req)
}

func (c *DisciplinaryController) Patch(ctx context.Context, req *v1.DisciplinaryPatchReq) (*v1.DisciplinaryPatchRes, error) {
	return service.Disciplinary().Patch(ctx, req)
}

func (c *DisciplinaryController) Approve(ctx context.Context, req *v1.DisciplinaryApproveReq) (*v1.DisciplinaryApproveRes, error) {
	return service.Disciplinary().Approve(ctx, req)
}

func (c *DisciplinaryController) ScanUpload(ctx context.Context, req *v1.DisciplinaryScanUploadReq) (*v1.DisciplinaryScanUploadRes, error) {
	return service.Disciplinary().ScanUpload(ctx, req)
}

func (c *DisciplinaryController) ScanDownload(ctx context.Context, req *v1.DisciplinaryScanDownloadReq) (*v1.DisciplinaryScanDownloadRes, error) {
	return service.Disciplinary().ScanDownload(ctx, req)
}

func (c *DisciplinaryController) PrintPdf(ctx context.Context, req *v1.DisciplinaryPrintPdfReq) (*v1.DisciplinaryPrintPdfRes, error) {
	return service.Disciplinary().PrintPdf(ctx, req)
}

func (c *DisciplinaryController) BoardList(ctx context.Context, req *v1.DisciplinaryBoardListReq) (*v1.DisciplinaryBoardListRes, error) {
	return service.Disciplinary().BoardList(ctx, req)
}

func (c *DisciplinaryController) BoardExport(ctx context.Context, req *v1.DisciplinaryBoardExportReq) (*v1.DisciplinaryBoardExportRes, error) {
	return service.Disciplinary().BoardExport(ctx, req)
}

func (c *DisciplinaryController) BoardReport(ctx context.Context, req *v1.DisciplinaryBoardReportReq) (*v1.DisciplinaryBoardReportRes, error) {
	return service.Disciplinary().BoardReport(ctx, req)
}

